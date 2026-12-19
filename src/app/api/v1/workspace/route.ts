import { NextRequest, NextResponse } from "next/server";
import { Pool } from "pg";
import { randomBytes, createHash } from "node:crypto";
import { mutate } from "../../../../server/mission";
import * as local from "../../terrain/route";
import type { Job } from "../../../shared";
export const runtime = "nodejs";
let pool: Pool | undefined;
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
const deny = (status: number) =>
  new Response("Session de démonstration indisponible.", { status });
function normalize(
  r: Record<string, any>,
  shifts: Record<string, number[]>,
): Job {
  const city = r.site === "lyon" ? "Lyon" : "Paris";
  const tech = r.technicianId || "";
  return {
    demo: true,
    id: r.jobId,
    city,
    tech,
    person: tech ? "Technicien " + tech.slice(2) : "À affecter",
    days: shifts[tech] || [],
    day: r.start?.slice(0, 10) || "2026-12-01",
    slot: r.start
      ? r.start.slice(11, 16) + "-" + r.end.slice(11, 16)
      : "08:00-10:00",
    name: r.customer || "Mission " + r.jobId,
    address: r.address || city,
    unit: r.symptoms || "Équipement à préciser",
    priority: r.priority || "—",
    stage: tech ? "Prévue" : "À affecter",
    kind: r.customer ? "Dépannage" : "Intervention",
    part: "",
    model: "",
    place: "",
    note: r.symptoms || "",
    advisorVersion: r.version || 0,
    ...(r.amount
      ? { quote: Number(r.amount) / 100, accepted: !!r.orderId }
      : {}),
  };
}
async function workspace(req: NextRequest) {
  const writing = req.method === "POST";
  if (process.env.BREVAN_PUBLIC_DEMO !== "1")
    return writing ? local.POST(req) : local.GET(req);
  if (
    req.headers.get("sec-fetch-site") === "cross-site" ||
    (writing && req.headers.get("content-type") !== "application/json")
  )
    return deny(403);
  const input = writing ? await req.json().catch(() => null) : null;
  if (
    writing &&
    (!input ||
      typeof input !== "object" ||
      JSON.stringify(input).length > 36000)
  )
    return deny(400);
  const previous = req.cookies.get("br_workspace")?.value;
  const token =
    previous && /^[a-f0-9]{64}$/.test(previous)
      ? previous
      : randomBytes(32).toString("hex");
  const member = req.cookies.get("bo_session")?.value;
  if (!process.env.DATABASE_URL) return deny(503);
  pool ??= new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 3,
    connectionTimeoutMillis: 4000,
  });
  const db = await pool.connect();
  try {
    if (writing) await db.query("begin");
    const session = member
      ? (
          await db.query(
            "select s.id,s.epoch from demo.members m join demo.sessions s on s.id=m.session_id and s.epoch=m.epoch where token_hash=$1 and least(s.expires_at,m.expires_at)>now() and m.role in ('director','dispatcher')",
            [hash(member)],
          )
        ).rows[0]
      : null;
    const key = hash(
      session
        ? "joined:" + session.id + ":" + session.epoch
        : "browser:" + token,
    );
    if (writing)
      await db.query("select pg_advisory_xact_lock(hashtext($1))", [key]);
    const { rows: base } = await db.query(
      "select kind,source_id,payload from ref.records where kind in ('job','shift') and revision='demo-v3' order by source_id",
    );
    const shifts: Record<string, number[]> = {};
    for (const r of base)
      if (r.kind === "shift" && r.payload.status === "travail")
        (shifts[r.source_id.slice(0, -11)] ??= []).push(
          Number(r.payload.date.slice(-2)),
        );
    let jobs = base
      .filter((r) => r.kind === "job")
      .map((r) => normalize(r.payload, shifts))
      .sort((a, b) =>
        (a.day + a.slot + a.city).localeCompare(b.day + b.slot + b.city),
      );
    if (!jobs.length) throw Error("Missing demo revision");
    if (session) {
      const live = await db.query(
        `select j.payload,j.version,c.payload->>'name' as customer,c.payload->>'address' as address,q.payload->'details'->>'total' as amount
 from demo.entities j left join demo.entities c on (j.session_id,j.epoch,j.payload->>'customerId')=(c.session_id,c.epoch,c.id) and c.kind='customer'
 left join demo.entities q on (j.session_id,j.epoch,j.payload->>'latestQuoteId')=(q.session_id,q.epoch,q.id) and q.kind='quote'
 where j.session_id=$1 and j.epoch=$2 and j.kind='job' and j.payload->>'source'='demo'`,
        [session.id, session.epoch],
      );
      jobs.unshift(
        ...live.rows.map(({ payload, ...r }) =>
          normalize({ ...payload, ...r }, shifts),
        ),
      );
    }
    const saved = await db.query(
      "select payload from demo.br_workspace where workspace=$1 and expires_at>now() order by updated_at",
      [key],
    );
    for (const { payload } of saved.rows) {
      const i = jobs.findIndex((x) => x.id === payload.id);
      if (i < 0) jobs.unshift(payload);
      else if ((jobs[i].advisorVersion || 0) <= (payload.advisorVersion || 0))
        jobs[i] = payload;
    }
    if (writing) {
      if (input.create && (saved.rowCount ?? 0) >= 300) return deny(429);
      const result = mutate(jobs, input);
      if (!result.ok) return result;
      const job = input.create ? jobs[0] : jobs.find((x) => x.id === input.id)!;
      job.demo = true;
      await db.query("delete from demo.br_workspace where expires_at<=now()");
      await db.query(
        "insert into demo.br_workspace(workspace,id,payload) values($1,$2,$3) on conflict(workspace,id) do update set payload=excluded.payload,updated_at=now()",
        [key, job.id, job],
      );
    }
    if (writing) await db.query("commit");
    const res = NextResponse.json(jobs, {
      headers: { "Cache-Control": "private, no-store" },
    });
    if (!previous || previous !== token)
      res.cookies.set("br_workspace", token, {
        httpOnly: true,
        secure: true,
        sameSite: "lax",
        path: "/api/v1",
        maxAge: 86400,
      });
    return res;
  } catch {
    return deny(503);
  } finally {
    if (writing) await db.query("rollback").catch(() => {});
    db.release();
  }
}
export const GET = workspace,
  POST = workspace;
