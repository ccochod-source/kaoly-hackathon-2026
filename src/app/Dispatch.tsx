"use client";

import { useState } from "react";
import {
  Box,
  ChevronDown,
  ChevronRight,
  FileText,
  MapPin,
  Phone,
  UserRound,
  Navigation,
  X,
} from "lucide-react";
import type { Job, Props } from "./shared";
import Readiness from "./Readiness";
import business from "../business.json";
import s from "./Dispatch.module.css";

const groups = [
  "À affecter",
  "Planifiées",
  "En cours",
  "Pièce attendue",
  "Terminées",
  "Conflits",
  "Toutes",
];
function group(j: Job) {
  switch (j.stage) {
    case "À affecter":
      return 0;
    case "Prévue":
      return 1;
    case "Pièce attendue":
      return 3;
    case "Terminée":
      return 4;
    default:
      return 2;
  }
}
function date(j: Job) {
  return j.day.slice(5).split("-").reverse().join("/");
}
function overlaps(a: Job, b: Job) {
  if (a.day !== b.day || a.id === b.id || b.stage === "Terminée") return false;
  const [start, end] = a.slot.split("-");
  const [from, to] = b.slot.split("-");
  return a.slot === b.slot || (start < to && from < end);
}

export default function Dispatch(p: Props) {
  const { job, rows, city } = p;
  const [filter, setFilter] = useState<{ key: string; index: number }>();
  const [sort, setSort] = useState("Priorité");
  const [choice, setChoice] = useState({ id: "", tech: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [closed, setClosed] = useState("");
  const agency = rows.filter((j) => j.city === city);
  const conflicts = (j: Job) =>
    Boolean(
      j.tech &&
        j.stage !== "Terminée" &&
        rows.some((x) => x.tech === j.tech && overlaps(j, x)),
    );
  const lists = groups.map((_, i) =>
    agency.filter((j) => i === 6 || (i === 5 ? conflicts(j) : group(j) === i)),
  );
  const key = city + "/" + job.id + "/" + job.stage;
  const index = filter?.key === key ? filter.index : group(job);
  const list = lists[index].sort(
    (a, b) =>
      (sort === "Priorité"
        ? a.priority.localeCompare(b.priority)
        : sort === "Client"
          ? a.name.localeCompare(b.name, "fr")
          : 0) || (a.day + a.slot).localeCompare(b.day + b.slot),
  );
  const available = [
    ...new Map(
      agency
        .filter(
          (x) =>
            x.tech &&
            x.tech !== job.tech &&
            x.days.includes(Number(job.day.slice(-2))),
        )
        .map((x) => [x.tech, x]),
    ).values(),
  ]
    .filter((x) => !rows.some((y) => y.tech === x.tech && overlaps(job, y)))
    .sort((a, b) => a.person.localeCompare(b.person, "fr"));
  const candidate =
    available.find((t) => choice.id === key && t.tech === choice.tech) ??
    available[0];
  const assignable = [0, 1, 3].includes(group(job));
  const visible = list.some((j) => j.id === job.id) && closed !== key;

  function pick(j: Job, i: number) {
    setClosed("");
    setError("");
    setFilter({ key: city + "/" + j.id + "/" + j.stage, index: i });
    p.select(j);
  }
  function show(i: number) {
    if (lists[i].length) pick(lists[i][0], i);
    else setFilter({ key, index: i });
  }
  async function update(change: Parameters<Props["save"]>[1]) {
    setBusy(true);
    setError("");
    try {
      if (!(await p.save(job, change))) setError(key);
    } catch {
      setError(key);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={s.root} data-dark={p.dark}>
      <div className={s.layout}>
        <aside className={s.queue}>
          <div className={s.heading}>
            <h2>Interventions</h2>
            <select
              aria-label="Agence"
              value={city}
              onChange={(e) => {
                const next = rows.find((j) => j.city === e.target.value);
                if (next) {
                  setFilter(undefined);
                  setClosed("");
                  p.setCity(next.city);
                  p.select(next);
                }
              }}
            >
              {[...new Set(rows.map((j) => j.city))].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <button
              onClick={() => p.go("Appels")}
              title="Appels"
              aria-label="Appels"
            >
              <Phone size={18} />
            </button>
          </div>
          <div className={s.tools}>
            <label>
              {sort}
              <select
                aria-label="Trier par"
                value={sort}
                onChange={(e) => setSort(e.target.value)}
              >
                {["Priorité", "Date", "Client"].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
              <ChevronDown size={14} />
            </label>
            <label>
              {groups[index]} · {list.length}
              <ChevronDown size={14} />
              <select
                aria-label="Filtrer les interventions"
                value={index}
                onChange={(e) => show(Number(e.target.value))}
              >
                {groups.map((g, i) => (
                  <option key={g} value={i}>
                    {g}{job.demo && i === 3 ? " · session" : ""} ({lists[i].length})
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className={s.list} key={city + index + sort}>
            {!list.length && (
              <p>Aucune intervention dans cette catégorie à {city}.</p>
            )}
            {list.map((j) => (
              <button
                key={j.id}
                className={s.item}
                title={j.address}
                aria-current={visible && job.id === j.id}
                onClick={() => pick(j, index)}
              >
                <span>
                  <strong>{j.name}</strong>
                  <small>{j.unit || j.kind}</small>
                </span>
                <time>
                  {j.slot.slice(0, 5)}
                  <small>{date(j)}</small>
                </time>
                {j.stage === "À affecter" && <em className={s.wait}>Créneau proposé</em>}
                {j.priority !== "P3" && (
                  <em className={j.priority === "P1" ? s.urgent : undefined}>{j.priority === "P1" ? "Urgente" : "Prioritaire"}</em>
                )}
                {conflicts(j) && <em className={s.urgent}>Conflit de planning</em>}
              </button>
            ))}
          </div>
          <div className={s.metrics}>
            <button onClick={() => job.demo ? p.go("Stocks") : show(3)}>
              <Box />
              <span>
                <b>{job.demo ? business.agencies[city === "Lyon" ? "lyon" : "idf"].waiting : lists[3].length}</b> en attente de pièce
                {job.demo && " · planning initial"}
              </span>
              <ChevronRight />
            </button>
            <button onClick={() => p.go("Facturation")}>
              <FileText />
              {city === "Lyon" ? (
                <span>Lyon · Compteurs de relance incomplets</span>
              ) : (
                <span>IDF · <b>{business.invoiceCount}</b> factures échues sans relance</span>
              )}
              <ChevronRight />
            </button>
          </div>
        </aside>
        <div className={s.detail} key={key}>
          {!visible && <p>Sélectionnez une intervention dans la file.</p>}
          {visible && (
            <article className={s.card}>
              <div className={s.heading}>
                <strong className={s.stage} data-stage={job.stage}>{job.stage}</strong>
                <time>
                  {job.stage === "À affecter" && <span>Créneau proposé · </span>}
                  {date(job)} · {job.slot}
                </time>
                <button
                  aria-label="Fermer le détail"
                  onClick={() => setClosed(key)}
                >
                  <X size={16} />
                </button>
              </div>
              <h3>{job.unit || job.kind}</h3>
              <small>
                {[job.unit && job.kind, job.model, job.place].filter(Boolean).join(" · ")}
              </small>
              <div className={s.location}>
                <MapPin size={18} />
                <span>
                  <strong>{job.name}</strong>
                  <small>{job.address}</small>
                </span>
                <button onClick={() => p.go("Carte")}>
                  <Navigation size={16} /> Itinéraire
                </button>
              </div>
              <Readiness {...p}/>
              {job.note && <p>{job.note}</p>}
              {job.person && job.stage !== "À affecter" && (
                <p>Technicien · {job.person}</p>
              )}
              {conflicts(job) && <em>Conflit de planning sur ce créneau</em>}
              {job.stage === "Pièce attendue" && (
                <>
                  <p>{job.part || "Pièce en attente"}</p>
                  <button
                    className={s.receive}
                    disabled={busy}
                    onClick={() => update({ stage: "Prévue", note: job.note })}
                  >
                    Pièce reçue · Replanifier
                  </button>
                </>
              )}
              {assignable && (
                <div className={s.assignment}>
                  <UserRound size={18} />
                  <label>
                    Technicien disponible
                    {candidate ? (
                      <select
                        disabled={busy}
                        value={candidate.tech}
                        onChange={(e) =>
                          setChoice({ id: key, tech: e.target.value })
                        }
                      >
                        {available.map((t) => (
                          <option key={t.tech} value={t.tech}>
                            {t.person}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <small>Aucun autre technicien sur ce créneau</small>
                    )}
                  </label>
                  {candidate && (
                    <button
                      className={s.primary}
                      disabled={busy}
                      onClick={() => update({ tech: candidate.tech })}
                    >
                      {job.tech && job.stage !== "À affecter"
                        ? "Réaffecter"
                        : "Affecter"}
                    </button>
                  )}
                </div>
              )}
              {error === key && (
                <em role="alert">
                  Modification refusée. Vérifiez le planning et réessayez.
                </em>
              )}
            </article>
          )}
        </div>
      </div>
    </section>
  );
}
