"use client";

import { useEffect, useId, useState } from "react";
import { CalendarDays, ChevronDown, History, ListChecks } from "lucide-react";
import type { Job, Props } from "./shared";
import s from "./Brief.module.css";

const checks = [
  "Vérifier le nom complet du technicien et sa maîtrise de la marque",
  "Confirmer la réception des pièces et le stock du véhicule",
  "Contrôler le contrat et la garantie de chaque appareil",
  "Préparer les bons à faire signer et à transmettre au bureau",
];

function Checklist({ storageKey }: { storageKey: string }) {
  const noteId = useId();
  const [values, setValues] = useState<Record<string, string>>(() => {
    try {
      const data = JSON.parse(localStorage.getItem(storageKey) || "{}");
      return Object.fromEntries(Object.entries(data).filter((entry): entry is [string, string] =>
        typeof entry[1] === "string"));
    } catch {
      return {};
    }
  });
  const [failed, setFailed] = useState(false);
  function change(key: string, value: string) {
    const next = { ...values, [key]: value };
    setValues(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }
  return (
    <div className={s.checks}>
      <strong><ListChecks size={17} /> Avant le départ · {checks.filter(c => values[c]).length}/{checks.length}</strong>
      {checks.map(c => (
        <label key={c}>
          <input type="checkbox" checked={!!values[c]}
            onChange={e => change(c, e.target.checked ? "oui" : "")} />
          {c}
        </label>
      ))}
      <label className={s.note} htmlFor={noteId}>Retour terrain (facultatif)</label>
      <textarea id={noteId} placeholder="Point à vérifier…"
        value={values.note ?? ""} onChange={e => change("note", e.target.value)} />
      <small role="status">{failed ? "Enregistrement impossible sur cet appareil." :
        "Contrôles et notes de la journée conservés dans ce navigateur uniquement."}</small>
    </div>
  );
}

type Step = { at: string; action: string };

function Replay({ job }: { job: Job & { history?: Step[] } }) {
  const steps = job.history ?? [];
  const [index, setIndex] = useState(0);
  const position = Math.min(index, steps.length - 1);
  const step = steps[position];
  const stamp = step && new Date(step.at);
  return (
    <div className={s.block}>
      <strong><History size={16} /> Historique · {job.name} · {job.id}</strong>
      {step ? <>
        <div className={s.row}>
          <button type="button" disabled={!position} onClick={() => setIndex(position - 1)}>Précédente</button>
          {position + 1} / {steps.length}
          <button type="button" disabled={position === steps.length - 1}
            onClick={() => setIndex(position + 1)}>Suivante</button>
        </div>
        <div aria-live="polite">
          <small>{Number.isNaN(stamp.getTime()) ? step.at : stamp.toLocaleString("fr-FR", { timeZone: "Europe/Paris" })}</small>
          <div>{step.action}</div>
        </div>
      </> : <small>Aucune étape enregistrée pour cette intervention.</small>}
    </div>
  );
}

function parisNow() {
  const date = new Date();
  const timeZone = "Europe/Paris";
  const today = date.toLocaleDateString("sv-SE", { timeZone });
  const next = new Date(today + "T00:00:00Z");
  next.setUTCDate(next.getUTCDate() + 1);
  return {
    today, tomorrow: next.toISOString().slice(0, 10),
    time: date.toLocaleTimeString("fr-FR", { timeZone, hour: "2-digit", minute: "2-digit" }),
  };
}

function interval(slot: string) {
  const match = slot.match(/^([01]\d:[0-5]\d|2[0-3]:[0-5]\d)\s*[-–]\s*([01]\d:[0-5]\d|2[0-3]:[0-5]\d)$/);
  return match && match[1] < match[2] ? match.slice(1) : null;
}

function assigned(j: Job) {
  return Boolean(j.tech) && j.stage !== "À affecter";
}

function control(j: Job, active: Job[], now: ReturnType<typeof parisNow>) {
  const slot = interval(j.slot);
  const issues: string[] = [];
  if (!slot) issues.push("Horaire à préciser");
  if (slot && (j.day < now.today || (j.day === now.today && slot[1] <= now.time)))
    issues.push("Créneau passé · dossier ouvert");
  const clashes = slot ? active.filter(other => {
    if (other.id === j.id || other.tech !== j.tech) return false;
    const range = interval(other.slot);
    return range && range[0] < slot[1] && slot[0] < range[1];
  }) : [];
  if (clashes.length) issues.push("Chevauchement avec " + clashes.map(x => x.id).join(", "));
  const outside = /^2026-12-0[1-5]$/.test(j.day) && !j.days.includes(Number(j.day.slice(-2)));
  if (outside) issues.push("Jour absent du planning du technicien");
  const action = clashes.length || outside ? "Revoir l’affectation ou le créneau" :
    !slot ? "Préciser l’horaire" :
    j.stage === "Pièce attendue" ? "Confirmer la livraison avant le départ" :
    j.stage === "Sur place" ? "Consigner le diagnostic" :
    j.stage === "En route" ? "Confirmer l’arrivée" :
    issues.length ? "Vérifier le passage et actualiser le dossier" :
    j.part ? "Vérifier la pièce à emporter" : "Confirmer le rendez-vous";
  return { issues, action, owner: j.person || j.tech };
}

export default function Brief(p: Props) {
  const dayId = useId();
  const [now, setNow] = useState<ReturnType<typeof parisNow>>();
  const [choice, setChoice] = useState("");
  const [open, setOpen] = useState(false);
  useEffect(() => {
    setNow(parisNow());
    if (!open) return;
    const timer = window.setInterval(() => setNow(parisNow()), 30000);
    return () => window.clearInterval(timer);
  }, [open]);

  const day = choice || now?.tomorrow || "";
  const pending = p.rows.filter(j => j.city === p.city && j.stage !== "Terminée" && !assigned(j));
  const scheduled = p.rows.filter(j => j.stage !== "Terminée" && assigned(j) && j.day);
  const available = [...new Set(scheduled.filter(j => j.city === p.city).map(j => j.day))].sort();
  const active = scheduled.filter(j => j.day === day);
  const demo = p.job.demo;
  const visits = active.filter(j => j.city === p.city).sort((a, b) =>
    a.priority.localeCompare(b.priority) || a.slot.localeCompare(b.slot));
  const sites = new Map<string, Job[]>();
  for (const visit of visits) {
    const key = demo ? visit.id : visit.address.trim().toLowerCase().replace(/\s+/g, " ") || visit.id;
    const group = sites.get(key) ?? [];
    group.push(visit);
    sites.set(key, group);
  }
  return (
    <details className={s.panel} data-dark={p.dark} onToggle={e => setOpen(e.currentTarget.open)}>
      <summary>
        <CalendarDays size={19} />
        <span>Préparer la tournée{!choice && " de demain"}
          {now && <small>{p.city} · {day.split("-").reverse().join("/")} · {visits.length} visite{visits.length > 1 && "s"}{!demo && ` · ${sites.size} site${sites.size > 1 ? "s" : ""}`}{pending.length > 0 && ` · ${pending.length} à affecter`}</small>}
        </span>
        <ChevronDown size={17} />
      </summary>
      {open && now && <>
        <div className={s.block}>
          <div className={s.row}>
            <label htmlFor={dayId}>Date de tournée (obligatoire)</label>
            <input id={dayId} required type="date" value={day} onChange={e => setChoice(e.target.value)} />
            <button type="button" aria-pressed={!choice} onClick={() => setChoice("")}>Demain</button>
            {available.map(d => <button type="button" key={d} aria-label={d.split("-").reverse().join("/")} aria-pressed={day === d}
              onClick={() => setChoice(d)}>{d.slice(5).split("-").reverse().join("/")}</button>)}
          </div>
          {!visits.length ? <p>Aucune visite affectée à {p.city} pour cette date. {available.length ?
            "Choisissez une date disponible ci-dessus." : "Aucune autre date ouverte dans les données reçues."}</p> :
            <small>Objectifs de dépannage · P1 le jour même, P2 sous 24 h, P3 selon planning. Sans heure de demande ni contrat, le délai garanti reste à vérifier.</small>}
        </div>
        {pending.length > 0 && <div className={s.block}>
          <strong>À affecter à {p.city} · {pending.length}</strong>
          <small>Demandes hors tournée, sans créneau confirmé. Sélectionnez une demande pour préparer son affectation.</small>
          {pending.map(j => <div key={j.id} className={s.row}>
            <b>{j.priority || "Priorité inconnue"}</b>
            <button type="button" aria-current={p.job.id === j.id} onClick={() => p.select(j)}>{j.name} · {j.id}</button>
          </div>)}
        </div>}
        {visits.length > 0 && <Checklist key={p.city + day} storageKey={`brevan:brief:v1:${p.city}:${day}`} />}
        <Replay key={p.job.id} job={p.job} />
        {visits.length > 0 && <div className={s.sites} role="region" aria-label="Visites de la tournée" tabIndex={0}>
          {Array.from(sites, ([key, group]) => (
            <div className={s.block} key={key}>
              <strong>{group[0].address || "Adresse à préciser"}{group.length > 1 && ` · ${group.length} visites à coordonner`}</strong>
              {group.map(j => {
                const { issues, action, owner } = control(j, active, now);
                return <div key={j.id} className={s.visit} aria-current={p.job.id === j.id}>
                  <div className={s.row}>
                    <b>{j.priority || "Priorité inconnue"} · {interval(j.slot) ? j.slot : "Horaire à préciser"}</b>
                    <button type="button" onClick={() => p.select(j)}>{j.name} · {j.id}</button>
                  </div>
                  <small>{[j.stage, j.model || j.unit, j.part].filter(Boolean).join(" · ")}</small>
                  {issues.length > 0 && <div className={s.warning}>{issues.join(" · ")}</div>}
                  <div>Responsable · {owner}</div>
                  <div>À faire · {action}</div>
                </div>;
              })}
            </div>
          ))}
        </div>}
      </>}
    </details>
  );
}
