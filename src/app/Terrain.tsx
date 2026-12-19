"use client";
import { useEffect, useState } from "react";
type Job = {
  id: string;
  day: string;
  slot: string;
  city: string;
  name: string;
  address: string;
  tech: string;
  person: string;
  days: number[];
  kind: string;
  priority: string;
  stage: string;
  part: string;
  unit: string;
  model: string;
  place: string;
  note: string;
};
const next: Record<string, string[]> = {
  Prévue: ["En route", "Démarrer le trajet"],
  "En route": ["Sur place", "Je suis sur place"],
  "Sur place": ["Terminée", "Clôturer la mission"],
  "En cours": ["Sur place", "Confirmer sur place"],
  "Pièce attendue": ["Prévue", "Pièce reçue · Confirmer le créneau"],
};
function Van() {
  return (
    <svg viewBox="0 0 540 220" aria-hidden="true" className="van">
      <defs>
        <linearGradient id="metal" x2="0" y2="1">
          <stop stopColor="#abb3bd" />
          <stop offset=".04" stopColor="white" />
          <stop offset=".54" stopColor="#e9ebed" />
          <stop offset=".58" stopColor="white" />
          <stop offset=".87" stopColor="#b0b6bf" />
          <stop offset="1" stopColor="#737c89" />
        </linearGradient>
        <linearGradient id="glass" x2="1" y2="1">
          <stop stopColor="#151a20" />
          <stop offset=".5" stopColor="#48525c" />
          <stop offset=".52" stopColor="#353c46" />
          <stop offset="1" stopColor="#10151b" />
        </linearGradient>
        <radialGradient id="rim">
          <stop stopColor="#16191d" />
          <stop offset=".25" stopColor="#a1a7ad" />
          <stop offset=".54" stopColor="#393d40" />
          <stop offset=".6" stopColor="#ddd" />
          <stop offset=".65" stopColor="#141619" />
          <stop offset=".9" stopColor="#313338" />
          <stop offset="1" stopColor="#111" />
        </radialGradient>
      </defs>
      <ellipse
        cx="273"
        cy="189"
        rx="228"
        ry="7"
        style={{ filter: "blur(6px)" }}
        opacity=".45"
      />
      <path fill="#181b20" d="M56 128h430v40H56z" />
      <path
        fill="url(#metal)"
        stroke="#939aa3"
        d="M48 154 52 49Q53 31 71 30H332Q359 30 377 49L425 101 475 116Q492 122 492 158L461 162C455 109 383 112 381 164H166C162 111 90 110 86 164L48 160Z"
      />
      <path fill="url(#glass)" d="M328 45H349Q360 46 374 61L411 102 328 94Z" />
      <path
        fill="none"
        stroke="#969da5"
        d="M317 35V156H192V41H311M327 155H373L386 132 386 103M59 37V146M65 107H305"
      />
      <path
        stroke="#333940"
        strokeWidth="5"
        strokeLinecap="round"
        d="M291 102h13m28 0h12M168 151H379M390 92h12"
      />
      <path fill="#fcffff" d="M448 115 480 122 486 132 465 130Z" />
      <path fill="#d92e31" d="M51 74h8v45H50z" />
      {[126, 421].map((x) => (
        <circle key={x} cx={x} cy="161" r="32" fill="url(#rim)" />
      ))}
      <text
        x="114"
        y="85"
        fill="#222831"
        fontSize="22"
        fontWeight="650"
        letterSpacing="9"
      >
        BRÉVAN
      </text>
    </svg>
  );
}
export default function Terrain({ dispatch }: { dispatch: boolean }) {
  const [rows, set] = useState<Job[]>([]),
    [city, C] = useState("Paris"),
    [day, D] = useState(1),
    [tech, T] = useState(""),
    [id, I] = useState(""),
    [query, Q] = useState(""),
    [error, E] = useState(""),
    [busy, B] = useState(false);
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const r = await fetch("/api/terrain");
        if (!r.ok) throw Error();
        const data = await r.json();
        if (active) set(data);
      } catch {
        if (active)
          E("Planning indisponible · Vérifiez la connexion au serveur local.");
      }
    }
    load();
    const timer = setInterval(load, 5000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);
  const agency = rows.filter((x) => x.city === city),
    today = agency.filter((x) => +x.day.slice(-1) === day);
  const people = (arr: Job[]) =>
    Array.from(new Map(arr.map((x) => [x.tech, x])).values());
  const person = today.find((x) => x.tech === tech) || today[0];
  const list = today
    .filter((x) =>
      dispatch
        ? [x.name, x.person, x.part, x.stage]
            .join(" ")
            .toLowerCase()
            .includes(query.toLowerCase())
        : x.tech === person.tech,
    )
    .sort((a, b) => a.slot.localeCompare(b.slot));
  const j = list.find((x) => x.id === id) || list[0];
  const clash = (a: Job) =>
    a.stage !== "Terminée" &&
    today.some(
      (x) =>
        x.id !== a.id &&
        x.tech === a.tech &&
        x.slot === a.slot &&
        x.stage !== "Terminée",
    );
  async function save(change: object) {
    B(true);
    E("");
    try {
      const r = await fetch("/api/terrain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: j.id,
          previous: JSON.stringify(j),
          ...change,
        }),
      });
      if (!r.ok) throw Error(await r.text());
      set(await r.json());
    } catch (e) {
      E(String(e));
    } finally {
      B(false);
    }
  }
  return (
    <main className="field">
      <aside>
        <div className="line">
          <strong className="word">BRÉVAN</strong>
          <select
            aria-label="Agence"
            value={city}
            onChange={(e) => {
              C(e.target.value);
              Q("");
              T("");
            }}
          >
            <option>Paris</option>
            <option>Lyon</option>
          </select>
        </div>
        <h1>{dispatch ? "Planning équipe" : "Ma tournée"}</h1>
        <div className="line">
          <select
            aria-label="Jour"
            value={day}
            onChange={(e) => D(+e.target.value)}
          >
            {["Mar.", "Mer.", "Jeu.", "Ven.", "Sam."].map((s, i) => (
              <option key={s} value={i + 1}>
                {s} {i + 1} déc. 2026
              </option>
            ))}
          </select>
          {!dispatch && person && (
            <select
              aria-label="Technicien"
              value={person.tech}
              onChange={(e) => T(e.target.value)}
            >
              {people(today).map((x) => (
                <option key={x.tech} value={x.tech}>
                  {x.person}
                </option>
              ))}
            </select>
          )}
        </div>
        {dispatch && (
          <input
            type="search"
            placeholder="Client, technicien, pièce ou statut"
            value={query}
            onChange={(e) => Q(e.target.value)}
          />
        )}
        <p>
          {list.length} missions ·{" "}
          {list.filter((x) => x.stage === "Terminée").length} terminées
        </p>
        <div className="route">
          {list.map((x) => (
            <button
              key={x.id}
              aria-pressed={x === j}
              onClick={() => {
                T(x.tech);
                I(x.id);
                E("");
              }}
            >
              <time>{x.slot.slice(0, 5)}</time>
              <span>
                {x.name}
                <small>
                  {dispatch ? x.person : x.kind} · {x.stage}
                </small>
                {clash(x) && <em>Conflit horaire</em>}
              </span>
            </button>
          ))}
        </div>
        <small>Démo locale · Planning du 1 au 5 décembre</small>
      </aside>
      {!j ? (
        <section>{error || "Aucune mission sur cette sélection"}</section>
      ) : (
        <section>
          <div className="hero">
            <div className="line">
              <b>{j.slot.replace("-", " – ")}</b>
              <span>●　{j.stage}</span>
            </div>
            <Van />
            <small>
              {j.kind}　/　{j.priority}　/　{j.person}
            </small>
            <h2>{j.name}</h2>
            {j.address && (
              <a
                target="_blank"
                rel="noreferrer"
                href={
                  "https://www.google.com/maps/dir/?api=1&destination=" +
                  encodeURIComponent(j.address)
                }
              >
                {j.address}　↗
              </a>
            )}
          </div>
          <div className="actions">
            <div className="spec">
              <div>
                <small>Équipement</small>
                {j.unit}
                <small>
                  {j.model} · {j.place}
                </small>
              </div>
              <div>
                <small>
                  {j.stage === "Pièce attendue"
                    ? "À commander"
                    : "Pièce prévue"}
                </small>
                {j.part || "Aucune référence indiquée"}
              </div>
            </div>
            {clash(j) && (
              <em>Deux missions sur ce créneau · À réaffecter au dispatch</em>
            )}
            {j.note && <p>Compte rendu · {j.note}</p>}
            {error && <em role="alert">{error}</em>}
            {dispatch && ["Prévue", "Pièce attendue"].includes(j.stage) && (
              <label>
                Réaffecter à un technicien disponible
                <select
                  disabled={busy}
                  value=""
                  onChange={(e) => save({ tech: e.target.value })}
                >
                  <option disabled value="">
                    Choisir un collègue
                  </option>
                  {people(agency)
                    .filter(
                      (t) =>
                        t.days.includes(day) &&
                        !today.some(
                          (x) =>
                            x.tech === t.tech &&
                            x.slot === j.slot &&
                            x.stage !== "Terminée",
                        ),
                    )
                    .map((t) => (
                      <option key={t.tech} value={t.tech}>
                        {t.person}
                      </option>
                    ))}
                </select>
              </label>
            )}
            {next[j.stage] && (!dispatch || j.stage === "Pièce attendue") && (
              <form
                key={j.id + j.stage}
                onSubmit={(e) => {
                  e.preventDefault();
                  save({
                    stage: (
                      e.nativeEvent as SubmitEvent
                    ).submitter?.getAttribute("value"),
                    note: new FormData(e.currentTarget).get("note") ?? j.note,
                  });
                }}
              >
                {["Prévue", "Sur place"].includes(j.stage) && (
                  <textarea
                    name="note"
                    maxLength={1500}
                    required={j.stage === "Sur place"}
                    defaultValue={j.note}
                    placeholder="Travaux effectués ou pièce manquante…"
                  />
                )}
                <div className="line">
                  {["Prévue", "Sur place"].includes(j.stage) && (
                    <button disabled={busy} value="Pièce attendue">
                      Pièce manquante
                    </button>
                  )}
                  <button
                    disabled={busy}
                    className="go"
                    value={next[j.stage][0]}
                  >
                    {next[j.stage][1]}　→
                  </button>
                </div>
              </form>
            )}
          </div>
        </section>
      )}
    </main>
  );
}
