import fs from "node:fs";
import { NextRequest } from "next/server";

const file = ".terrain-state.json";
function read() {
  return JSON.parse(
    fs.readFileSync(fs.existsSync(file) ? file : ".terrain.json", "utf8"),
  ) as Record<string, any>[];
}
function allowed(r: NextRequest) {
  return (
    process.env.TERRAIN_DEMO === "1" &&
    ["localhost", "127.0.0.1"].includes(r.nextUrl.hostname) &&
    (!r.headers.get("origin") ||
      new URL(r.headers.get("origin")!).host === r.headers.get("host"))
  );
}
export function GET(r: NextRequest) {
  return allowed(r)
    ? Response.json(read(), { headers: { "Cache-Control": "no-store" } })
    : new Response(null, { status: 403 });
}
export async function POST(r: NextRequest) {
  if (!allowed(r) || r.headers.get("content-type") !== "application/json")
    return new Response(null, { status: 403 });
  const { id, previous, stage, tech, note } = await r.json();
  const rows = read(),
    j = rows.find((x) => x.id === id);
  const fail = (msg: string) => new Response(msg, { status: 409 });
  if (!j || JSON.stringify(j) !== previous)
    return fail("Mission modifiée. Vérifiez le planning.");
  const next: Record<string, string[]> = {
    Prévue: ["En route", "Pièce attendue"],
    "En route": ["Sur place"],
    "En cours": ["Sur place", "Terminée", "Pièce attendue"],
    "Sur place": ["Terminée", "Pièce attendue"],
    "Pièce attendue": ["Prévue"],
  };
  if (tech) {
    const t = rows.find((x) => x.tech === tech && x.city === j.city);
    if (
      !t ||
      !["Prévue", "Pièce attendue"].includes(j.stage) ||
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
    Object.assign(j, { tech, person: t.person, days: t.days });
  } else {
    if (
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
  fs.writeFileSync(file + ".tmp.json", JSON.stringify(rows), { mode: 0o600 });
  fs.renameSync(file + ".tmp.json", file);
  return Response.json(rows);
}
