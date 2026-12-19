"use client";

import { useEffect, useRef, useState } from "react";
import {
  House, Map, Phone, CalendarDays, Wrench, Users, Box, User, FileText,
  Layers, CreditCard, ChartNoAxesColumn, Target, Mail, Percent, Wallet,
  TrendingUp, Gauge, Lightbulb, Settings, Search, Bell, X,
} from "lucide-react";
import { roles, tabs, type Props } from "./shared";
import s from "./Shell.module.css";

const icons = [House, Map, Phone, CalendarDays, Wrench, Users, Box, User,
  FileText, Layers, CreditCard, ChartNoAxesColumn, Target, Mail, Percent,
  Wallet, TrendingUp, Gauge, Lightbulb, Settings];

function normalize(value: string) {
  return value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/_/g, " ");
}

export default function Shell(p: Props & { children: React.ReactNode }) {
  const [panel, setPanel] = useState<"search" | "alerts" | null>(null);
  const [query, setQuery] = useState("");
  const tools = useRef<HTMLDivElement>(null);
  const main = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (main.current) main.current.scrollTop = 0;
    setPanel(null);
  }, [p.tab, p.role]);

  useEffect(() => {
    if (!panel) return;
    function outside(e: PointerEvent) {
      if (!tools.current?.contains(e.target as Node)) setPanel(null);
    }
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") setPanel(null);
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [panel]);

  const alerts = p.rows.filter(j => {
    const stage = normalize(j.stage);
    return !/termin|realis|annul|clotur|factur/.test(stage) &&
      (/attente|attendue|a affecter|bloqu/.test(stage) || /^(p1|haute|urgente?)$/i.test(j.priority));
  });
  const terms = normalize(query.trim()).split(/\s+/);
  const results = panel === "search" ? p.rows.filter(j => {
    const line = normalize([j.id,j.name,j.city,j.address,j.person,j.tech,j.kind,j.unit,j.model,j.part,j.day].join(" "));
    return terms.every(term => line.includes(term));
  }) : alerts;

  function link(tab: string, index: number) {
    const Icon = icons[index];
    return <button key={tab} title={tab} aria-label={tab}
      aria-current={p.tab === tab ? "page" : undefined} onClick={() => p.go(tab)}>
      <Icon aria-hidden /><span>{tab}</span>
    </button>;
  }

  return <div className={s.shell} data-dark={p.dark}>
    <header className={s.bar}>
      <div className={s.brand}>
        <i aria-hidden /><b>BRÉVAN <span>OS</span></b>
        <small>Service du froid commercial</small>
      </div>
      <nav className={s.roles} aria-label="Rôle">
        {roles.map(role => <button key={role} aria-pressed={p.role === role}
          onClick={() => p.setRole(role)}>{role}</button>)}
      </nav>
      <div className={s.tools} ref={tools}>
        <button aria-label="Rechercher une intervention" aria-expanded={panel === "search"}
          onClick={() => { setQuery(""); setPanel(panel === "search" ? null : "search"); }}>
          <Search />
        </button>
        <button aria-label={`Notifications (${alerts.length})`} aria-expanded={panel === "alerts"}
          onClick={() => setPanel(panel === "alerts" ? null : "alerts")}>
          <Bell />{alerts.length > 0 && <i />}
        </button>
        <span className={s.avatar} aria-hidden>M</span>
        {panel && <section className={s.pop}>
          <div>
            <strong>{panel === "search" ? "Interventions" : "Prioritaires ou en attente"} · {results.length}</strong>
            <button aria-label="Fermer" onClick={() => setPanel(null)}><X size={18}/></button>
          </div>
          {panel === "search" && <input autoFocus type="search" value={query}
            aria-label="Rechercher" placeholder="Client, adresse, technicien, référence…"
            onChange={e => setQuery(e.target.value)} />}
          {!results.length && <p>{panel === "search" ? "Aucun résultat" : "Aucune alerte"}</p>}
          <div className={s.list}>
            {results.map(j => <button key={j.id} onClick={() => {
              setPanel(null);
              p.setCity(j.city);
              p.go("Interventions");
              p.select(j);
            }}>
              <b>{j.name}</b>
              <small>{j.city} · {j.day} · {j.slot}</small>
              <small>{j.priority} · {j.stage.replace(/_/g, " ")} · {j.kind}</small>
            </button>)}
          </div>
        </section>}
      </div>
    </header>
    <nav className={s.side} aria-label="Navigation principale">
      {tabs.slice(0,7).map(link)}
      <hr />
      {tabs.slice(7,11).map((t,i) => link(t,i+7))}
      <hr />
      {link(tabs[11],11)}
      <details className={s.more} open={tabs.slice(12).includes(p.tab)}>
        <summary>Plus</summary>
        {tabs.slice(12).map((t,i) => link(t,i+12))}
      </details>
    </nav>
    <div className={s.content} ref={main}>{p.children}</div>
  </div>;
}
