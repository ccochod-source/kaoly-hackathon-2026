import { ChevronDown, ClipboardList, TriangleAlert } from "lucide-react";
import type { Props } from "./shared";
import s from "./Readiness.module.css";

type Stock = { name: string; ref: string; stores: number[] | null };
type KitItem = Stock & { qty: number; gap: number };
type Report = {
  tech: string;
  kit: KitItem[] | null;
  part: (Stock & { vans: Record<string, number> }) | null;
  note: string;
  unit: string;
  client: string;
  confidence: string;
  scope: string;
  proof?: string;
  missing: string;
  later?: string;
  linked: boolean;
  installed: boolean;
  faults: string[];
  repeat?: { code: string; visits: string[] };
  maintenance?: string;
  planned: string[];
  contract: string;
  fluid?: string;
};

function stores(item: Stock) {
  return item.stores
    ? `Gennevilliers · ${item.stores[0]}  /  Vénissieux · ${item.stores[1]}`
    : "Stocks magasins inconnus";
}

function report(job: Props["job"]): Report | undefined {
  return (job as typeof job & { ready?: Report }).ready;
}

export default function Readiness(p: Props) {
  const j = p.job;
  const r = report(j);
  const part = r?.part;
  const qty = part?.vans[j.tech];
  const kit = r?.tech === j.tech ? r.kit :
    p.rows.map(report).find(row => row?.tech === j.tech)?.kit;
  const others = Object.entries(part?.vans ?? {})
    .filter(([id, n]) => id !== j.tech && n > 0)
    .map(([id, n]) => `${id} × ${n}`);
  const title = r?.later ? "Passage plus récent à vérifier"
    : part && !qty ? "Confirmer la pièce avant départ"
    : r ? "Préparer l’intervention" : "À confirmer avec le client";
  const Icon = r?.later || (part && !qty) ? TriangleAlert : ClipboardList;
  return (
    <details key={j.id + j.tech} className={s.panel}>
      <summary><Icon size={17} />{title}<ChevronDown size={16} /></summary>
      {!r ? (
        <div className={s.block}>
          <strong>{j.unit || "Matériel à identifier"} {j.model}</strong>
          <div>Cette mission n’a pas de fiche dans l’export. Demander la photo de la plaque, le symptôme et la date du dernier passage.</div>
          <div>{j.part ? `Confirmer la disponibilité de la pièce · ${j.part}` : "Valider les pièces nécessaires avec le technicien."}</div>
          <small>{j.address || "Adresse à confirmer"} · Vérifier l’accès sur place.</small>
        </div>
      ) : (
        <>
          {r.later && <div className={s.block}>
            <strong>Confirmer le maintien du rendez-vous</strong>
            <div>{r.linked ? "Retour lié au bon initial" : `Autre passage · ${r.scope}`} · {r.later}</div>
            {r.installed && <div>La référence attendue figure dans les pièces utilisées sur ce bon.</div>}
          </div>}
          <div className={s.block}>
            <strong>{part?.name || "Aucune référence prévue"}</strong>
            {part && <>
              <div>{part.ref} · Camion {j.tech} · {qty ?? "référence non inventoriée"}</div>
              <div>{stores(part)}</div>
              {others.length > 0 && <div>Transfert à confirmer · {others.join(", ")}</div>}
              <small>Inventaire de novembre 2026 · réservation à confirmer</small>
            </>}
            {r.note && <small>Planning · {r.note}</small>}
          </div>
          <div className={s.block}>
            <strong>{r.confidence}</strong>
            <small>{r.client} · Parc {r.unit}</small>
            {r.missing && <div>Bon initial introuvable · {r.missing}</div>}
            {r.proof && <div>{r.proof}</div>}
            {r.repeat && <div>Récidive possible · {r.repeat.code} sur {r.repeat.visits.length} dépannages</div>}
            {r.faults.length > 0 && <details>
              <summary>Dépannages · {r.scope} ({r.faults.length})<ChevronDown size={15} /></summary>
              {(r.repeat?.visits ?? []).map(v => <small key={v}>{r.repeat?.code} · {v}</small>)}
              {r.faults.filter(v => !r.repeat?.visits.includes(v)).map(v => <small key={v}>{v}</small>)}
            </details>}
          </div>
          <div className={s.block}>
            <strong>Maintenance du client</strong>
            <div>{r.maintenance || "Aucune visite préventive terminée dans l’historique."}</div>
            {r.planned.map(v => <div key={v}>Autre maintenance prévue · {v}</div>)}
            <div>{r.contract}</div>
            {r.fluid && <small>Étanchéité · mémo interne 2026 · {r.fluid}</small>}
          </div>
          <details className={s.block}>
            <summary>Réassort du camion {j.tech} {kit && `(${kit.length})`}<ChevronDown size={15} /></summary>
            <small>{!kit ? "Inventaire indisponible pour ce technicien." : !kit.length ?
              "Aucun écart sous la cible du kit." : "Écarts au kit 2019 · inventaire de novembre 2026, hors réservations."}</small>
            {kit?.map(item => <div className={s.item} key={item.ref}>
              <strong>+{item.gap} · {item.name}</strong>
              <small>{item.ref} · À bord {item.qty} · {stores(item)}</small>
            </div>)}
          </details>
        </>
      )}
    </details>
  );
}
