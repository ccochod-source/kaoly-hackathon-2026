"use client";
import { useState, useRef, useEffect } from "react";
import {
  User,
  Users,
  ChartColumn,
  Wrench,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Route,
  MapPin,
  ClipboardList,
  Boxes,
  Box,
  Refrigerator,
  Mic,
  Camera,
  FileText,
  Flag,
  Square,
  Plus,
  History,
  Copy,
  PenLine,
} from "lucide-react";

import { roles, type Props, type Job } from "./shared";
import Readiness from "./Readiness";
import s from "./Mobile.module.css";

const next: Record<string, string[]> = {
  Prévue: ["En route", "Pièce attendue"],
  "En route": ["Sur place"],
  "Sur place": ["Terminée", "Pièce attendue"],
  "En cours": ["Sur place", "Terminée", "Pièce attendue"],
  "Pièce attendue": ["Prévue"],
};
const labels: Record<string, string> = {
  "En route": "Partir",
  "Sur place": "Signaler mon arrivée",
  Terminée: "Terminer",
  "Pièce attendue": "Pièce manquante",
  Prévue: "Replanifier",
};
const pending = (j: Job) => j.stage === "À affecter";
const date = (j: Job) => pending(j) ? "Date à confirmer" :
  new Date(j.day + "T12:00:00").toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
function duration(j: Job) {
  if (pending(j)) return 0;
  const [a, b] = j.slot.split("-").map((t) => {
    const [h, m] = t.split(":").map(Number);
    return h * 60 + m;
  });
  return b - a;
}
const hours = (m: number) =>
  m > 0
    ? Math.floor(m / 60) +
      " h" +
      (m % 60 ? " " + String(m % 60).padStart(2, "0") : "")
    : "—";
type Speech = {
  lang: string;
  start(): void;
  abort(): void;
  onresult: (e: {
    results: ArrayLike<ArrayLike<{ transcript: string }>>;
  }) => void;
  onerror: (event: { error: string }) => void;
  onend: () => void;
};
type Constructor = new () => Speech;

const routes = [
  ["Garantie", /garantie|prise en charge/i],
  ["Devis", /devis|chiffrag|à remplacer|à commander/i],
  ["Contrôle", /contr[ôo]le|vérifier|surveill|repasser|non résolu|ne fonctionne/i],
  ["Facture", /factur|réparé|remis[e]? en service|essai[s]? concluant|fonctionne à nouveau/i],
] as const;

function Guidance({ report, transcript }: { report: string; transcript?: string }) {
  const spoken = transcript && report.includes(transcript) ? transcript : "";
  const matches = routes.flatMap(([label, pattern]) => {
    const source = pattern.test(spoken) ? spoken : report;
    const excerpt = source.split(/[.!?;\n]+/).find(line => pattern.test(line))?.trim();
    return excerpt ? [{ label, excerpt, dictated: Boolean(spoken && source === spoken) }] : [];
  });
  return (
    <div className={s.guidance}>
      <b>Suites à vérifier</b>
      {matches.map(({ label, excerpt, dictated }) => (
        <div key={label}>
          <strong>{label}</strong> · {dictated ? "Dictée" : "Rapport"}
          <blockquote>« {excerpt} »</blockquote>
        </div>
      ))}
      {spoken && !matches.some(match => match.dictated) && (
        <div>Dernière dictée<blockquote>« {spoken} »</blockquote></div>
      )}
      {!matches.length && <small>{report.trim()
        ? "Aucun indice reconnu. Précisez le résultat ou la suite à donner."
        : "Dictez ou saisissez le constat, les travaux et le résultat."}</small>}
      {matches.length > 0 && <small>Mots repérés, y compris dans les négations. Aucune action automatique.</small>}
    </div>
  );
}

