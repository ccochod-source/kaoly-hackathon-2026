import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { NextRequest } from "next/server";
import { Pool } from "pg";
import { GET, POST } from "./route";
import type { Job } from "../../../shared";

// SQL boundary only. Use the actual planning window, without customer columns.
const base = readFileSync(
  "data/interventions/interventions_planifiees.csv",
  "utf8",
)
  .trim()
  .split(/\r?\n/)
  .slice(1)
  .map((line) => {
    const [jobId, date, slot, agency] = line.split(",");
    const [, priority, technicianId, state] = line.match(
      /,(P[123]),(E\d+),(planifiee|en_cours|en_attente_piece),/,
    )!;
    const status =
      state === "planifiee"
        ? "Prévue"
        : state === "en_cours"
          ? "En cours"
          : "Pièce attendue";
    return {
      kind: "job",
      payload: {
        jobId,
        priority,
        status,
        technicianId,
        site: agency === "Gennevilliers" ? "idf" : "lyon",
        start: date + "T" + slot.slice(0, 5),
        end: date + "T" + slot.slice(-5),
      },
    };
  });
const shifts = readFileSync("data/rh/planning_techniciens.csv", "utf8")
  .trim()
  .split(/\r?\n/)
  .filter((line) => line.startsWith("2026-12-0"))
  .map((line) => {
    const [date, id, status] = line.split(",");
    return {
      kind: "shift",
      source_id: id + "-" + date,
      payload: { date, status },
    };
  });

test("joined workspace batches events and status before commit, rolls back failures", async (t) => {
  process.env.BREVAN_PUBLIC_DEMO = "1";
  process.env.DATABASE_URL = "unused";
  const sql: string[] = [];
  let batch: any,
    saved: Job | undefined,
    entity: any,
    rejectWrite = false;
  const db = {
    release() {},
    async query(q: string, args: unknown[] = []) {
      sql.push(q);
      if (q.includes("from demo.members"))
        return { rows: [{ id: "session", epoch: 1 }] };
      if (q.includes("from ref.records")) return { rows: [...base, ...shifts] };
      if (q.includes("from demo.entities j"))
        return { rows: entity ? [entity] : [] };
      if (q.startsWith("select payload from demo.br_workspace"))
        return { rows: saved ? [{ payload: structuredClone(saved) }] : [] };
      if (q.includes("bo.apply_batch")) batch = JSON.parse(String(args[5]));
      if (q.startsWith("insert into demo.br_workspace")) {
        if (rejectWrite) throw Error("write failed");
        saved = structuredClone(args[2]) as Job;
      }
      return { rows: [] };
    },
  };
  t.mock.method(Pool.prototype, "connect", async () => db);
  const request = (body?: object) =>
    new NextRequest("https://test.invalid/api/v1/workspace", {
      method: body ? "POST" : "GET",
      headers: {
        cookie: "bo_session=joined",
        "content-type": "application/json",
      },
      body: JSON.stringify(body),
    });
  const rows: Job[] = await (await GET(request())).json();
  assert.equal(rows.filter((j) => j.stage === "Pièce attendue").length, 43);
  assert.equal(rows.filter((j) => j.stage === "En cours").length, 16);
  assert.equal(rows.filter((j) => j.priority === "P1").length, 68);
  assert.equal((await POST(request({ create: {} }))).status, 422);
  assert.ok(!sql.some((q) => q.includes("bo.apply_batch")));
  const create = {
    city: "Lyon",
    name: rows[0].name,
    address: "Lyon",
    unit: "Compresseur",
    note: "Aucune marchandise exposée, simple bruit du compresseur.",
  };
  const response = await POST(request({ create }));
  assert.equal(response.status, 200);
  const [job] = await response.json();
  assert.equal(job.priority, "P2");
  assert.ok(job.proposed && job.slot && !job.tech);
  assert.deepEqual(
    batch.events.map((e: any) => e.kind),
    ["customer.created", "job.created"],
  );
  assert.deepEqual(batch.events[1].payload, {
    site: "lyon",
    priority: "P2",
    status: "created",
  });
  assert.equal(batch.changes[1].payload.start, undefined);
  assert.ok(
    sql.findIndex((q) => q.includes("bo.apply_batch")) < sql.indexOf("commit"),
  );
  entity = { payload: batch.changes[1].payload, version: 1 };
  const change = (fields: object) =>
    POST(request({ id: job.id, previous: JSON.stringify(saved), ...fields }));
  assert.equal((await change({ quote: 19.95 })).status, 200);
  assert.equal(batch.events[0].kind, "quote.created");
  assert.equal(batch.events[0].payload.totalCents, 1995);
  assert.equal((await change({ accepted: true })).status, 200);
  assert.equal(batch.events[0].kind, "order.confirmed");
  const tech = rows.find(
    (j) =>
      j.city === job.city &&
      j.days.includes(Number(job.day.slice(-2))) &&
      !rows.some(
        (x) => x.tech === j.tech && x.day === job.day && x.slot === job.slot,
      ),
  )!.tech;
  assert.equal((await change({ tech })).status, 200);
  assert.equal(batch.events[0].kind, "assignment.confirmed");
  entity = { payload: batch.changes[1].payload, version: 2 };
  assert.equal((await change({ stage: "En route", note: "" })).status, 200);
  assert.equal(batch.events[0].payload.status, "en_route");
  assert.equal(batch.changes[0].payload.status, "en_route");
  assert.equal(batch.changes[0].expectedVersion, 2);
  assert.equal(saved?.advisorVersion, 3);
  entity = { payload: batch.changes[0].payload, version: 3 };
  sql.length = 0;
  rejectWrite = true;
  assert.equal((await change({ stage: "Sur place", note: "" })).status, 503);
  assert.ok(sql.some((q) => q.includes("bo.apply_batch")));
  assert.ok(!sql.includes("commit") && sql.at(-1) === "rollback");
});
