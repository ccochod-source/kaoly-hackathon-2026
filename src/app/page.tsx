"use client";
import { useEffect, useRef, useState } from "react";
import { roles, tabs, type Props, type Job } from "./shared";
import Home from "./Home";
import Shell from "./Shell";
import Desk from "./Desk";
import Dispatch from "./Dispatch";
import Mobile from "./Mobile";
import Insights from "./Insights";
import Geo from "./Geo";
import Advisor from "./Advisor";
function Calls(p: Props) {
  const [voice, V] = useState(false);
  return (
    <div className="phone">
      <button onClick={() => V(!voice)}>
        {voice ? "← Saisie d’appel" : "Ouvrir le conseiller vocal ↗"}
      </button>
      {voice ? (
        <Advisor />
      ) : (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            if (
              await p.create({
                name: String(f.get("name")),
                address: String(f.get("address")),
                unit: String(f.get("unit")),
                note: String(f.get("note")),
              })
            )
              p.go("Interventions");
          }}
        >
          <h1>Nouvel appel</h1>
          <p>Le dossier sera transmis au dispatch de {p.city}.</p>
          <select
            aria-label="Agence"
            value={p.city}
            onChange={(e) => p.setCity(e.target.value)}
          >
            <option>Paris</option>
            <option>Lyon</option>
          </select>
          {Object.entries({
            name: "Établissement",
            address: "Adresse avec code postal",
            unit: "Équipement",
            note: "Panne signalée",
          }).map(([k, v]) => (
            <label key={k}>
              {v}
              <input name={k} required maxLength={500} />
            </label>
          ))}
          <button>Créer la demande →</button>
        </form>
      )}
    </div>
  );
}
export default function Page() {
  const [rows, R] = useState<Job[]>([]),
    [id, I] = useState(""),
    [role, S] = useState(roles[0]),
    [tab, T] = useState(tabs[0]),
    [error, E] = useState("");
  const version = useRef(0),
    pending = useRef(false);
  useEffect(() => {
    let last = "",
      alive = true;
    const route = () => {
      const [r, t, i] = location.hash.slice(1).split("/");
      S(roles[+r] || roles[0]);
      T(tabs[+t] || tabs[0]);
      I(i || "");
    };
    route();
    window.addEventListener("hashchange", route);
    async function refresh() {
      if (pending.current) return;
      const v = version.current;
      try {
        const res = await fetch("/api/terrain", { cache: "no-store" });
        if (!res.ok) throw Error();
        const str = await res.text();
        if (!alive || v !== version.current) return;
        if (last !== str) {
          R(JSON.parse(str));
          last = str;
        }
        E((x) => (x.startsWith("Planning indisponible") ? "" : x));
      } catch {
        if (alive)
          E("Planning indisponible. Vérifiez le serveur de démonstration.");
      }
    }
    refresh();
    const timer = setInterval(refresh, 5000);
    return () => {
      alive = false;
      clearInterval(timer);
      window.removeEventListener("hashchange", route);
    };
  }, []);
  const job = rows.find((x) => x.id === id) || rows[0];
  useEffect(() => {
    if (job)
      history.replaceState(
        null,
        "",
        "#" + roles.indexOf(role) + "/" + tabs.indexOf(tab) + "/" + job.id,
      );
  }, [role, tab, job?.id]);
  async function send(payload: object) {
    if (pending.current) return false;
    pending.current = true;
    version.current++;
    E("");
    try {
      const res = await fetch("/api/terrain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw Error((await res.text()).slice(0, 160));
      const data = await res.json();
      R(data);
      if ("create" in payload) I(data[0].id);
      return true;
    } catch (e) {
      E(e instanceof Error ? e.message : "Échec de la sauvegarde");
      return false;
    } finally {
      pending.current = false;
    }
  }
  if (!job)
    return (
      <main style={{ padding: 50 }}>{error || "Ouverture du planning…"}</main>
    );
  const p: Props = {
    job,
    rows,
    role,
    tab,
    dark: role === roles[1],
    city: job.city,
    select: (j) => I(j.id),
    setCity: (c) => I(rows.find((x) => x.city === c)?.id || job.id),
    setRole: (r) => {
      S(r);
      T(tabs[0]);
    },
    go: T,
    save: (j, change) =>
      send({ id: j.id, previous: JSON.stringify(j), ...change }),
    create: (fields) => send({ create: { ...fields, city: job.city } }),
  };
  return (
    <>
      {roles.indexOf(role) >= 2 ? (
        <Mobile key={role} {...p} />
      ) : (
        <Shell {...p}>
          {tab === "Accueil" && !p.dark ? (
            <Home {...p} />
          ) : tab === "Carte" ? (
            <div
              style={{ position: "relative", height: "100%", minHeight: 480 }}
            >
              <Geo {...p} />
              <div className="mapoptions">
                {["Paris", "Lyon"].map((c) => (
                  <button
                    key={c}
                    aria-pressed={p.city === c}
                    onClick={() => p.setCity(c)}
                  >
                    {c}
                  </button>
                ))}
                <button onClick={() => T("Interventions")}>{job.name} →</button>
              </div>
            </div>
          ) : tab === "Appels" ? (
            <Calls {...p} />
          ) : ["Accueil", "Interventions"].includes(tab) ? (
            <Dispatch {...p} />
          ) : [
              "Planning",
              "Techniciens",
              "Stocks",
              "Clients",
              "Devis",
              "Contrats",
              "Facturation",
              "Opportunités",
              "Relances",
            ].includes(tab) ? (
            <Desk key={tab} {...p} />
          ) : (
            <Insights key={tab} {...p} />
          )}
        </Shell>
      )}
      {error && (
        <button role="alert" className="brerror" onClick={() => E("")}>
          {error} ×
        </button>
      )}
    </>
  );
}
