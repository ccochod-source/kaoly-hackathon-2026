import { isDeepStrictEqual } from "node:util";
import { qualify } from "../modules/jobs";

type Mission = Record<string, any>;

function available(rows: Mission[], tech: Mission, day: string, slot: string) {
  if (!day || !slot || !tech.days.includes(Number(day.slice(-2)))) return false;
  const [start, end] = slot.split("-");
  return !rows.some((x) => {
    if (x.tech !== tech.tech || x.day !== day || x.stage === "Terminée")
      return false;
    const [from, to] = x.slot.split("-");
    return start < to && from < end;
  });
}

// Reuse windows from this agency's planning. A proposal reserves no technician.
export function proposal(rows: Mission[], city: string) {
  const local = rows.filter((x) => x.city === city && x.tech);
  const staff = [...new Map(local.map((x) => [x.tech, x])).values()];
  const windows = new Set(local.map((x) => x.day + " " + x.slot));
  for (const window of [...windows].sort()) {
    const [day, slot] = window.split(" ");
    if (staff.some((t) => available(rows, t, day, slot))) return { day, slot };
  }
  return { day: "", slot: "" };
}

export function mutate(
  rows: Record<string, any>[],
  input: Record<string, any>,
) {
  const invalid = (msg: string) => new Response(msg, { status: 422 });
  if (!input || typeof input !== "object" || Array.isArray(input))
    return invalid("Demande invalide.");
  const { id, previous, stage, tech, note, quote, accepted, create } = input;
  const j = rows.find((x) => x.id === id);
  const fail = (msg: string) => new Response(msg, { status: 409 });
  if (
    [create, quote, accepted, tech, stage].filter((x) => x !== undefined)
      .length !== 1
  )
    return invalid("Choisissez une seule action.");
  if (create !== undefined) {
    if (!create || typeof create !== "object" || Array.isArray(create))
      return invalid("Complétez les informations de la demande.");
    const { name, address, unit, note, city } = create;
    if (
      !["Paris", "Lyon"].includes(city) ||
      [name, address, unit, note].some(
        (x) =>
          typeof x !== "string" ||
          !x.trim() ||
          x.includes("\0") ||
          x.length > 1500,
      )
    )
      return invalid("Complétez les informations de la demande.");
    rows.unshift({
      id: crypto.randomUUID(),
      history: [{ at: new Date().toISOString(), action: "Demande reçue" }],
      ...proposal(rows, city),
      proposed: true,
      city,
      name: name.trim(),
      address: address.trim(),
      unit: unit.trim(),
      note: note.trim(),
      tech: "",
      person: "À affecter",
      days: [],
      kind: "Dépannage",
      priority: qualify(note).priority,
      stage: "À affecter",
      part: "",
      model: "",
      place: "",
    });
    return Response.json(rows);
  }
  let before;
  try {
    before = JSON.parse(previous);
  } catch {
    return invalid("Version manquante.");
  }
  if (!j || !isDeepStrictEqual(JSON.parse(JSON.stringify(j)), before))
    return fail("Mission modifiée. Vérifiez le planning.");
  const next: Record<string, string[]> = {
    Prévue: ["En route", "Pièce attendue"],
    "En route": ["Sur place"],
    "En cours": ["Sur place", "Terminée", "Pièce attendue"],
    "Sur place": ["Terminée", "Pièce attendue"],
    "Pièce attendue": ["Prévue"],
  };
  if (quote !== undefined) {
    if (j.accepted) return fail("Devis déjà accepté.");
    if (!Number.isFinite(quote) || quote < 0.01 || quote > 1000000)
      return invalid("Montant du devis invalide.");
    j.quote = Math.round(quote * 100) / 100;
  } else if (accepted !== undefined) {
    if (accepted !== true) return invalid("Confirmez votre accord.");
    if (j.accepted) return fail("Devis déjà accepté.");
    if (!j.quote) return fail("Devis absent.");
    j.accepted = true;
  } else if (tech !== undefined) {
    if (typeof tech !== "string" || !tech.trim())
      return invalid("Choisissez un technicien.");
    const t = rows.find((x) => x.tech === tech && x.city === j.city);
    if (
      !t ||
      !["À affecter", "Prévue", "Pièce attendue"].includes(j.stage) ||
      !available(rows, t, j.day, j.slot)
    )
      return fail("Technicien indisponible.");
    if (j.stage === "À affecter") j.stage = "Prévue";
    delete j.proposed;
    delete j.ready;
    Object.assign(j, { tech, person: t.person, days: t.days });
  } else {
    if (
      typeof stage !== "string" ||
      typeof note !== "string" ||
      note.includes("\0") ||
      note.length > 1500 ||
      (["Terminée", "Pièce attendue"].includes(stage) && !note.trim())
    )
      return invalid("Vérifiez le compte rendu et le statut.");
    if (!next[j.stage]?.includes(stage))
      return fail("Changement de statut impossible.");
    if (
      stage === "En route" &&
      rows.some(
        (x) =>
          x.tech === j.tech &&
          x.day === j.day &&
          ["En route", "Sur place"].includes(x.stage),
      )
    )
      return fail("Terminez la mission en cours avant de partir.");
    Object.assign(j, { stage, note });
  }
  j.history = [
    ...(j.history || []),
    {
      at: new Date().toISOString(),
      action:
        quote !== undefined
          ? "Devis préparé · " + j.quote + " € HT"
          : accepted
            ? "Devis accepté"
            : tech
              ? "Affectation · " + j.person
              : j.stage,
    },
  ].slice(-60);
  return Response.json(rows);
}
