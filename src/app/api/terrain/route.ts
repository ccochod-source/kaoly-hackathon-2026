import { mutate } from "../../../server/mission";
import fs from "node:fs";
import { NextRequest } from "next/server";

const file =
  process.env.BREVAN_TEST === "1" ? ".terrain-qa.json" : ".terrain-state.json";
function read() {
  const ready = fs.existsSync(".terrain-readiness.json")
    ? JSON.parse(fs.readFileSync(".terrain-readiness.json", "utf8"))
    : {};
  const jobs = JSON.parse(
    fs.readFileSync(fs.existsSync(file) ? file : ".terrain.json", "utf8"),
  ) as Record<string, any>[];
  return jobs.map((j) => ({ ...j, ready: ready[j.id] }));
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
  const input = await r.json();
  const rows = read();
  const response = mutate(rows, input);
  if (response.ok) persist(rows);
  return response;
}
function persist(rows: Record<string, any>[]) {
  fs.writeFileSync(
    file + ".tmp.json",
    JSON.stringify(rows.map(({ ready, ...row }) => row)),
    { mode: 0o600 },
  );
  fs.renameSync(file + ".tmp.json", file);
}