function FollowUp({ job }: { job: Job }) {
  const field = useRef<HTMLTextAreaElement>(null);
  const [feedback, setFeedback] = useState("");
  const message = [
    "Bonjour,",
    "Votre intervention n° " + job.id + (job.unit ? " (" + job.unit + ")" : "") +
      " chez " + job.name + " a pour statut « " + job.stage + " ».",
    job.stage === "Pièce attendue" && job.part ? "Pièce attendue : " + job.part + "." : "",
    job.quote != null && !job.accepted ? "Un devis est disponible dans votre suivi." : "",
    job.stage === "Terminée" && job.note ? "Vous pouvez consulter le rapport dans votre suivi." : "",
    "Pour toute question, indiquez ce numéro en réponse.",
    "L’équipe Brévane",
  ].filter(Boolean).join("\n");
  return (
    <details className={s.card}>
      <summary>Message client <ChevronRight size={18}/></summary>
      <textarea aria-label="Message de suivi" readOnly rows={7} ref={field} value={message}/>
      <button className={s.secondary} onClick={async () => {
        try {
          await navigator.clipboard.writeText(message);
          setFeedback("Message copié. Aucun envoi automatique.");
        } catch {
          field.current?.focus();
          field.current?.select();
          setFeedback("Copie automatique indisponible. Copiez le texte sélectionné.");
        }
      }}><Copy size={18}/> Copier le message</button>
      <small role="status">{feedback}</small>
    </details>
  );
}

function Closure({ report, disabled, finish }: {
  report: string;
  disabled: boolean;
  finish: (note: string) => void;
}) {
  const [name, setName] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const signed = report.trimEnd() + "\n\nFin de visite confirmée par le client : " +
    name.trim() + ". Je confirme la fin de la visite et la lecture du rapport.";
  return (
    <>
      <details className={s.card}>
        <summary><PenLine size={19}/> Confirmation client <ChevronRight size={18}/></summary>
        <small>Facultatif · À remplir par le client après lecture du rapport.</small>
        <input aria-label="Nom du client" placeholder="Prénom et nom" maxLength={90}
          value={name} onChange={e => { setName(e.target.value); setConfirmed(false); }}/>
        <label className={s.consent}>
          <input type="checkbox" checked={confirmed} disabled={!name.trim() || !report.trim()}
            onChange={e => setConfirmed(e.target.checked)}/>
          Je confirme la fin de la visite et la lecture du rapport.
        </label>
        {signed.length > 1500 && <small>Raccourcissez le rapport de {signed.length - 1500} caractères pour inclure la confirmation.</small>}
        <button className={s.primary} disabled={disabled || !confirmed || signed.length > 1500}
          onClick={() => finish(signed)}>Confirmer et terminer</button>
      </details>
      <button className={s.secondary} disabled={disabled} onClick={() => finish(report)}>
        Terminer sans signature
      </button>
    </>
  );
}

