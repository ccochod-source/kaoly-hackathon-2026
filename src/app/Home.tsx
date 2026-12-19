"use client";

import {
  ArrowRight,
  ChevronRight,
  Ellipsis,
  MapPin,
  Package,
  PhoneMissed,
  ReceiptEuro,
  Wrench,
} from "lucide-react";
import business from "../business.json";
import Geo from "./Geo";
import type { Job, Props } from "./shared";
import s from "./Home.module.css";

const metrics = [
  [business.waiting, "missions en attente de pièce", Package, "Stocks"],
  [business.missed, "appels manqués", PhoneMissed, "Appels"],
  [business.unreminded, "sans relance", ReceiptEuro, "Relances"],
] as const;

function location(j: Job) {
  return j.address.match(/\b\d{5}\s+(.+)$/)?.[1] || j.address || j.city;
}

export default function Home(p: Props) {
  const agency = p.rows.filter((j) => j.city === p.city);
  const day = p.job?.city === p.city ? p.job.day : agency[0]?.day;
  const rows = agency
    .filter((j) => j.day === day)
    .sort((a, b) => a.slot.localeCompare(b.slot));
  const pending = rows
    .filter((j) => j.stage !== "Terminée")
    .sort((a, b) => a.priority.localeCompare(b.priority))
    .slice(0, 3);
  const selected =
    rows.find((j) => j.id === p.job?.id) ?? pending[0] ?? rows[0];
  const date = day
    ? new Date(day + "T12:00:00Z").toLocaleDateString("fr-FR", {
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      })
    : "";
  function open(j: Job) {
    p.select(j);
    p.go("Interventions");
  }

  return (
    <div className={s.home} data-dark={p.dark}>
      <section className={s.main}>
        <div className={s.heading}>
          <h1>Bonjour Marion.</h1>
          <p>
            Voici la situation de votre activité au {date || "dernier relevé"}.
          </p>
        </div>
        <div className={s.metrics}>
          {metrics.map(([value, label, Icon, tab]) => (
            <button key={label} onClick={() => p.go(tab)}>
              <span>
                <strong>
                  {value.toLocaleString("fr-FR", { maximumFractionDigits: 0 })}
                  {tab === "Relances" && " €"}
                </strong>
                {label}
              </span>
              <Icon size={25} strokeWidth={1.4} />
            </button>
          ))}
        </div>
        <div className={s.map}>
          <Geo {...p} />
          <div className="mapoptions">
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
        </div>
      </section>
      <aside className={s.panel}>
        <h2>
          À traiter <span>{pending.length}</span>
        </h2>
        {pending.map((j) => (
          <button
            key={j.id}
            className={s.item}
            aria-pressed={selected?.id === j.id}
            onClick={() => p.select(j)}
          >
            <span className={s.line}>
              <span className={s.badge} data-level={j.priority}>
                Priorité{" "}
                {j.priority === "P1"
                  ? "haute"
                  : j.priority === "P2"
                    ? "moyenne"
                    : "basse"}
              </span>
              {date.replace(/ \d{4}$/, "")}
            </span>
            <strong>{j.name}</strong>
            <span>
              {j.kind} – {j.unit}
            </span>
            <span>
              <MapPin size={15} /> {location(j)}
            </span>
            <ChevronRight className={s.arrow} size={19} />
          </button>
        ))}
        {!pending.length && <p>Aucune mission à traiter.</p>}
        {selected && (
          <div className={s.detail}>
            <h3>{selected.name}</h3>
            <div>
              {selected.part ? <Package /> : <Wrench />}
              <span>
                <b>
                  {selected.part
                    ? selected.stage === "Pièce attendue"
                      ? selected.stage
                      : "Pièce référencée"
                    : selected.kind}
                </b>
                {selected.part ||
                  [selected.unit, selected.model].filter(Boolean).join(" – ")}
              </span>
            </div>
            <button onClick={() => open(selected)}>
              Ouvrir la mission <ArrowRight size={20} />
            </button>
          </div>
        )}
      </aside>
      <section className={s.jobs}>
        <h2>
          Interventions du jour <span>{rows.length}</span>
        </h2>
        <div className={s.scroll}>
          <table>
            <thead>
              <tr>
                {[
                  "Heure",
                  "Client",
                  "Lieu",
                  "Technicien",
                  "Nature",
                  "Statut",
                  "",
                ].map((label) => (
                  <th key={label}>{label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((j) => (
                <tr
                  key={j.id}
                  data-selected={selected?.id === j.id}
                  onClick={() => open(j)}
                >
                  <td>{j.slot.slice(0, 5)}</td>
                  <td>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        open(j);
                      }}
                    >
                      {j.name}
                    </button>
                  </td>
                  <td title={j.address}>
                    <MapPin size={15} /> {location(j)}
                  </td>
                  <td>
                    <span className={s.initials}>
                      {j.person
                        .split(/\s+/)
                        .map((word) => word[0])
                        .slice(0, 2)
                        .join("")}
                    </span>
                    {j.person}
                  </td>
                  <td title={j.kind + " – " + j.unit}>
                    {j.kind} – {j.unit}
                  </td>
                  <td>
                    <span className={s.status} data-stage={j.stage}>
                      {j.stage}
                    </span>
                  </td>
                  <td>
                    <Ellipsis size={20} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
