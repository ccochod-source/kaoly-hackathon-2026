"use client";

import { useId, useMemo, useState } from "react";
import { ChevronDown, Mail as Envelope } from "lucide-react";
import type { Job, Props } from "./shared";
import s from "./Mail.module.css";

function normalize(value: string) {
  return value.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "")
    .replace(/œ/g, "oe").replace(/[^a-z0-9]+/g, " ").trim();
}

function findMatches(rows: Job[], message: string) {
  const text = ` ${normalize(message)} `;
  const contains = (value: string) => {
    const key = normalize(value);
    return key.length >= 3 && text.includes(` ${key} `);
  };
  const seen = new Set<string>();
  return rows.flatMap(row => {
    const { city, name, address, unit, model, place } = row;
    const key = JSON.stringify([city, name, address, unit, model, place]);
    if (seen.has(key)) return [];
    seen.add(key);
    const client = contains(name);
    const site = contains(address);
    const street = address.split(/\b\d{5}\b/)[0].trim();
    const partial = !site && street.length >= 8 && contains(street);
    const reference = contains(model) || (normalize(model).includes(" ") &&
      contains(normalize(model).replaceAll(" ", "")));
    const equipment = contains(unit);
    if (!client && !site && !partial && !reference) return [];
    const proof = [
      client && name, site ? address : partial && street,
      reference && model, equipment && unit,
    ].filter(Boolean).join(" · ");
    const score = Number(client) * 6 + Number(site) * 6 + Number(partial) * 3 +
      Number(reference) * 4 + Number(equipment);
    return [{ row, key, proof, score, identified: client || site, reference, equipment }];
  }).sort((a, b) => b.score - a.score);
}

export default function Mail(p: Props) {
  const id = useId();
  const [message, setMessage] = useState("");
  const [source, setSource] = useState("");
  const [choice, setChoice] = useState("");
  const [note, setNote] = useState("");
  const [confirmed, setConfirmed] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const matches = useMemo(() => source ? findMatches(p.rows, source) : [], [source, p.rows]);
  const tied = matches.length > 1 && matches[0].score === matches[1].score;
  const match = choice ? matches.find(m => m.key === choice) : tied ? undefined : matches[0];
  const row = match?.row;
  const confidence = match?.identified && match === matches[0] && !tied
    ? match.reference ? "élevée" : match.equipment ? "moyenne" : "faible"
    : "faible";
  const complete = !!row?.name.trim() && !!row.address.trim() && !!row.unit.trim();
  const validNote = !!note.trim() && note.length <= 1500;
  const ready = complete && row?.city === p.city && validNote;

  async function create() {
    if (busy || !ready || !row || confirmed !== match?.key) return;
    setBusy(true);
    setStatus("");
    try {
      const { name, address, unit } = row;
      if (await p.create({ name, address, unit, note: note.trim() })) {
        setMessage("");
        setSource("");
        setChoice("");
        setNote("");
        setStatus("Demande créée.");
      } else {
        setStatus("Création refusée. Vérifiez la demande.");
      }
    } catch {
      setStatus("Création non confirmée. Vérifiez les interventions avant de réessayer.");
    } finally {
      setConfirmed("");
      setBusy(false);
    }
  }

  return (
    <details className={s.panel}>
      <summary><Envelope aria-hidden="true" size={17} /> Depuis un courriel <ChevronDown aria-hidden="true" size={16} /></summary>
      <fieldset aria-label="Demande par courriel" aria-busy={busy} disabled={busy} className={s.body}>
        <label>Courriel de panne (obligatoire)
          <textarea required aria-describedby={id + "-help"} rows={4} value={message} placeholder="Collez l’objet et le message…"
            onChange={e => {
              setMessage(e.target.value);
              setSource("");
              setConfirmed("");
              setChoice("");
              setStatus("");
            }} />
        </label>
        <small id={id + "-help"}>Recherche locale dans les interventions. Aucun courriel envoyé.</small>
        {!source && <button type="button" disabled={!message.trim()} onClick={() => {
          setSource(message.trim());
          setNote(message.trim());
        }}>Préparer la demande</button>}
        {source && !matches.length && <span role="status">
          Aucun nom, adresse ou modèle reconnu dans les interventions disponibles.
          Ajoutez le nom complet ou la référence, ou utilisez la saisie d’appel.
        </span>}
        {matches.length > 1 && <label>{tied ? "Choisissez un dossier (obligatoire)" : "Dossiers possibles"}
          <select required value={match?.key ?? ""} onChange={e => {
            setChoice(e.target.value);
            setConfirmed("");
            setStatus("");
          }}>
            {!match && <option value="" disabled>Choisir un dossier</option>}
            {matches.map(({ key, row: j }) => <option key={key} value={key}>
              {[j.city, j.name, j.address, j.unit, j.model, j.place].filter(Boolean).join(" · ")}
            </option>)}
          </select>
        </label>}
        {match && row && <>
          <div className={s.result} role="status">
            <strong>{row.name || "Client manquant"} · {row.city}</strong>
            <span>{row.address || "Adresse manquante"}</span>
            <span>{[row.unit || "Équipement manquant", row.model, row.place].filter(Boolean).join(" · ")}</span>
            <small>Confiance {confidence} · Relevé dans le courriel — {match.proof}</small>
            {!complete && <span>Fiche incomplète. Choisissez un autre dossier ou utilisez la saisie d’appel.</span>}
            {!match.identified && <span>Client à vérifier sur la fiche.</span>}
            {!match.reference && <span>Modèle non identifié dans le courriel. Vérifiez la machine.</span>}
          </div>
          <label>Note à enregistrer (obligatoire)
            <textarea required aria-invalid={!validNote} aria-describedby={id + "-note"} rows={3} value={note} onChange={e => {
              setNote(e.target.value);
              setConfirmed("");
              setStatus("");
            }} />
          </label>
          <small id={id + "-note"} role="status">
            {!note.trim() ? "Indiquez le motif de la demande." : note.length > 1500 ?
              "Raccourcissez la note à 1 500 caractères." : "Retirez les signatures et les échanges inutiles."}
          </small>
          <small>{note.length} / 1 500 caractères</small>
          {row.city !== p.city ?
            <button type="button" onClick={() => {
              setConfirmed("");
              p.setCity(row.city);
            }}>Passer à l’agence de {row.city}</button> :
            <>
              <label className={s.check}>
                <input required type="checkbox" disabled={!ready} checked={confirmed === match.key}
                  onChange={e => setConfirmed(e.target.checked ? match.key : "")} />
                Je confirme le client, la machine et la note.
              </label>
              <button type="button" disabled={!ready || confirmed !== match.key || busy}
                onClick={create}>{busy ? "Création…" : "Créer la demande"}</button>
            </>}
        </>}
        <span role="status">{status}</span>
      </fieldset>
    </details>
  );
}
