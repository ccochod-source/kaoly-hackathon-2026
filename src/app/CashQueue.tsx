"use client";
import { useEffect, useState } from "react";
import { ChevronRight, CheckCircle2, Undo2 } from "lucide-react";
import type { Props } from "./shared";
import s from "./CashQueue.module.css";

type Action = {
  id: string;
  city: string;
  client: string;
  ref: string;
  group: string;
  title: string;
  reason: string;
  proof: string[];
  amount: number | null;
  unit: string;
  asOf: string;
};
type Entry = { id: string; at: string; valid: boolean; role: string };
const key = "brevan.cash.log.v1";
const euro = new Intl.NumberFormat("fr-FR", {
  style: "currency",
  currency: "EUR",
});
function journal(): Entry[] {
  const entries = JSON.parse(localStorage.getItem(key) ?? "[]");
  if (
    !Array.isArray(entries) ||
    entries.some(
      (e) =>
        typeof e?.id !== "string" ||
        typeof e.valid !== "boolean" ||
        typeof e.at !== "string",
    )
  )
    throw Error();
  return entries;
}
export default function CashQueue(p: Props) {
  const [data, setData] = useState<Action[] | null>(null),
    [error, setError] = useState(false),
    [retry, reload] = useState(0);
  const [log, setLog] = useState<Entry[]>([]),
    [blocked, block] = useState(false);
  const [group, filter] = useState("Tout"),
    [query, search] = useState(""),
    [done, showDone] = useState(false),
    [limit, more] = useState(15);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/desk?tab=Cash", { signal: controller.signal })
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then((body) => {
        const list = Array.isArray(body) ? body : body?.actions;
        if (
          !Array.isArray(list) ||
          list.some(
            (x) =>
              typeof x?.id !== "string" ||
              !Array.isArray(x.proof) ||
              typeof x.asOf !== "string",
          )
        )
          throw Error();
        if (!controller.signal.aborted) setData(list);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      });
    return () => controller.abort();
  }, [retry]);
  useEffect(() => {
    function sync() {
      try {
        setLog(journal());
        block(false);
      } catch {
        block(true);
      }
    }
    sync();
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  function validate(id: string) {
    try {
      const next = [
        ...journal(),
        { id, at: new Date().toISOString(), role: p.role, valid: !done },
      ];
      localStorage.setItem(key, JSON.stringify(next));
      setLog(next);
      block(false);
    } catch {
      block(true);
    }
  }
  if (error)
    return (
      <section className={s.root}>
        File indisponible. Vérifiez la réponse du service Cash.{" "}
        <button
          onClick={() => {
            setError(false);
            reload(retry + 1);
          }}
        >
          Réessayer
        </button>
      </section>
    );
  if (!data) return <p role="status">Lecture des dossiers…</p>;
  const state = new Map(log.map((e) => [e.id, e.valid]));
  const agency = data.filter((a) => a.city === p.city);
  const items = agency.filter(
    (a) =>
      !!state.get(a.id) === done &&
      (group === "Tout" || group === a.group) &&
      [a.client, a.ref, a.title, ...a.proof]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  return (
    <section className={s.root} data-dark={p.dark}>
      <div className={s.top}>
        <h2>Actions de trésorerie</h2>
        <span>
          {p.city}{" "}
          {data[0] && "· " + data[0].asOf.split("-").reverse().join("/")}
        </span>
      </div>
      <p>
        Les montants restent séparés. Valider inscrit une décision dans ce
        navigateur, sans envoi ni encaissement.
      </p>
      <div className={s.tools}>
        <select
          aria-label="Famille"
          value={group}
          onChange={(e) => {
            filter(e.target.value);
            more(15);
          }}
        >
          {["Tout", "Factures", "Garanties", "Devis", "Contrats", "Pannes"].map(
            (g) => (
              <option key={g}>{g}</option>
            ),
          )}
        </select>
        <input
          type="search"
          aria-label="Rechercher un dossier"
          placeholder="Client, référence…"
          value={query}
          onChange={(e) => {
            search(e.target.value);
            more(15);
          }}
        />
        <button
          aria-pressed={done}
          onClick={() => {
            showDone(!done);
            more(15);
          }}
        >
          {done ? "Voir à traiter" : "Voir validés"}
        </button>
      </div>
      {blocked && (
        <p role="alert">
          Journal local indisponible. Aucune nouvelle décision enregistrée.
        </p>
      )}
      <p aria-live="polite">
        {items.length} {done ? "validé(s)" : "à traiter"} · Priorité aux
        garanties à déposer et aux retards
      </p>
      {!items.length && (
        <p>
          {!agency.length
            ? "Aucun dossier fourni pour cette agence."
            : done
              ? "Aucune validation locale pour cette sélection."
              : "Aucun dossier à traiter avec ces filtres. Consultez les validations ou élargissez la recherche."}
        </p>
      )}
      {items.slice(0, limit).map((a) => (
        <details key={a.id} className={s.item}>
          <summary>
            <ChevronRight size={17} />
            <div>
              <small>
                {a.group} · {a.client}
              </small>
              <strong>{a.title}</strong>
              <small>{a.reason}</small>
            </div>
            {a.amount !== null && (
              <b>
                {euro.format(a.amount / 100)} <small>{a.unit}</small>
              </b>
            )}
          </summary>
          <div className={s.proof}>
            Sources · {a.ref}
            <ul>
              {a.proof.map((v, i) => (
                <li key={i}>{v}</li>
              ))}
            </ul>
            {log
              .filter((e) => e.id === a.id)
              .map((e, i) => (
                <p key={i}>
                  {e.valid ? "Validé" : "Rouvert"} · {e.role} ·{" "}
                  {new Date(e.at).toLocaleString("fr-FR")}
                </p>
              ))}
            <button onClick={() => validate(a.id)}>
              {done ? <Undo2 size={16} /> : <CheckCircle2 size={16} />}
              {done ? "Rouvrir" : "Valider localement"}
            </button>
          </div>
        </details>
      ))}
      {items.length > limit && (
        <button onClick={() => more(limit + 15)}>Afficher la suite</button>
      )}
    </section>
  );
}
