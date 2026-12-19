"use client";

import { useEffect, useRef, useState } from "react";
import {
  House, Map, Phone, CalendarDays, Wrench, Users, Box, User, FileText,
  Layers, CreditCard, ChartNoAxesColumn, Target, Mail, Percent, Wallet,
  TrendingUp, Gauge, Lightbulb, Settings, Search, Bell, X, PanelLeft, Menu,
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
  const [expanded, setExpanded] = useState(false);
  const [mobile, setMobile] = useState(false);
  const navigation = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const [query, setQuery] = useState("");
  const tools = useRef<HTMLDivElement>(null);
  const main = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const screen = window.matchMedia("(max-width: 760px)");
    function resize() {
      setMobile(screen.matches);
      setExpanded(false);
    }
    resize();
    screen.addEventListener("change", resize);
    return () => screen.removeEventListener("change", resize);
  }, []);

  useEffect(() => {
    if (main.current) main.current.scrollTop = 0;
    setPanel(null);
    if (mobile) setExpanded(false);
  }, [p.tab, p.role, mobile]);

  useEffect(() => {
    const active = navigation.current?.querySelector<HTMLButtonElement>('[aria-current="page"]');
    if (mobile && expanded) active?.focus({ preventScroll: true });
    active?.scrollIntoView({ block: "nearest" });
  }, [p.tab, expanded, mobile]);

  useEffect(() => {
    if (!panel && !expanded) return;
    function outside(e: PointerEvent) {
      if (!tools.current?.contains(e.target as Node)) setPanel(null);
    }
    function escape(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      if (panel) {
        tools.current?.querySelector<HTMLButtonElement>('[aria-expanded="true"]')?.focus();
        setPanel(null);
      }
      else {
        setExpanded(false);
        toggle.current?.focus();
      }
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [panel, expanded]);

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
      aria-current={p.tab === tab ? "page" : undefined} onClick={() => {
        if (mobile) {
          setExpanded(false);
          toggle.current?.focus();
        }
        p.go(tab);
      }}>
      <Icon aria-hidden /><span>{tab}</span>
    </button>;
  }

  return <div className={s.shell} data-dark={p.dark} data-expanded={expanded}>
    <header className={s.bar}>
      <div className={s.brand}>
        <button ref={toggle} aria-controls="navigation" aria-expanded={expanded}
          title={expanded ? "Réduire le menu" : "Ouvrir le menu"}
          aria-label={expanded ? "Réduire le menu" : "Ouvrir le menu"}
          onClick={() => { setPanel(null); setExpanded(!expanded); }}>
          {mobile ? (expanded ? <X aria-hidden /> : <Menu aria-hidden />) : <PanelLeft aria-hidden />}
        </button>
        <b>Brévan <span>OS</span></b>
        <strong className={s.current}>{p.tab}</strong>
      </div>
      <nav className={s.roles} aria-label="Rôle">
        {roles.map(role => <button key={role} aria-pressed={p.role === role}
          onClick={() => { if (mobile) setExpanded(false); p.setRole(role); }}>{role}</button>)}
      </nav>
      <div className={s.tools} ref={tools}>
        <button title="Rechercher une intervention" aria-label="Rechercher une intervention" aria-expanded={panel === "search"}
          onClick={() => { if (mobile) setExpanded(false); setQuery(""); setPanel(panel === "search" ? null : "search"); }}>
          <Search />
        </button>
        <button title="Notifications" aria-label={`Notifications (${alerts.length})`} aria-expanded={panel === "alerts"}
          onClick={() => { if (mobile) setExpanded(false); setPanel(panel === "alerts" ? null : "alerts"); }}>
          <Bell />{alerts.length > 0 && <i />}
        </button>
        {panel && <section className={`${s.pop} os-menu`}>
          <div>
            <strong>{panel === "search" ? "Interventions" : "Prioritaires ou en attente"} · {results.length}</strong>
            <button title="Fermer" aria-label="Fermer" onClick={() => setPanel(null)}><X size={18}/></button>
          </div>
          {panel === "search" && <input autoFocus type="search" value={query}
            aria-label="Rechercher" placeholder="Client, adresse, technicien, référence…"
            onChange={e => setQuery(e.target.value)} />}
          {!results.length && <p>{panel === "search" ? "Aucune intervention ne correspond à ces termes. Essayez un nom ou une référence." : "Aucune intervention prioritaire ou en attente dans le planning chargé."}</p>}
          <div className={s.list}>
            {results.map(j => <button key={j.id} onClick={() => {
              setPanel(null);
              p.setCity(j.city);
              p.go("Interventions");
              p.select(j);
            }}>
              <b>{j.name}</b>
              <small>{j.city} · {j.day} · {normalize(j.stage).trim() === "a affecter" && "Créneau proposé · "}{j.slot}</small>
              <small>{j.priority} · {j.stage.replace(/_/g, " ")} · {j.kind}</small>
            </button>)}
          </div>
        </section>}
      </div>
    </header>
    {expanded && <div className={s.backdrop} aria-hidden onClick={() => setExpanded(false)} />}
    <nav ref={navigation} id="navigation" className={s.side} aria-label="Navigation principale">
      <section aria-label="Activité">
        <h2>Activité</h2>
        {tabs.slice(0,7).map(link)}
      </section>
      <section aria-label="Gestion">
        <h2>Gestion</h2>
        {tabs.slice(7,11).map((t,i) => link(t,i+7))}
      </section>
      <section aria-label="Pilotage">
        <h2>Pilotage</h2>
        {tabs.slice(11).map((t,i) => link(t,i+11))}
      </section>
    </nav>
    <div inert={mobile && expanded} className={s.content} data-map={p.tab === "Carte"} ref={main}>{p.children}</div>
  </div>;
}

