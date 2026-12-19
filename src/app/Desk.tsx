"use client";
import b from "../business.json";
import Brief from "./Brief";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  ChevronRight,
  MapPin,
  Search,
  Box,
  ChevronLeft,
} from "lucide-react";
import type { Job, Props } from "./shared";

import s from "./Desk.module.css";

const headers: Record<string, string[]> = {
  Clients: ["Client", "Référence", "Adresse", "Segment", "Téléphone", "Statut"],
  Stocks: ["Pièce", "Référence", "Marque", "En stock", "Seuil", "État"],
  Contrats: [
    "Client",
    "Contrat",
    "Formule",
    "Début",
    "Fin",
    "HT / an",
    "Statut",
  ],
  Facturation: [
    "Client",
    "Facture",
    "Émission",
    "Échéance",
    "Montant TTC",
    "Relances",
    "Statut",
  ],
  Devis: ["Client", "Devis", "Objet", "Demande", "Montant HT", "Statut"],
};
const euro = new Intl.NumberFormat("fr-FR", {
  style: "currency",
  currency: "EUR",
});
const norm = (v: string) =>
  v
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
const fmt = (v: string) =>
  /^\d{4}-\d\d-\d\d$/.test(v) ? v.split("-").reverse().join("/") : v || "—";
const unique = (values: string[]) => [...new Set(values)].sort();
function Badge({ value }: { value: string }) {
  const tone = [
    "Terminée",
    "Disponible",
    "Actif",
    "Réglée",
    "Accepté",
  ].includes(value)
    ? "green"
    : ["Rupture", "En retard", "Refusé"].includes(value)
      ? "red"
      : [
            "Prévue",
            "Sous le seuil",
            "Pièce attendue",
            "En attente",
            "À envoyer",
          ].includes(value)
        ? "amber"
        : "blue";
  return (
    <span className={s.badge} data-tone={tone} data-value={value}>
      {value}
    </span>
  );
}
function Editor({ j, save }: { j: Job; save: Props["save"] }) {
  const [busy, setBusy] = useState(false),
    [message, status] = useState("");
  return (
    <form
      className={s.edit}
      onSubmit={async (e) => {
        e.preventDefault();
        const quote = Number(
          String(new FormData(e.currentTarget).get("amount")).replace(",", "."),
        );
        if (!Number.isFinite(quote) || quote <= 0)
          return status("Montant invalide.");
        setBusy(true);
        status("");
        try {
          status(
            (await save(j, { quote }))
              ? "Devis enregistré."
              : "Enregistrement refusé.",
          );
        } catch {
          status("Enregistrement impossible.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <label>
        Montant du devis en euros
        <input
          name="amount"
          required
          inputMode="decimal"
          pattern="[0-9]+([.,][0-9]{1,2})?"
          defaultValue={j.quote?.toString().replace(".", ",")}
          onChange={() => status("")}
        />
      </label>
      <button className={s.cta} disabled={busy}>
        Enregistrer le devis <ArrowRight size={18} />
      </button>
      <small role="status">{message}</small>
    </form>
  );
}
const slotLabel = (j: Job) =>
  j.stage === "À affecter" ? "Créneau proposé · " + j.slot : j.slot;

const rate = (n: number, total: number) =>
  total ? (n / total).toLocaleString("fr-FR", { style: "percent", maximumFractionDigits: 1 }) : "—";

function PublicSummary(p: Props) {
  const { tab, rows } = p;
  const session = rows.filter(j => !j.id.startsWith("M-") || j.quote != null);
  const accepted = session.filter(j => j.accepted && j.quote != null);
  const summary = {
    Stocks: {
      title: "Missions en attente de pièce",
      period: "Planning du 1ᵉʳ au 5 décembre 2026",
      metrics: [
        ["Total", b.waiting],
        ...Object.entries(b.agencies).map(([site, a]) =>
          [site === "idf" ? "Île-de-France" : "Lyon", a.waiting + " sur " + (a.waiting + a.active + a.planned)]),
      ],
      note: "Vérifier la disponibilité des pièces avant de confirmer les passages. Les quantités en stock et les références par mission ne sont pas publiées.",
      next: "Planning",
    },
    Contrats: {
      title: "Contrats de maintenance non renouvelés",
      period: "Décembre 2025 à novembre 2026",
      metrics: [
        ["Clients sans contrat actif", b.prospects],
        ["Ancienne valeur annuelle HT", euro.format(b.recurring)],
        ["Moyenne HT par client et par an", b.prospects ? euro.format(b.recurring / b.prospects) : "—"],
      ],
      note: "Vérifier les renouvellements récents avant toute reprise de contact. Les montants correspondent aux contrats échus.",
      next: "Opportunités",
    },
    Facturation: {
      title: "Factures échues non réglées",
      period: "Au 30 novembre 2026",
      metrics: [
        ["Total TTC · IDF et Lyon", euro.format(b.overdue)],
        ["Compteur à zéro · IDF TTC", euro.format(b.unreminded)],
        ["Part du total", rate(b.unreminded, b.overdue)],
      ],
      note: "Les devis acceptés dans la session restent à vérifier avant facturation. Ils sont exclus des montants échus.",
      next: "Relances",
    },
    Relances: {
      title: "Factures échues avec compteur de relance à zéro",
      period: "Île-de-France au 30 novembre 2026",
      metrics: [
        ["Factures IDF", b.invoiceCount],
        ["Montant TTC", euro.format(b.unreminded)],
        ["Moyenne TTC par facture", b.invoiceCount ? euro.format(b.unreminded / b.invoiceCount) : "—"],
      ],
      note: "À Lyon, certains compteurs sont vides et sont exclus de ce calcul. Vérifier les paiements récents et les litiges avant de relancer.",
      next: "Facturation",
    },
    Opportunités: {
      title: "Signatures des devis de remplacement",
      period: "Novembre 2025 à octobre 2026",
      metrics: [
        ["Envoi sous 3 jours", b.fastWon + " / " + b.fast + " · " + rate(b.fastWon, b.fast)],
        ["Envoi après 3 jours", b.slowWon + " / " + b.slow + " · " + rate(b.slowWon, b.slow)],
        ["Devis tardif signé · moyenne HT", euro.format(b.basket)],
      ],
      note: "Traiter en priorité les demandes à chiffrer, puis vérifier les devis en attente de réponse.",
      next: "Devis",
    },
  };
  const info = summary[tab as keyof typeof summary];
  const queue = tab === "Stocks" ? rows.filter(j => j.stage === "Pièce attendue" && (!j.id.startsWith("M-") || j.history?.length))
    : tab === "Facturation" ? accepted
    : tab === "Opportunités" ? session.filter(j => !j.accepted)
    : null;
  const target = tab === "Stocks" ? "Interventions" : "Devis";
  return (
    <section className={s.desk} data-dark={p.dark}>
      <div className={s.top}>
        <h1>{tab}</h1>
        <button className={s.cta} onClick={() => p.go(info.next)}>
          {info.next} <ArrowRight size={18} />
        </button>
      </div>
      <h2>{info.title}</h2>
      <p>{info.period} · Agrégats publics</p>
      <div className={s.detail}>
        {info.metrics.map(([label, value]) => (
          <div key={label}><small>{label}</small><b>{value}</b></div>
        ))}
      </div>
      <p>{info.note}</p>
      {queue && <>
        <h2>Session · {tab === "Stocks" ? "Pièces attendues" : tab === "Facturation" ? "Devis acceptés" : "Demandes et devis ouverts"} ({queue.length})</h2>
        {!queue.length && <p>Aucun dossier correspondant dans cette session.</p>}
        {queue.map(j => (
          <button key={j.id} className={s.record} onClick={() => { p.select(j); p.go(target); }}>
            <span><strong>{j.name}</strong> · {j.city}</span>
            <span>{tab === "Stocks" ? j.part || j.stage : j.quote == null ? "À chiffrer" : euro.format(j.quote) + " HT"} →</span>
          </button>
        ))}
      </>}
    </section>
  );
}

export default function Desk(p: Props) {
  if (p.job.demo && ["Stocks", "Contrats", "Facturation", "Relances", "Opportunités"].includes(p.tab)) return <PublicSummary {...p} />;
  return <>{p.tab==="Planning"&&<Brief {...p}/>}<View key={p.tab} {...p} /></>;
}
function View(p: Props) {
  const [q, query] = useState(""),
    [filter, setFilter] = useState(""),
    [day, setDay] = useState(""),
    [tech, setTech] = useState(""),
    [page, paginate] = useState(0),
    [picked, pick] = useState<string[]>([]),
    [history, toggle] = useState(false);
  const [data, load] = useState<string[][] | null>(null),
    [error, fail] = useState(false);
  const { tab, city } = p;
  const source =
    tab === "Relances"
      ? "Facturation"
      : tab === "Opportunités"
        ? "Devis"
        : tab === "Devis" && !history
          ? ""
          : tab in headers
            ? tab
            : "";
  useEffect(() => {
    if (!source) return;
    if(p.job.demo){
      const records=p.rows.filter(j=>!j.id.startsWith("M-"))
      load(source==="Clients"?records.map(j=>[j.city,j.name,j.id.slice(0,8),j.address,"Démo","—","Actif"]):source==="Devis"?records.filter(j=>j.quote).map(j=>[j.city,j.name,j.id.slice(0,8),j.unit,j.day,euro.format(j.quote!),j.accepted?"Accepté":"En attente"]):[])
      return
    }
    const controller = new AbortController();
    load(null);
    fail(false);
    fetch("/api/desk?tab=" + source, { signal: controller.signal })
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then((rows) => {
        if (!controller.signal.aborted) load(rows);
      })
      .catch(() => {
        if (!controller.signal.aborted) fail(true);
      });
    return () => controller.abort();
  }, [source,p.job.demo,p.job.demo?p.rows:null]);
  function reset() {
    paginate(0);
    pick([]);
  }
  function clear() {
    reset();
    setFilter("");
    query("");
    setDay("");
    setTech("");
  }
  const cities = (
    <div className={s.segment}>
      {["Paris", "Lyon"].map((c) => (
        <button
          key={c}
          aria-pressed={city === c}
          onClick={() => {
            clear();
            p.setCity(c);
          }}
        >
          {c}
        </button>
      ))}
    </div>
  );
  const jobs = p.rows.filter((j) => j.city === city);
  const records = (data || []).filter(
    (r) =>
      r[0] === city &&
      (tab !== "Relances" || r.at(-1) === "En retard") &&
      (tab !== "Opportunités" ||
        ["À envoyer", "En attente"].includes(r.at(-1)!)),
  );
  const term = norm(q.trim());
  const matches = records.filter(
    (r) =>
      (!filter || r.at(-1) === filter) &&
      (!term || norm(r.join(" ")).includes(term)),
  );
  const list = jobs
    .filter(
      (j) =>
        (!day || j.day === day) &&
        (!tech || j.tech === tech) &&
        (!filter || j.stage === filter) &&
        norm(
          [
            j.id,
            j.name,
            j.person,
            j.address,
            j.kind,
            j.part,
            j.unit,
            j.tech,
          ].join(" "),
        ).includes(term),
    )
    .sort((a, b) => (a.day + a.slot).localeCompare(b.day + b.slot));
  const j = list.find((x) => x.id === p.job.id) || list[0];
  const selected = matches.includes(picked) ? picked : matches[0];
  const count = source ? matches.length : list.length;
  const start = Math.min(page, Math.max(0, Math.ceil(count / 25) - 1)) * 25;
  const columns = headers[source];
  const caption =
    tab === "Relances"
      ? "Factures non réglées à échéance dépassée"
      : tab === "Opportunités"
        ? "Devis à envoyer ou en attente de réponse"
        : source
          ? "Export du 1ᵉʳ décembre 2026"
          : tab === "Techniciens"
            ? unique(list.map((x) => x.tech)).length + " techniciens affectés"
            : p.job.demo && tab === "Planning"
              ? "Statuts initiaux simplifiés · En attente de pièce du 1ᵉʳ au 5 décembre, hors filtres et session · " +
                b.agencies[city === "Paris" ? "idf" : "lyon"].waiting
              : "Interventions du planning";
  return (
    <section className={s.desk} data-dark={p.dark} data-tab={tab}>
      <div className={s.top}>
        <div>
          <h1>{tab}</h1>
          <p>
            {caption}
            {["Relances", "Opportunités"].includes(tab) ? " au 01/12/2026" : ""}
          </p>
        </div>
        {tab === "Devis" && (
          <div className={s.segment}>
            {["Missions", "Historique"].map((v, i) => (
              <button
                key={v}
                aria-pressed={history === !!i}
                onClick={() => {
                  clear();
                  toggle(!!i);
                }}
              >
                {v}
              </button>
            ))}
          </div>
        )}
        {cities}
      </div>
      <div className={s.filters}>
        <label>
          <Search size={17} />
          <input
            type="search"
            aria-label="Rechercher"
            placeholder="Rechercher…"
            value={q}
            onChange={(e) => {
              query(e.target.value);
              reset();
            }}
          />
        </label>
        {!source && (
          <>
            <select
              aria-label="Date"
              value={day}
              onChange={(e) => {
                setDay(e.target.value);
                reset();
              }}
            >
              <option value="">Toutes les dates</option>
              {unique(jobs.map((x) => x.day)).map((d) => (
                <option key={d} value={d}>
                  {fmt(d)}
                </option>
              ))}
            </select>
            <select
              aria-label="Technicien"
              value={tech}
              onChange={(e) => {
                setTech(e.target.value);
                reset();
              }}
            >
              <option value="">Tous les techniciens</option>
              {[...new Map(jobs.map((x) => [x.tech, x.person])).entries()]
                .sort((a, b) => a[1].localeCompare(b[1]))
                .map(([k, v]) => (
                  <option key={k} value={k}>
                    {v} · {k}
                  </option>
                ))}
            </select>
          </>
        )}
        {tab !== "Relances" && (
          <select
            aria-label="Statut"
            value={filter}
            onChange={(e) => {
              setFilter(e.target.value);
              reset();
            }}
          >
            <option value="">Tous les statuts</option>
            {unique(
              source ? records.map((r) => r.at(-1)!) : jobs.map((x) => x.stage),
            ).map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        )}
        {(q || day || tech || filter) && (
          <button onClick={clear}>Effacer</button>
        )}
      </div>
      {source && (error || !data) ? (
        <p role="status">
          {error ? "Export local indisponible." : "Chargement…"}
        </p>
      ) : !count ? (
        <p>{p.job.demo?"Les archives privées sont exclues de la démonstration. Les demandes et devis créés dans cette session restent accessibles.":"Aucun résultat pour cette sélection."}</p>
      ) : (
        <>
          {!source && j && (
            <div className={s.grid}>
              <div className={s.left}>
                <div className={s.stats}>
                  {[
                    [list.length, "interventions"],
                    [
                      p.job.demo ? list.filter(x => x.stage === "À affecter").length
                        : list.filter(x => x.stage === "Pièce attendue").length,
                      p.job.demo ? "à affecter" : "en attente de pièce",
                    ],
                    [
                      list.filter((x) => x.stage === "Terminée").length,
                      "terminées",
                    ],
                  ].map(([n, v]) => (
                    <div key={v}>
                      <strong>{n}</strong>
                      {v}
                    </div>
                  ))}
                </div>
                <button className="routeLink" onClick={()=>{p.select(j);p.go("Carte")}}>Préparer le trajet ↗</button>
              </div>
              <aside className={s.card}>
                <h2>
                  {tab === "Techniciens" ? j.person : "Mission sélectionnée"}
                </h2>
                <div className={s.focus}>
                  <small>
                    {j.priority} · {fmt(j.day)} · {slotLabel(j)}
                  </small>
                  <h3>{j.name}</h3>
                  {j.kind} · {j.unit}
                  <p>
                    <MapPin size={14} /> {j.address || city}
                  </p>
                </div>
                <p>
                  {j.person} · {j.tech}
                </p>
                {tab === "Techniciens" && (
                  <p>
                    Jours travaillés en décembre 2026 ·{" "}
                    {j.days.join(", ") || "Non renseignés"}
                  </p>
                )}
                {j.part && (
                  <p>
                    <Box size={16} /> {j.part}
                  </p>
                )}
                {tab === "Devis" ? (
                  j.accepted ? (
                    <Badge value="Accepté" />
                  ) : (
                    <Editor key={j.id} j={j} save={p.save} />
                  )
                ) : (
                  <button
                    className={s.cta}
                    onClick={() => {
                      p.select(j);
                      p.go("Interventions");
                    }}
                  >
                    Ouvrir la mission <ArrowRight size={18} />
                  </button>
                )}
              </aside>
            </div>
          )}
          {source && selected && (
            <div className={s.detail}>
              {columns.map((c, i) => (
                <div key={c}>
                  <small>{c}</small>
                  <b>{fmt(selected[i + 1])}</b>
                </div>
              ))}
            </div>
          )}
          <div className={s.top}>
            <h2>
              {source ? tab : "Interventions"}{" "}
              <small>{count.toLocaleString("fr-FR")}</small>
            </h2>
            {count > 25 && (
              <div className={s.pages}>
                <button
                  aria-label="Précédent"
                  disabled={!start}
                  onClick={() => paginate(start / 25 - 1)}
                >
                  <ChevronLeft />
                </button>
                {start + 1} – {Math.min(start + 25, count)}
                <button
                  aria-label="Suivant"
                  disabled={start + 25 >= count}
                  onClick={() => paginate(start / 25 + 1)}
                >
                  <ChevronRight />
                </button>
              </div>
            )}
          </div>
          <div className={s.scroll} data-source={source}>
            <table>
              <thead>
                <tr>
                  {(
                    columns || [
                      "Date",
                      "Créneau",
                      "Client",
                      "Technicien",
                      "Nature",
                      ...(tab === "Devis" ? ["Devis"] : []),
                      "Statut",
                    ]
                  ).map((c) => (
                    <th key={c}>{c}</th>
                  ))}
                  <th />
                </tr>
              </thead>
              <tbody>
                {(source
                  ? matches.slice(start, start + 25)
                  : list.slice(start, start + 25)
                ).map((row) => {
                  const x = Array.isArray(row) ? null : row;
                  const cells = Array.isArray(row)
                    ? row.slice(1)
                    : [
                        row.day,
                        slotLabel(row),
                        row.name,
                        row.person,
                        row.kind,
                        ...(tab === "Devis"
                          ? [
                              row.quote == null
                                ? "À chiffrer"
                                : euro.format(row.quote),
                            ]
                          : []),
                        row.stage,
                      ];
                  const choose = () => {
                    if (Array.isArray(row)) pick(row);
                    else p.select(row);
                  };
                  return (
                    <tr
                      key={x?.id || cells[1]}
                      aria-selected={x ? x.id === j?.id : row === selected}
                      onClick={choose}
                    >
                      {cells.map((v, i) => (
                        <td key={i}>
                          {i === cells.length - 1 ? (
                            <Badge value={v} />
                          ) : i === (source ? 0 : 2) ? (
                            <button>{fmt(v)}</button>
                          ) : (
                            fmt(v)
                          )}
                        </td>
                      ))}
                      <td>
                        <ChevronRight size={16} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
