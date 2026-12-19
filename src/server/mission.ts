import { isDeepStrictEqual } from "node:util";
export function mutate(
  rows: Record<string, any>[],
  input: Record<string, any>,
) {
  const { id, previous, stage, tech, note, quote, accepted, create } = input;
  const j = rows.find((x) => x.id === id);
  const fail = (msg: string) => new Response(msg, { status: 409 });
  if (create) {
    const { name, address, unit, note, city } = create;
    if (
      !["Paris", "Lyon"].includes(city) ||
      [name, address, unit, note].some(
        (x) => typeof x !== "string" || !x.trim() || x.length > 1500,
      )
    )
      return fail("Complétez les informations de la demande.");
    rows.unshift({
      id: crypto.randomUUID(),
      history: [{ at: new Date().toISOString(), action: "Demande reçue" }],
      day: "2026-12-01",
      slot: "08:00-10:00",
      city,
      name,
      address,
      unit,
      note,
      tech: "",
      person: "À affecter",
      days: [],
      kind: "Dépannage",
      priority: /marchandise|service bloqué|stock en danger/i.test(note)
        ? "P1"
        : "P2",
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
    return fail("Version manquante.");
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
    if (
      j.accepted ||
      !Number.isFinite(quote) ||
      quote < 0.01 ||
      quote > 1000000
    )
      return fail("Devis non modifiable.");
    j.quote = Math.round(quote * 100) / 100;
  } else if (accepted === true) {
    if (!j.quote) return fail("Devis absent.");
    j.accepted = true;
  } else if (tech) {
    const t = rows.find((x) => x.tech === tech && x.city === j.city);
    if (
      !t ||
      !["À affecter", "Prévue", "Pièce attendue"].includes(j.stage) ||
      !t.days.includes(Number(j.day.slice(-1))) ||
      rows.some(
        (x) =>
          x.tech === tech &&
          x.day === j.day &&
          x.slot === j.slot &&
          x.stage !== "Terminée",
      )
    )
      return fail("Technicien indisponible.");
    if (j.stage === "À affecter") j.stage = "Prévue";
    delete j.ready;
    Object.assign(j, { tech, person: t.person, days: t.days });
  } else {
    if (
      typeof stage !== "string" ||
      !next[j.stage]?.includes(stage) ||
      typeof note !== "string" ||
      note.length > 1500 ||
      (["Terminée", "Pièce attendue"].includes(stage) && !note.trim())
    )
      return fail("Vérifiez le compte rendu et le statut.");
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
