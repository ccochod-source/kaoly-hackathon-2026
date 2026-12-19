import { NextRequest, NextResponse } from "next/server";
import { Pool } from "pg";
import { randomBytes, randomUUID, createHash } from "node:crypto";
import { mutate, proposal } from "../../../../server/mission";
import * as local from "../../terrain/route";
import type { Job } from "../../../shared";
export const runtime = "nodejs";
let pool: Pool | undefined;
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
const deny = (status: number) =>
  new Response("Session de démonstration indisponible.", { status });
const statuses: Record<string, string> = {
  Prévue: "assigned",
  "En route": "en_route",
  "Sur place": "on_site",
  "Pièce attendue": "waiting_parts",
  "En cours": "in_progress",
  Terminée: "completed",
};
const stages: Record<string, string> = {
  ...Object.fromEntries(
    Object.entries(statuses).map(([stage, status]) => [status, stage]),
  ),
  ...Object.fromEntries(Object.keys(statuses).map((stage) => [stage, stage])),
  planifiee: "Prévue",
  en_attente_piece: "Pièce attendue",
  en_cours: "En cours",
};

type Entity = { payload: Record<string, any>; version: number };
function workspaceBatch(
  job: Job,
  input: Record<string, unknown>,
  entity?: Entity,
  assignment?: Entity,
  reference = false,
) {
  const { id: jobId, priority, stage, city } = job;
  const site = city === "Lyon" ? "lyon" : "idf";
  const changes: {
    kind: string;
    id: string;
    expectedVersion: number;
    payload: Record<string, unknown>;
  }[] = [];
  const events: {
    kind: string;
    entityId: string;
    version: number;
    payload: Record<string, unknown>;
  }[] = [];
  const version = (job.advisorVersion ?? 0) + 1;
  const status = statuses[stage] ?? "created";
  if (input.create) {
    const customerId = randomUUID();
    changes.push({
      kind: "customer",
      id: customerId,
      expectedVersion: 0,
      payload: {
        customerId,
        id: customerId,
        site,
        city,
        name: job.name,
        address: job.address,
        source: "demo",
      },
    });
    changes.push({
      kind: "job",
      id: jobId,
      expectedVersion: 0,
      payload: {
        jobId,
        customerId,
        site,
        priority,
        status,
        symptoms: job.note,
        source: "demo",
        version,
      },
    });
    events.push(
      {
        kind: "customer.created",
        entityId: customerId,
        version: 1,
        payload: { site },
      },
      {
        kind: "job.created",
        entityId: jobId,
        version,
        payload: { site, priority, status },
      },
    );
    job.advisorVersion = version;
  } else if (input.quote !== undefined || input.accepted) {
    events.push({
      kind: input.accepted ? "order.confirmed" : "quote.created",
      entityId: randomUUID(),
      version: 1,
      payload: { jobId, site, totalCents: Math.round(job.quote! * 100) },
    });
  } else {
    const patch: Record<string, unknown> = { status, version };
    if (input.tech) {
      const [from, to] = job.slot.split("-");
      const booking = {
        jobId,
        technicianId: job.tech,
        site,
        start: job.day + "T" + from + ":00+01:00",
        end: job.day + "T" + to + ":00+01:00",
      };
      const assignmentId =
        assignment?.payload.assignmentId ??
        entity?.payload.assignmentId ??
        randomUUID();
      Object.assign(patch, booking, { assignmentId });
      if (entity || reference) {
        changes.push({
          kind: "assignment",
          id: assignmentId,
          expectedVersion: assignment?.version ?? 0,
          payload: {
            ...assignment?.payload,
            ...booking,
            assignmentId,
            source: "demo",
            status: "assigned",
          },
        });
      }
      events.push({
        kind: "assignment.confirmed",
        entityId: assignmentId,
        version: (assignment?.version ?? 0) + 1,
        payload: booking,
      });
    } else {
      events.push({
        kind: "job.status_changed",
        entityId: jobId,
        version,
        payload: { jobId, site, stage, status },
      });
    }
    if (entity)
      changes.push({
        kind: "job",
        id: jobId,
        expectedVersion: entity.version,
        payload: { ...entity.payload, ...patch },
      });
    job.advisorVersion = version;
  }
  return { changes, events, response: { jobId } };
}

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
    day: r.start?.slice(0, 10) || "",
    slot: r.start ? r.start.slice(11, 16) + "-" + r.end.slice(11, 16) : "",
    name: r.customer || "Mission " + r.jobId,
    address: r.address || city,
    unit: r.symptoms || "Équipement à préciser",
    priority: r.priority || "—",
    stage:
      (Object.hasOwn(statuses, r.status) ? r.status : stages[r.status]) ??
      (tech ? "Prévue" : "À affecter"),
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
  let committed = false;
  try {
    if (writing) await db.query("begin");
    const session = member
      ? (
          await db.query(
            "select s.id,s.epoch from demo.members m join demo.sessions s on s.id=m.session_id and s.epoch=m.epoch where token_hash=$1 and least(s.expires_at,m.expires_at)>now() and m.role in ('director','dispatcher')" +
              (writing ? " for update of s" : ""),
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
    const entities = new Map<string, Entity>();
    const references = new Set(jobs.map((job) => job.id));
    if (session) {
      const live = await db.query(
        `select j.payload,j.version,c.payload->>'name' as customer,c.payload->>'address' as address,q.payload->'details'->>'total' as amount
 from demo.entities j left join demo.entities c on (j.session_id,j.epoch,j.payload->>'customerId')=(c.session_id,c.epoch,c.id) and c.kind='customer'
 left join demo.entities q on (j.session_id,j.epoch,j.payload->>'latestQuoteId')=(q.session_id,q.epoch,q.id) and q.kind='quote'
 where j.session_id=$1 and j.epoch=$2 and j.kind='job' and j.payload->>'source'='demo'`,
        [session.id, session.epoch],
      );
      for (const row of live.rows) {
        entities.set(row.payload.jobId, row);
      }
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
    for (const job of jobs) {
      if (!job.tech && !job.slot)
        Object.assign(job, proposal(jobs, job.city), { proposed: true });
    }
    if (writing) {
      if (input.create && (saved.rowCount ?? 0) >= 300) return deny(429);
      const result = mutate(jobs, input);
      if (!result.ok) return result;
      const job = input.create ? jobs[0] : jobs.find((x) => x.id === input.id)!;
      job.demo = true;
      if (session && member) {
        const assignment = input.tech
          ? (
              await db.query(
                `select payload,version from demo.entities where session_id=$1 and epoch=$2
           and kind='assignment' and payload->>'jobId'=$3 and coalesce(payload->>'status','') <> 'cancelled'`,
                [session.id, session.epoch, job.id],
              )
            ).rows[0]
          : undefined;
        const batch = workspaceBatch(
          job,
          input,
          entities.get(job.id),
          assignment,
          references.has(job.id),
        );
        // apply_batch locks the same session row and allocates seq in this transaction.
        await db.query("select bo.apply_batch($1,$2,$3,$4,$5,$6)", [
          hash(member),
          session.epoch,
          "POST workspace",
          randomUUID(),
          hash(JSON.stringify(input)),
          JSON.stringify(batch),
        ]);
      }
      await db.query("delete from demo.br_workspace where expires_at<=now()");
      await db.query(
        "insert into demo.br_workspace(workspace,id,payload) values($1,$2,$3) on conflict(workspace,id) do update set payload=excluded.payload,updated_at=now()",
        [key, job.id, job],
      );
    }
    if (writing) {
      await db.query("commit");
      committed = true;
    }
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
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code === "B0409" || code === "23505" || code === "40001")
      return new Response("Mission ou créneau modifié. Vérifiez le planning.", {
        status: 409,
      });
    if (code === "B0401") return deny(401);
    return deny(503);
  } finally {
    if (writing && !committed) await db.query("rollback").catch(() => {});
    db.release();
  }
}
export const GET = workspace,
  POST = workspace;
