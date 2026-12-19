"use client";

import { ArrowRight, ChevronRight, Map } from "lucide-react";
import business from "../business.json";
import { lyonMissing } from "./Business";
import type { Job, Props } from "./shared";
import s from "./Home.module.css";

const number = new Intl.NumberFormat("fr-FR");
const euros = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });
const shortDate = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeZone: "UTC" });

function location(j: Job) {
  return j.address.match(/\b\d{5}\s+(.+)$/)?.[1] || j.address || j.city;
}

function decision(job: Job) {
  if (job.stage === "Pièce attendue") return "Pièce à réceptionner";
  if (job.stage === "Prévue") return "Prochaine intervention";
  return job.stage === "À affecter" ? "Technicien à affecter" : job.stage === "En route" ? "Technicien en route" : "Intervention en cours";
}

export default function Home(p: Props) {
  const dates = p.rows.map(j => j.day).filter(Boolean).sort();
  const first = dates[0];
  const last = dates[dates.length - 1];
  const waiting = p.rows.filter(j => j.stage === "Pièce attendue");
  const waitingJob = waiting.find(j => j.city === p.city && j.day === p.job.day)
    ?? waiting.find(j => j.city === p.city) ?? waiting[0];
  const useSnapshot = p.job.demo && p.rows.some(j => !j.priority || j.priority === "—") && !waitingJob;
  const metrics = [
    {
      value: useSnapshot ? number.format(business.waiting) : first ? number.format(waiting.length) : "—",
      label: "Missions en attente de pièce",
      proof: useSnapshot ? "Paris et Lyon · Relevé du 1ᵉʳ décembre 2026" : first
        ? "Paris et Lyon · " + shortDate.format(new Date(first)) +
          (last === first ? "" : " – " + shortDate.format(new Date(last)))
        : "Aucune date dans le planning chargé",
      tab: useSnapshot ? "Recommandations" : p.job.demo ? "Interventions" : "Stocks",
    },
    {
      value: number.format(business.missed),
      label: "Appels SAV manqués",
      proof: "Paris et Lyon · Aircall · " + number.format(business.calls) + " appels de déc. 2025 à nov. 2026",
      tab: p.job.demo ? "Performance" : "Appels",
    },
    {
      value: euros.format(business.unreminded),
      label: "IDF · Impayés échus TTC sans relance enregistrée",
      proof: "Sage · " + number.format(business.invoiceCount) + " factures au 30 nov. 2026. À Lyon, " +
        number.format(lyonMissing) + " factures exclues du calcul faute de compteur de relances renseigné.",
      tab: p.job.demo ? "Trésorerie" : "Relances",
    },
  ];
  const agency = p.rows.filter((j) => j.city === p.city);
  const day = p.job?.city === p.city ? p.job.day : agency.map(j => j.day).sort()[0];
  const active = agency
    .filter((j) => j.day === day && j.stage !== "Terminée")
    .sort((a, b) => a.slot.localeCompare(b.slot));
  const focus = [...active].sort(
    (a, b) =>
      a.priority.localeCompare(b.priority) ||
      Number(b.stage === "Pièce attendue") - Number(a.stage === "Pièce attendue"),
  )[0];
  const next = agency
    .filter((j) => j.id !== focus?.id && j.day >= day && j.stage === "Prévue")
    .sort((a, b) => a.day.localeCompare(b.day) || a.slot.localeCompare(b.slot))
    .slice(0, 3);
  const date = day
    ? new Date(day + "T12:00:00Z").toLocaleDateString("fr-FR", {
        dateStyle: "full",
        timeZone: "UTC",
      })
    : "";

  function open(j: Job) {
    p.select(j);
    p.go("Interventions");
  }

  return (
    <div className={s.home} data-dark={p.dark}>
      <div className={s.content}>
        <header className={s.top}>
          <div className={s.cities} role="group" aria-label="Agence">
            {["Paris", "Lyon"].map((city) => (
              <button
                key={city}
                aria-pressed={p.city === city}
                onClick={() => p.setCity(city)}
              >
                {city}
              </button>
            ))}
          </div>
          <time dateTime={day}>{date}</time>
        </header>

        <section className={s.hero}>
          {focus ? (
            <>
              <p className={s.eyebrow}>Priorité du jour · {focus.priority} · {focus.slot.slice(0, 5)}</p>
              <h1><button onClick={() => open(focus)}>{decision(focus)}</button></h1>
              <p className={s.client}>
                <strong>{focus.name}</strong> · {location(focus)}
              </p>
              <p>
                {[
                  focus.kind,
                  focus.stage === "Pièce attendue" ? focus.part || focus.unit : focus.unit,
                  focus.person,
                ].filter(Boolean).join(" · ")}
              </p>
            </>
          ) : (
            <>
              <h1>Aucune mission à traiter</h1>
              <p className={s.client}>{agency.length
                ? "Toutes les missions de cette journée sont terminées."
                : "Le planning chargé ne contient aucune mission pour " + p.city + "."}</p>
            </>
          )}
          <div className={s.actions}>
            {focus && (
              <button className={s.primary} onClick={() => open(focus)}>
                Voir l’intervention <ArrowRight size={18} />
              </button>
            )}
            <button className={s.link} onClick={() => {if(focus) p.select(focus);p.go("Carte")}}>
              <Map size={17} /> Carte
            </button>
          </div>
        </section>

        <section className={s.metrics}>
          <h2>Indicateurs clés</h2>
          <div>
            {metrics.map(({ value, label, proof, tab }) => (
              <button key={tab} onClick={() => {
                if (tab === "Interventions" && waitingJob) p.select(waitingJob);
                p.go(tab);
              }} title={"Ouvrir " + tab}>
                <strong>{value}</strong>
                <span>{label} <ChevronRight size={14} /></span>
                <small>{proof}</small>
              </button>
            ))}
          </div>
        </section>

        <section className={s.jobs}>
          <div className={s.heading}>
            <h2>Prochaines missions</h2>
            <button className={s.link} onClick={() => p.go("Interventions")}>
              Voir tout <ChevronRight size={16} />
            </button>
          </div>
          {next.map((j) => (
            <button key={j.id} className={s.row} onClick={() => open(j)}>
              <span>
                {j.day !== day && (
                  <small>{j.day.slice(5).split("-").reverse().join("/")}</small>
                )}
                {j.slot.slice(0, 5)}
              </span>
              <span>
                <strong>{j.name}</strong>
                {j.kind} · {location(j)}
              </span>
              <span className={s.person}>{j.person}</span>
              <ChevronRight size={17} />
            </button>
          ))}
          {!next.length && <p>Aucune autre mission prévue à partir de la date sélectionnée.</p>}
        </section>
      </div>
    </div>
  );
}
