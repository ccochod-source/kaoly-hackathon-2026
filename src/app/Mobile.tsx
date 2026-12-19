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
} from "lucide-react";
import Geo from "./Geo";
import { roles, type Props, type Job } from "./shared";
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
const date = (j: Job) =>
  new Date(j.day + "T12:00:00").toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
function duration(j: Job) {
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
  onerror: () => void;
  onend: () => void;
};
type Constructor = new () => Speech;

export default function Mobile(p: Props) {
  const { job: j, rows, role } = p,
    client = role === "Client";
  const [page, setPage] = useState(""),
    [menu, setMenu] = useState(false),
    [busy, setBusy] = useState(false),
    [message, notify] = useState("");
  const [drafts, setDrafts] = useState<Record<string, string>>({}),
    [photos, setPhotos] = useState<Record<string, string>>({});
  const [listening, listen] = useState(false);
  const speech = useRef<Speech | null>(null),
    noteBox = useRef<HTMLTextAreaElement>(null);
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
      r?.abort();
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
  function dictate() {
    if (listening) {
      speech.current?.abort();
      return;
    }
    noteBox.current?.focus();
    const w = window as Window & {
      SpeechRecognition?: Constructor;
      webkitSpeechRecognition?: Constructor;
    };
    const Recognition = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Recognition)
      return notify(
        "Dictée indisponible sur ce navigateur. Saisissez votre rapport.",
      );
    try {
      const r = new Recognition();
      speech.current = r;
      r.lang = "fr-FR";
      r.onresult = (e) => {
        if (speech.current === r)
          setDrafts((d) => ({
            ...d,
            [j.id]: [(d[j.id] ?? note).trim(), e.results[0][0].transcript]
              .filter(Boolean)
              .join(" "),
          }));
      };
      r.onerror = () => {
        if (speech.current === r)
          notify("Dictée interrompue. Vérifiez l’accès au micro.");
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
    } catch {
      listen(false);
      notify("Micro indisponible.");
    }
  }
  const map = (
    <div className={s.map} style={{ height: mission ? 138 : 168 }}>
      <Geo {...p} rows={tour} select={open} />
    </div>
  );
  function list(items: Job[], parts = false) {
    return items.map((x, i) => (
      <button
        className={s.row}
        key={x.id}
        aria-current={x.id === j.id || undefined}
        onClick={() => open(x)}
      >
        <span>{i + 1}</span>
        {!page && <time>{x.slot.slice(0, 5)}</time>}
        <div>
          <b>{parts ? x.part : x.name}</b>
          <small>
            {page
              ? x.day.split("-").reverse().join("/") + " · " + x.slot + " · "
              : ""}
            {parts ? x.name : x.city}
            {x.id !== j.id || page ? " · " + x.stage : ""}
          </small>
        </div>
        {!page && x.id === j.id && <strong>{x.stage}</strong>}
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
        if (e.key === "Escape") setMenu(false);
      }}
    >
      <header>
        {page ? (
          <button onClick={() => go()}>
            <ChevronLeft />
            {page}
          </button>
        ) : (
          <div className={s.logo}>
            <b>BRÉVAN</b> OS
          </div>
        )}
        <button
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
              aria-label="Fermer"
              onClick={() => setMenu(false)}
            />
            <div className={s.menu}>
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
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const get = (k: string) => String(f.get(k)).trim();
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
                {j.address} · {j.unit} · {j.slot}
              </p>
            </details>
          </>
        ) : mission ? (
          <>
            <div className={s.title}>
              <h2>{j.name}</h2>
              <strong>{j.stage}</strong>
            </div>
            <p>
              <MapPin size={16} />
              <a target="_blank" rel="noreferrer" href={"https://www.google.com/maps/dir/?api=1&destination="+encodeURIComponent(j.address)}>{j.address} ↗</a>
            </p>
            {map}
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
            {actions.length > 0 && (
              <>
                <button className={s.primary} onClick={dictate}>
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
                    ref={noteBox}
                    value={note}
                    maxLength={1500}
                    placeholder="Décrivez votre intervention…"
                    onChange={(e) =>
                      setDrafts({ ...drafts, [j.id]: e.target.value })
                    }
                  />
                </label>
                <small>
                  {note.length}/1500 · Enregistré au changement de statut
                </small>
                {actions.map((stage) => (
                  <button
                    key={stage}
                    className={s.primary}
                    disabled={busy || listening || note.length > 1500}
                    onClick={() => {
                      if (
                        ["Terminée", "Pièce attendue"].includes(stage) &&
                        !note.trim()
                      ) {
                        noteBox.current?.focus();
                        return notify("Compte rendu obligatoire.");
                      }
                      void submit(
                        () => p.save(j, { stage, note }),
                        "Statut et compte rendu enregistrés",
                      );
                    }}
                  >
                    {labels[stage]}
                  </button>
                ))}
              </>
            )}
            {!actions.length && <p>{j.note}</p>}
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
      <nav>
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