export default function Mobile(p: Props) {
  const { job: j, rows, role } = p,
    client = role === "Client";
  const [page, setPage] = useState(""),
    [menu, setMenu] = useState(false),
    [busy, setBusy] = useState(false),
    [message, notify] = useState("");
  const [drafts, setDrafts] = useState<Record<string, string>>({}),
    [photos, setPhotos] = useState<Record<string, string>>({});
  const [transcripts, setTranscripts] = useState<Record<string, string>>({});
  const [listening, listen] = useState(false);
  const speech = useRef<Speech | null>(null),
    noteBox = useRef<HTMLTextAreaElement>(null);
  const roleButton = useRef<HTMLButtonElement>(null);
  function closeMenu() {
    setMenu(false);
    roleButton.current?.focus();
  }
  const urls = useRef(new Set<string>());
  useEffect(() => {
    const active = urls.current;
    return () => active.forEach((url) => URL.revokeObjectURL(url));
  }, []);
  useEffect(() => {
    listen(false);
    return () => {
      const r = speech.current;
      speech.current = null;
      try { r?.abort(); } catch {}
    };
  }, [j.id, page, role]);
  const note = drafts[j.id] ?? j.note ?? "",
    photo = photos[j.id];
  const mine = rows
    .filter((x) => (j.tech ? x.tech === j.tech : x.id === j.id))
    .sort((a, b) => (a.day + a.slot).localeCompare(b.day + b.slot));
  const tour = mine.filter((x) => x.day === j.day);
  const history = rows
    .filter((x) => x.name === j.name && x.address === j.address)
    .sort((a, b) => (b.day + b.slot).localeCompare(a.day + a.slot));
  const mission = page === "Mission",
    actions = next[j.stage] ?? [];
  function go(to = "") {
    setPage(to);
    setMenu(false);
    notify("");
  }
  function open(x: Job) {
    p.select(x);
    go(client ? "" : "Mission");
  }
  async function submit(
    action: () => Promise<boolean>,
    success: string,
    back = false,
  ) {
    if (busy) return;
    setBusy(true);
    notify("");
    try {
      if (await action()) {
        if (back) go();
        notify(success);
      } else
        notify("Modification refusée. Vérifiez les données et le planning.");
    } catch {
      notify("Enregistrement impossible. Vérifiez la connexion.");
    } finally {
      setBusy(false);
    }
  }
  async function dictate() {
    if (listening) {
      const current = speech.current;
      speech.current = null;
      listen(false);
      try { current?.abort(); } catch {}
      return;
    }
    function fallback(denied = false) {
      speech.current = null;
      listen(false);
      notify(denied
        ? "Accès au micro refusé. Saisissez le rapport ou autorisez le micro dans le navigateur."
        : "Dictée indisponible. Saisissez le rapport ou réessayez.");
      noteBox.current?.focus();
    }
    const w = window as Window & {
      SpeechRecognition?: Constructor;
      webkitSpeechRecognition?: Constructor;
    };
    const Recognition = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Recognition) return fallback();
    try {
      const r = new Recognition();
      speech.current = r;
      listen(true);
      const permission = await navigator.permissions?.query({name:"microphone" as PermissionName}).catch(()=>undefined);
      if (speech.current!==r) return;
      if (permission?.state==="denied") return fallback(true);
      r.lang = "fr-FR";
      r.onresult = (e) => {
        if (speech.current !== r) return;
        const transcript = e.results[0]?.[0]?.transcript.trim();
        if (!transcript) return notify("Aucun mot reconnu. Réessayez ou saisissez le rapport.");
        setTranscripts(d => ({ ...d, [j.id]: transcript }));
        setDrafts((d) => ({
          ...d,
          [j.id]: [(d[j.id] ?? note).trim(), transcript].filter(Boolean).join("\n"),
        }));
      };
      r.onerror = ({ error }) => {
        if (speech.current === r)
          fallback(error === "not-allowed" || error === "service-not-allowed");
      };
      r.onend = () => {
        if (speech.current === r) {
          listen(false);
          speech.current = null;
        }
      };
      notify("");
      listen(true);
      r.start();
    } catch (error) {
      fallback(error instanceof Error && ["NotAllowedError", "SecurityError"].includes(error.name));
    }
  }
  const map = <button className="routeLink" onClick={()=>p.go("Carte")}><MapPin size={18}/> Préparer mon trajet ↗</button>;
  function list(items: Job[], parts = false) {
    if (!items.length && !parts) return <p>Aucune intervention trouvée pour cette sélection.</p>;
    return items.map((x, i) => (
      <button
        className={s.row}
        key={x.id}
        aria-current={x.id === j.id || undefined}
        onClick={() => open(x)}
      >
        <span>{i + 1}</span>
        {!page && !pending(x) && <time>{x.slot.slice(0, 5)}</time>}
        <div>
          <b>{parts ? x.part : x.name}</b>
          <small>
            {page && !pending(x)
              ? x.day.split("-").reverse().join("/") + " · " + x.slot + " · "
              : ""}
            {parts ? x.name : x.city}
            {x.id !== j.id || page ? " · " + x.stage : ""}
          </small>
        </div>
        {!page && x.id === j.id && <strong data-stage={x.stage}>{x.stage}</strong>}
        <ChevronRight size={17} />
      </button>
    ));
  }
  const status = ["Prévue", "En route", "Sur place", "Terminée"].indexOf(
    j.stage,
  );
  const step =
    j.stage === "En cours" || j.stage === "Pièce attendue"
      ? 2
      : Math.max(status, 0);
  const nav = client
    ? ["Suivi", "Historique", "Nouvelle demande"]
    : ["Tournée", "Missions", "Stock", "Profil"];
  return (
    <div
      className={s.phone}
      onKeyDown={(e) => {
        if (menu && e.key === "Escape") closeMenu();
      }}
    >
      <header>
        {page ? (
          <button aria-label={"Retour depuis " + page} onClick={() => go()}>
            <ChevronLeft />
            {page}
          </button>
        ) : (
          <div className={s.logo}>
            <b>BRÉVAN</b> OS
          </div>
        )}
        <button
          ref={roleButton}
          className={s.role}
          aria-expanded={menu}
          onClick={() => setMenu(!menu)}
        >
          <User size={19} />
          {role}
          <ChevronDown size={16} />
        </button>
        {menu && (
          <>
            <button
              className={s.overlay}
              aria-label="Fermer le choix du rôle"
              tabIndex={-1}
              onClick={closeMenu}
            />
            <div className={s.menu} onBlur={e => {
              if (!e.currentTarget.contains(e.relatedTarget) && e.relatedTarget !== roleButton.current)
                setMenu(false);
            }}>
              {roles.map((r, i) => {
                const Icon = [ChartColumn, Users, Wrench, User][i];
                return (
                  <button
                    key={r}
                    aria-current={r === role || undefined}
                    onClick={() => {
                      go();
                      p.setRole(r);
                    }}
                  >
                    <Icon size={20} />
                    {r}
                    {r === role && <Check size={18} />}
                  </button>
                );
              })}
            </div>
          </>
        )}
      </header>
      {message && (
        <div className={s.notice} role="status">
          {message}
        </div>
      )}
      <main key={page + role + j.id}>
        {page === "Nouvelle demande" ? (
          <form
            onInput={({ target }) => {
              if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement)
                target.setCustomValidity("");
            }}
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const get = (k: string) => String(f.get(k) ?? "").trim();
              const missing = ["name", "address", "unit", "note"].find(k => !get(k));
              if (missing) {
                const field = e.currentTarget.elements.namedItem(missing);
                if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) {
                  field.setCustomValidity("Renseignez ce champ avec du texte.");
                  field.reportValidity();
                }
                return;
              }
              void submit(
                () =>
                  p.create({
                    name: get("name"),
                    address: get("address"),
                    unit: get("unit"),
                    note: get("note"),
                  }),
                "Demande enregistrée",
                true,
              );
            }}
          >
            <h2>Demander un dépannage</h2>
            <small>Tous les champs sont obligatoires.</small>
            <label>
              Établissement
              <input
                required
                maxLength={500}
                name="name"
                defaultValue={j.name}
              />
            </label>
            <label>
              Adresse
              <input
                required
                maxLength={500}
                name="address"
                defaultValue={j.address}
              />
            </label>
            <label>
              Équipement
              <input
                required
                maxLength={500}
                name="unit"
                defaultValue={j.unit}
              />
            </label>
            <label>
              Panne constatée
              <textarea name="note" required maxLength={500} />
            </label>
            <button className={s.primary} disabled={busy}>
              Envoyer la demande
            </button>
          </form>
        ) : page === "Historique" ? (
          <>
            <h2>{j.name}</h2>
            {list(history)}
          </>
        ) : client ? (
          <>
            <h1>Mon dépannage</h1>
            <p>Demande n° {j.id}</p>
            <ol className={s.timeline}>
              {[
                "Demande reçue",
                "Technicien en route",
                "Intervention",
                "Rapport",
              ].map((title, i) => (
                <li
                  key={title}
                  aria-current={step === i ? "step" : undefined}
                  data-state={
                    i < step || step === 3
                      ? "done"
                      : step === i
                        ? "active"
                        : "later"
                  }
                >
                  <span>{(i < step || step === 3) && <Check size={16} />}</span>
                  <div>
                    <b>{title}</b>
                    <small>
                      {
                        [
                          j.name,
                          j.stage === "À affecter"
                            ? "En attente d’affectation"
                            : step === 0
                              ? "Passage prévu le " + date(j) + " · " + j.slot
                              : "",
                          j.stage === "Pièce attendue"
                            ? "En attente de pièce"
                            : step >= 2
                              ? j.stage
                              : j.unit,
                          step === 3
                            ? j.note || "Aucun rapport renseigné"
                            : "Disponible après l’intervention",
                        ][i]
                      }
                    </small>
                  </div>
                </li>
              ))}
            </ol>
            <section className={s.card}>
              <div className={s.avatar}>
                <User size={40} />
              </div>
              <div>
                <small>Votre technicien</small>
                <h2>{j.person || "À attribuer"}</h2>
              </div>
            </section>
            {j.quote != null && (
              <details className={s.card}>
                <summary>
                  <FileText />
                  <div>
                    <b>{j.accepted ? "Devis accepté" : "Devis à valider"}</b>
                    <small>
                      {j.quote.toLocaleString("fr-FR", {
                        style: "currency",
                        currency: "EUR",
                      })}{" "}
                      HT
                    </small>
                  </div>
                  <em>Voir le devis</em>
                </summary>
                <p>
                  {j.kind} · {j.unit}
                </p>
                {j.part}
                {!j.accepted && (
                  <button
                    disabled={busy}
                    className={s.primary}
                    onClick={() =>
                      submit(
                        () => p.save(j, { accepted: true }),
                        "Devis accepté",
                      )
                    }
                  >
                    Accepter le devis
                  </button>
                )}
              </details>
            )}
            <details className={s.card}>
              <summary>
                Détails de la demande
                <ChevronRight />
              </summary>
              <p>
                {j.address} · {j.unit} · {pending(j) ? "Créneau à confirmer" : j.slot}
              </p>
            </details>
          </>
        ) : mission ? (
          <>
            <div className={s.title}>
              <h2>{j.name}</h2>
              <strong data-stage={j.stage}>{j.stage}</strong>
            </div>
            <p>
              <MapPin size={16} />
              <a target="_blank" rel="noreferrer" href={"https://www.google.com/maps/dir/?api=1&destination="+encodeURIComponent(j.address)}>{j.address} ↗</a>
            </p>
            {map}
            {pending(j) ? <p>Créneau à confirmer</p> : (
            <div className={s.times}>
              <Clock />
              <div>
                <small>Créneau prévu</small>
                <b>{j.slot}</b>
              </div>
              <Flag />
              <div>
                <small>Durée prévue</small>
                <b>{hours(duration(j))}</b>
              </div>
            </div>
            )}
            {[
              [
                "Équipement",
                j.unit,
                [j.model, j.place].filter(Boolean).join(" · "),
              ],
              ["Pièce concernée", j.part, j.kind],
            ].map(([label, value, info], i) => (
              <details key={label} className={s.card}>
                <summary>
                  {i ? <Box /> : <Refrigerator />}
                  <div>
                    <small>{label}</small>
                    <b>{value || "Non renseignée"}</b>
                  </div>
                  <ChevronRight size={19} />
                </summary>
                <p>{info || "Aucun détail"}</p>
              </details>
            ))}
            <Readiness {...p}/>
            {actions.length > 0 && (
              <>
                <button className={s.primary} disabled={busy} aria-pressed={listening} onClick={dictate}>
                  {listening ? <Square /> : <Mic />}
                  {listening ? "Arrêter la dictée" : "Dicter le rapport"}
                </button>
                <div className={s.tools}>
                  <label>
                    <Camera />
                    {photo ? "Changer la photo" : "Ajouter une photo"}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const url = URL.createObjectURL(file);
                        urls.current.add(url);
                        if (photo) URL.revokeObjectURL(photo);
                        setPhotos({ ...photos, [j.id]: url });
                      }}
                    />
                  </label>
                  {actions.includes("Pièce attendue") && (
                    <button
                      onClick={() => {
                        notify(
                          "Décrivez la pièce manquante puis confirmez sous le rapport.",
                        );
                        noteBox.current?.focus();
                      }}
                    >
                      <Box />
                      Pièce manquante
                    </button>
                  )}
                </div>
                {photo && (
                  <div>
                    <img src={photo} alt="Photo locale" width="100" />
                    <small>
                      Photo locale uniquement, perdue au rechargement.
                    </small>
                  </div>
                )}
                <label>
                  Compte rendu
                  <textarea
                    disabled={busy}
                    ref={noteBox}
                    aria-describedby="report-help"
                    aria-invalid={note.length > 1500}
                    value={note}
                    maxLength={1500}
                    placeholder="Décrivez votre intervention…"
                    onChange={(e) =>
                      setDrafts({ ...drafts, [j.id]: e.target.value })
                    }
                  />
                </label>
                <small id="report-help">
                  {(actions.includes("Terminée") || actions.includes("Pièce attendue")) &&
                    "Obligatoire pour terminer ou signaler une pièce manquante. "}
                  {note.length}/1500 · Enregistré au changement de statut
                </small>
                {note.length > 1500 && <small role="alert">Retirez {note.length - 1500} caractères avant de continuer.</small>}
                <div className={s.choices} aria-label="Ajouter au rapport" role="group">
                  {["Remis en service", "À contrôler", "Devis à prévoir", "Garantie à vérifier", "À facturer", "Pièce à commander"].map(choice => {
                    const line = choice + ".";
                    const lines = note.split("\n");
                    const index = lines.lastIndexOf(line);
                    const selected = index >= 0;
                    const updated = selected
                      ? lines.filter((_, i) => i !== index).join("\n")
                      : [note, line].filter(Boolean).join("\n");
                    return (
                      <button key={choice} aria-pressed={selected}
                        disabled={busy || listening || (!selected && updated.length > 1500)}
                        onClick={() => setDrafts({ ...drafts, [j.id]: updated })}>
                        {selected ? <Check size={16}/> : <Plus size={16}/>}{choice}
                      </button>
                    );
                  })}
                </div>
                <Guidance report={note} transcript={transcripts[j.id]}/>
                {actions.map(stage => {
                  const disabled = busy || listening || note.length > 1500;
                  function finish(value: string) {
                    if (["Terminée", "Pièce attendue"].includes(stage) && !note.trim()) {
                      noteBox.current?.focus();
                      return notify("Compte rendu obligatoire.");
                    }
                    void submit(
                      () => p.save(j, { stage, note: value }),
                      "Statut et compte rendu enregistrés",
                    );
                  }
                  return stage === "Terminée" ? (
                    <Closure key={stage + note} report={note} disabled={disabled} finish={finish}/>
                  ) : (
                    <button key={stage} className={s.primary} disabled={disabled}
                      onClick={() => finish(note)}>{labels[stage]}</button>
                  );
                })}
              </>
            )}
            {!actions.length && (
              <>
                <h2>Compte rendu</h2>
                <div className={s.report}>{j.note || "Aucun rapport enregistré pour cette intervention."}</div>
                <Guidance report={(j.note || "").split("\n\nFin de visite confirmée par le client")[0]} transcript={transcripts[j.id]}/>
              </>
            )}
            <FollowUp key={j.stage} job={j}/>
          </>
        ) : page === "Profil" ? (
          <>
            <h2>{j.person}</h2>
            <p>
              {j.city} · {j.tech}
            </p>
            {Array.from(new Set(mine.map((x) => x.day))).map((day) => (
              <button
                className={s.row}
                key={day}
                onClick={() => {
                  p.select(mine.find((x) => x.day === day)!);
                  go();
                }}
              >
                {date(mine.find((x) => x.day === day)!)}
                <ChevronRight />
              </button>
            ))}
          </>
        ) : page === "Stock" ? (
          <>
            <h2>Pièces de la tournée</h2>
            {list(
              tour.filter((x) => x.part),
              true,
            )}
            {!tour.some((x) => x.part) && "Aucune pièce renseignée"}
          </>
        ) : page === "Missions" ? (
          list(mine)
        ) : (
          <>
            <h1>Ma journée</h1>
            <p>{date(j)}</p>
            {map}
            <div className={s.stats}>
              <div>
                <Wrench />
                <b>{tour.length}</b>Interventions
              </div>
              <div>
                <Clock />
                <b>{hours(tour.reduce((a, x) => a + duration(x), 0))}</b>Temps
                prévu
              </div>
              <div>
                <Route />
                <b>{tour.filter((x) => x.stage === "Terminée").length}</b>
                Terminées
              </div>
            </div>
            <h2>Ma tournée ({tour.length})</h2>
            {list(tour)}
          </>
        )}
      </main>
      <nav aria-label={client ? "Espace client" : "Espace technicien"}>
        {nav.map((n, i) => {
          const Icon = (
            client
              ? [MapPin, History, Plus]
              : [MapPin, ClipboardList, Boxes, User]
          )[i];
          return (
            <button
              key={n}
              aria-current={
                (mission ? i === 0 : page === (i ? n : "")) || undefined
              }
              onClick={() => go(i ? n : "")}
            >
              <Icon />
              {n}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
