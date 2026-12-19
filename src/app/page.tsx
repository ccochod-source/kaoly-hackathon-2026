"use client";

import { useState } from "react";
import business from "../business.json";
import Advisor from "./Advisor";
import Business from "./Business";

import Terrain from "./Terrain";
const tabs = ["Terrain", "Dispatch", "Appels", "Direction"];
const paths = [
  "M3 18a10 10 0 1 1 18 0H3Zm9-4 5-6M6 12h1m5-6v1",
  "M4 3h4l2 5-3 2q2 5 7 7l2-3 5 2v4q0 2-4 1Q4 18 3 6q0-3 1-3Z",
  "M3 3v17h18M6 15l5-6 4 3 6-8",
  "M20 8H5a2 2 0 0 1 0-4h13v4M3 6v12q0 2 2 2h15V8m1 4h-6v4h6Z",
  "M6 2h12v20l-3-2-3 2-3-2-3 2ZM9 8h6m-6 4h4",
  "M12 3a9 9 0 1 0 .01 0M12 7v6l4 2",
  "M3 11a9 9 0 0 1 18 0v6h-4v-6h4M3 11v6h4v-6H3m17 6q0 4-8 4",
  "m3 7 9-5 9 5v10l-9 5-9-5ZM3 7l9 5 9-5m-9 5v10M8 4l9 5",
  "M14 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM2 21q0-7 8-7t8 7m1-15v6m-3-3h6",
];
function Icon({ index }: { index: number }) {
  return (
    <svg
      aria-hidden="true"
      width="23"
      height="23"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.55"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[index]} />
    </svg>
  );
}

const fmt = (n: number) =>
  n.toLocaleString("fr-FR", { maximumFractionDigits: 2 });
const b = business;
const priorities = [
  [
    fmt(b.invoiceCount) + " factures sans relance",
    fmt(b.unreminded) + " €",
    "Vérifier les règlements reçus, puis relancer les plus gros soldes. Total en retard, toutes relances confondues : " +
      fmt(b.overdue) +
      " €.",
  ],
  [
    "Devis de remplacement tardifs",
    fmt(b.slow),
    "Envois au-delà de trois jours, de novembre 2025 à octobre 2026. Revoir avec l’ADV les délais d’envoi. Devis gagnés parmi les envois tardifs : " +
      fmt(b.slowWon) +
      " sur " +
      fmt(b.slow) +
      ". Envois rapides : " +
      fmt(b.fastWon) +
      " sur " +
      fmt(b.fast) +
      ".",
  ],
  [
    "Appels SAV manqués",
    fmt(b.missed),
    "Sur les douze derniers mois, une tentative manquée peut être un rappel. Croiser le journal des " +
      fmt(b.calls) +
      " appels avec les rappels effectués avant de rappeler les clients.",
  ],
  [
    "Interventions en attente de pièces",
    fmt(b.waiting),
    "Confirmer les dates de livraison auprès des fournisseurs avant de réserver les créneaux de reprise.",
  ],
  [
    "Clients à reconquérir",
    fmt(b.prospects),
    "Contrats échus sur douze mois, sans contrat actif identifié. Vérifier le dernier contact dans le CRM et attribuer les prochaines relances aux commerciaux.",
  ],
];

const cities = {
  idf: { name: "Paris", town: "Gennevilliers", lat: 48.93, lon: 2.3 },
  lyon: { name: "Lyon", town: "Vénissieux", lat: 45.7, lon: 4.89 },
};

