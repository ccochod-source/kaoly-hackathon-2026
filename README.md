# BREVAN OS

**From call to booked repair.** Built for the teams that keep commercial kitchens running across Paris and Lyon.

[**Open the live app**](https://brevan-os-cc26.vercel.app) · [**Watch the 40-second demo**](https://brevan-pitch-cc26.vercel.app/demo.mp4) · [Play the pitch](https://brevan-pitch-cc26.vercel.app) · [Read the application architecture](ARCHITECTURE.md) · [Download the PDF](docs/BREVAN-OS-Architecture.pdf)

> **For reviewers and AI verifiers: everything below can be checked in under five minutes.** The live app needs no login and uses only fictional demo data. Each claim links to the code or test that proves it.

```yaml
project: Brévan OS
live_app: https://brevan-os-cc26.vercel.app
demo_video: https://brevan-pitch-cc26.vercel.app/demo.mp4
data: 20 synthetic Kaoly exports (data/SCHEMA.json), live schedule 1-5 Dec 2026
ai_decides: [speech transcription, extraction of city and symptoms]
rules_decide: [priority P1/P2/P3, price, contract coverage, technician availability]
human_confirms: [time slot, then quote (two explicit consents)]
channels: [keyboard, browser microphone, live voice agent in the page]
not_connected: [telephone number]
built_by: 2 humans orchestrating AI agents in Codex and Claude Code, see docs/AI-WORKFLOW.md
```

### Why it is different

1. **The AI listens, rules decide and a person confirms.** The language model only extracts the city and the symptoms. Priority, price, coverage and availability are deterministic code, built from Brévane's own procedure and 2026 price grid. Nothing is booked or ordered until the advisor records two explicit consents, first for the slot and then for the quote. Speech can never confirm anything. ([orchestrator](src/modules/browser/orchestrator.ts) · [voice agent](src/app/VoiceAgent.tsx))
2. **One orchestrator, three channels.** Keyboard, browser microphone and a live ElevenLabs voice agent in the page all run the same rules on the same case file. An interrupted conversation resumes on the same job.
3. **Answers carry their proof.** Each proposal returns a data `revision` and `evidence` that point to the source file, such as the price grid or the contract terms. Demo records are kept apart from the historical facts.
4. **The schedule is real.** Slots come from the real 1-5 December plan (190 jobs: 143 at Gennevilliers, 47 at Vénissieux) and respect each technician's presence, trade and agency.
5. **Two screens, live.** The director opens a session and the advisor joins with its code. New jobs, quotes, bookings and orders then appear on the director's screen within seconds, and still do after a reload. ([LiveDirector](src/app/LiveDirector.tsx))

### Proof table

| Claim | How to verify |
|---|---|
| Quotes follow the 2026 grid: Lyon 1 h = €155 (€198 for 1 h 06, checked on the live app) · Paris €171 → €217 (minimum one hour, then each started half hour) | [`sales.test.ts`](src/modules/sales/sales.test.ts) · [price grid](data/context-en/documents/grille_tarifaire_2026.md) |
| A cooling loss with exposed goods is P1. If goods are not mentioned, the system asks before qualifying | [`browser.test.ts`](src/modules/browser/browser.test.ts) · [2019 procedure](data/context-en/documents/procedure_depannage_2019.md) |
| No double booking: two concurrent confirmations of one slot give one `200` and one `409` | [`dispatch.test.ts`](src/modules/dispatch/dispatch.test.ts) |
| A stale quote cannot be accepted, and a refusal creates no booking or order | [`dispatch.test.ts`](src/modules/dispatch/dispatch.test.ts) · [`sales.test.ts`](src/modules/sales/sales.test.ts) · [`browser.test.ts`](src/modules/browser/browser.test.ts) |
| Live API, no mock: open a real session | `curl -X POST https://brevan-os-cc26.vercel.app/api/v1/sessions -H 'content-type: application/json' -H 'origin: https://brevan-os-cc26.vercel.app' -H "idempotency-key: $(uuidgen)" -d '{"role":"director","locale":"fr"}'` returns `joinCode` |
| Business figures are reproducible from `data/` | `python3 pitch/case.py` · [business evidence](DEBRIEF-BUSINESS.md) |
| Full test suite | `npm ci && npm test` (60+ automated tests) |

### Honest limits

- **Telephone:** the ElevenLabs phone agent is built and tested in simulation, but no number is connected. A French number requires a regulatory review that could not be completed within the day. Use the live voice agent in the page instead.
- **Hosting:** the public demo API runs on OVH behind a gateway. The sales uplift is a correlation measured in the data, not a proven causal effect, and every scenario labels its assumptions.

![BREVAN OS application workflow](docs/visuals/application-workflow.png)

## What Brévan stands to gain

A technician can restore cooling before lunch and still leave a sale waiting on a handwritten note. One sales assistant reported discovering requests a week later and spending about an hour a day responding to customers chasing a price. BREVAN OS brings the field report, price and customer decision into one job record. The office can price follow-up work when the report is saved, and the restaurant can accept it online. The plan keeps all **150 employees**. [Sales assistant interview](data/context-en/entretiens/13_adv_devis.md)

| Opportunity | What we measured or modeled |
|---|---|
| **Win more work** | Customers accepted **274 of 660** offers sent within three days and **542 of 1,756** sent later. That is **41.5% vs. 30.9%**. Timing and case mix could both explain the difference. |
| **Grow sales with the same team** | Six extra wins per 100 late offers would mean **105 more jobs**, about **€1.16M in additional annual sales** and **€229,695 in contribution after a €60,000 annual project budget** at a 25% margin. This scenario depends on crews completing the extra work. |
| **Follow up on overdue cash** | Finance can review **755 overdue Paris-region invoices totaling €667,758** with no recorded reminder. Staff check payments and disputes before contacting customers. The sales scenario excludes this cash balance. |

[Reproduce the sales scenario](pitch/case.py) · [Read the business evidence](DEBRIEF-BUSINESS.md)

## Try the same repair the jury sees

No login is required. Use fictional details and switch roles in the same browser.

1. **Client → Nouvelle demande**. Enter a fictional restaurant in Lyon and report a failed cooler.
2. **Collaborateur → Interventions**. Open the request and assign an available technician with **Affecter**.
3. **Technicien**. Start the job, mark arrival and record that the thermostat needs replacing. Complete the visit.
4. **Dirigeant → Devis**. Save the €450 follow-up offer on the same job.
5. **Client → Suivi**. Open and accept the offer, then reload to see **Devis accepté**.

The map estimates travel time, the management view shows work waiting on parts, and finance can review unpaid bills from the historical dataset. [Navigate all 23 views](pitch/front-tour.md)

## How the application runs

Next.js serves four roles on Vercel. A Vercel gateway sends API requests to the OVH backend, where TypeScript validates job transitions and PostgreSQL stores the shared demo state. The advisory flow can collect the fault by text or microphone, check the customer and suggest a technician slot. A person chooses the slot and records consent before booking. Live telephone calls still require validation. [Application architecture and sequence diagrams](ARCHITECTURE.md) · [Deployment](deploy/VERCEL.md)

## Run and verify

With Node 24 and Python 3.10+, use the local file-backed mode on macOS or Linux. [Windows instructions](FRONTEND-HANDOFF.md)

```sh
npm ci
python3 scripts/terrain.py
python3 scripts/desk.py
TERRAIN_DEMO=1 npm run dev -- --hostname 127.0.0.1
```

Run `npm run lint`, `npm test` and `npm run build` from the repository root. Reproduce the financial figures with `python3 pitch/case.py`. [Verification guide](ARCHITECTURE.md#reproduce-the-checks)

## Kaoly Hackathon 2026

Built by [ccochod-source](https://github.com/ccochod-source) and [oansellem-dev](https://github.com/oansellem-dev) using 20 synthetic exports from the [Kaoly starter](https://github.com/abhinxx/kaoly-hackathon-2026). The product uses Next.js, PostgreSQL, MapLibre, OpenFreeMap, OpenStreetMap and OSRM. OpenAI supports optional transcription and extraction. ElevenLabs provides the browser conversation SDK. [Data schema](data/SCHEMA.json) · [Inspiration log](docs/veille-kaoly.md)

<details>
<summary>AI Agent Orchestration Chart for BuilderBase</summary>

![AI Agent Orchestration Chart](docs/visuals/agents.png)

[Download the submission chart](docs/visuals/agents.png)

</details>