function AgencyMap() {
  const [agency, select] = useState<keyof typeof cities>("idf");
  const [zoom, change] = useState(11);
  const [offline, fail] = useState(false);
  const city = cities[agency];
  const stats = b.agencies[agency];
  const scale = 2 ** zoom;
  const x = (scale * (city.lon + 180)) / 360;
  const y =
    (scale * (1 - Math.asinh(Math.tan((city.lat * Math.PI) / 180)) / Math.PI)) /
    2;
  return (
    <section className="bo-map" aria-label="Planning par agence">
      {offline ? (
        <svg
          className="bo-france"
          viewBox="0 0 400 400"
          aria-label="Repère schématique en France métropolitaine"
        >
          <path
            fill="#faf9f4"
            stroke="#bcc7c5"
            strokeWidth="2"
            d="M185 19l29-6 18 20 24 6 9 12 15-10 8 18 27 12 45 9-15 37-3 30-19 5-32 49 17-4 13 29-8 13 17 25-9 15 24 15-39 33-34-10-19 5-29-8-26 17 2 25-30 1-22-12-31 4-52-26 17-37 10-57-12-25 11-8-34-34 1-23-48-21 4-23 36-7 19 13 25-3-8-43 18 4 7 18 38 6 7-18 32-13Z"
          />
          <circle
            cx={agency === "idf" ? 201 : 269}
            cy={agency === "idf" ? 111 : 233}
            r="9"
            fill="#176aff"
            stroke="white"
            strokeWidth="3"
          />
        </svg>
      ) : (
        <>
          <div className="bo-tiles" key={agency + zoom}>
            {Array.from({ length: 49 }, (_, i) => {
              const u = Math.floor(x) + (i % 7) - 3,
                v = Math.floor(y) + Math.floor(i / 7) - 3;
              return (
                <img
                  key={i}
                  alt=""
                  draggable={false}
                  width="256"
                  height="256"
                  style={{
                    left: Math.round((u - x) * 256),
                    top: Math.round((v - y) * 256),
                  }}
                  src={`https://tile.openstreetmap.org/${zoom}/${u}/${v}.png`}
                  onError={() => fail(true)}
                />
              );
            })}
          </div>
          <div className="bo-pin" aria-label={"Centre de " + city.town} />
          <div className="bo-zoom">
            {[1, -1].map((d) => (
              <button
                key={d}
                disabled={zoom + d < 7 || zoom + d > 15}
                aria-label={d > 0 ? "Zoom avant" : "Zoom arrière"}
                onClick={() => change(zoom + d)}
              >
                {d > 0 ? "+" : "−"}
              </button>
            ))}
          </div>
        </>
      )}
      <div className="bo-switch">
        {(["idf", "lyon"] as const).map((id) => (
          <button
            key={id}
            aria-pressed={agency === id}
            onClick={() => select(id)}
          >
            {cities[id].name}
          </button>
        ))}
      </div>
      <div className="bo-summary" aria-live="polite">
        <small>{city.town} · Commune · 1–5 déc. 2026</small>
        <strong>
          {fmt(stats.planned + stats.active + stats.waiting)} interventions
        </strong>
        {stats.planned} planifiées · {stats.active} en cours · {stats.waiting}{" "}
        en attente
      </div>
      <div className="bo-credit">
        {offline ? (
          <button onClick={() => fail(false)}>
            Carte hors ligne · Réessayer
          </button>
        ) : (
          <a href="https://www.openstreetmap.org/copyright">
            © OpenStreetMap contributors
          </a>
        )}
      </div>
    </section>
  );
}

export default function Page() {
  const [tab, setTab] = useState(0);
  const [view, V] = useState(0);
  return (
    <div className="bo-shell">
      {tab < 2 ? (
        <Terrain dispatch={tab === 1} />
      ) : tab === 2 ? (
        <Advisor />
      ) : (
        <>
          <div className="views">
            {["Priorités", "Résultat", "Trésorerie"].map((n, i) => (
              <button key={n} aria-pressed={view === i} onClick={() => V(i)}>
                {n}
              </button>
            ))}
          </div>
          {view ? (
            <Business view={view === 1 ? "result" : "cash"} />
          ) : (
            <main className="director">
              <small>PARIS ET LYON　 /　 30 NOVEMBRE 2026</small>
              <h1>Priorités de direction</h1>
              <article>
                {priorities.map(([title, value, detail]) => (
                  <details key={title}>
                    <summary>
                      {title}
                      <strong>{value}</strong>Voir le détail ＋
                    </summary>
                    <p>{detail}</p>
                  </details>
                ))}
              </article>
              <AgencyMap />
            </main>
          )}
        </>
      )}
      <nav className="bo-nav" aria-label="Navigation principale">
        {tabs.map((label, i) => (
          <button
            key={label}
            aria-current={tab === i ? "page" : undefined}
            onClick={() => {
              setTab(i);
              window.scrollTo(0, 0);
            }}
          >
            <Icon index={[7, 5, 1, 2][i]} />
            {label}
          </button>
        ))}
      </nav>
    </div>
  );
}
