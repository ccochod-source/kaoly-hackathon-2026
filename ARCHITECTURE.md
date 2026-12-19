# BREVAN OS architecture

[Open the product](https://brevan-os-cc26.vercel.app) · [Presentation](https://brevan-pitch-cc26.vercel.app) · [Watch the walkthrough](https://brevan-pitch-cc26.vercel.app/demo.mp4)

Follow a failed cooler in Lyon through two decisions. Can a technician attend, and will the customer approve the work? The [workspace](src/app/page.tsx) carries a request through assignment, field report and approval of a follow-up price. The [advisor](src/app/Advisor.tsx) handles a different decision during intake. It can book a visit and create a demo order after explicit consent. The distinction matters when tracing a sale. Neither flow proves that money changed hands.

![Runtime](docs/visuals/runtime.png)

## Where a request runs

Vercel serves the exported Next.js interface and a [same-origin gateway](deploy/vercel-product/api/gateway.mjs). The browser requests relative API paths. The gateway checks the path and write origin, forwards selected cookies and returns uncached responses. A temporary Cloudflare tunnel connects it to the OVH API. OVH hosts PostgreSQL and the voice integration endpoints. External providers handle configured model calls. The pitch and video have a separate Vercel deployment.

The [deployment procedure](deploy/VERCEL.md) excludes Next.js API routes from the static build and stages the exported files with the gateway. A successful page load therefore tests only part of the system. If the tunnel rotates, update the gateway upstream and redeploy the product. If planning fails to load, the page reports the failure. The recording remains available independently.

## From synthetic exports to evidence

The [schema](data/SCHEMA.json) describes 20 synthetic exports. History ends on 30 November 2026. [Scheduled interventions](data/interventions/interventions_planifiees.csv) and [technician shifts](data/rh/planning_techniciens.csv) cover 1–5 December. Availability belongs to that simulated week. Email attachment names provide no image or PDF content.

The [importer](etl/import_data.py) handles Paris and Lyon formats, including Lyon’s UTF-8 byte order marks, semicolon delimiters, decimal commas and mixed dates. It retains French fields, adds integer cents and carries the source file, row, identifier and revision into evidence. A matching 14-digit SIRET can link records within one branch. Names alone cannot. Ambiguous technician initials remain unresolved. The [import notes](etl/README.md) explain how occupied slots still block scheduling.

The offline import check counted **321,449 source rows** and **321,399 normalized records**. The customer count fell from 5,381 to 5,328 after consolidation. Three policy records account for the difference between 53 merged rows and a net reduction of 50. The 190 scheduled jobs split into 143 for the Paris region and 47 for Lyon.

```mermaid
flowchart LR
  A["20 exports"] --> B["Normalize units and dates"]
  B --> C["Versioned reference records"]
  C --> D["190 anonymized jobs"]
  D --> E["Workspace edits per session"]
  A --> F["Business snapshot"]
  A --> G["Annual quote cohort"]
  F --> H["Replacement simulator"]
  G --> I["Pitch scenario"]
```

Three paths consume these records.

- **Operational reference.** The importer computes a content revision. The [session store](src/server/store/index.ts) pins a revision when creating a session. The hosted [workspace query](src/app/api/v1/workspace/route.ts#L244-L281) explicitly requests `demo-v3` jobs and shifts. A fresh import under a computed revision alone will not populate that query.
- **Portfolio analysis.** [Business calculations](scripts/business.py) produce the [snapshot](src/business.json) read by [Insights](src/app/Insights.tsx). Accepting one demo quote leaves those historical totals unchanged.
- **Pitch economics.** [The cohort script](pitch/case.py) reads [quotes](data/commerce/devis.csv) directly. Both request and send dates must fall between November 2025 and October 2026 in chronological order. Responses count through November 2026. Customers accepted 274 of 660 quotes sent within three days and 542 of 1,756 sent later. Case mix could explain part of the difference.

The [current pitch](pitch/conducteur.md) assumes a six percentage point lift across late quotes, yielding 105 additional completed jobs at €11,036 each excluding VAT. At 25% contribution, €1,158,780 in sales yields €289,695 before a proposed €60,000 budget. That leaves **€229,695 modeled contribution**, or 383% ROI. Break-even takes 22 jobs. Capacity, incremental margin and the causal effect of faster quoting remain unverified.

## How an advisor turn becomes a booking

The [ElevenLabs browser integration](src/app/VoiceAgent.tsx) registers the client tool `brevan_turn`. It passes the caller’s words and a fresh request key to the advisor and returns the server reply. Typed turns use the same [browser handlers](src/modules/browser/index.ts). Microphone dictation goes through [transcription](src/modules/browser/transcribe.ts) for review before sending. If conversational voice fails, the operator can continue by microphone or keyboard. A real telephone call remains unverified.

```mermaid
sequenceDiagram
    actor Human as Dispatcher
    participant UI as Advisor
    participant A as Browser orchestrator
    participant D as Domain handlers
    participant DB as PostgreSQL
    Human->>UI: Describe the fault
    UI->>A: POST voice/browser with turn key
    A->>D: Search demo customers
    A-->>UI: Request a record choice
    Human->>UI: Select or create customer
    UI->>A: Send selected action
    A->>D: Create job and request diagnosis
    A-->>UI: Return questions for the caller
    Human->>UI: Record answers or continue
    UI->>A: Resume the job
    A->>D: Calculate quote and request dispatch options
    A-->>UI: Show evidence and available slots
    Human->>UI: Pick slot then record quote agreement
    UI->>A: Submit actions in separate turns
    A->>D: Confirm with job version and quote ID
    alt Slot still available
        D->>DB: Record assignment
        A->>D: Create order with offer ID
        D->>DB: Record demo order
        A-->>UI: Return booking and order IDs
    else Slot taken
        A-->>UI: Refresh options and quote for renewed consent
    end
```

The [extractor](src/modules/browser/extract.ts) uses OpenAI for city and symptom extraction when configured. Regular expressions provide a fallback on failure or missing configuration. Local rules resolve service areas. Ambiguous places trigger clarification. For cooling loss, the [orchestrator](src/modules/browser/orchestrator.ts) asks about exposed goods or blocked service when that information is missing.

Each domain call passes through [router validation](src/server/http.ts#L65-L99) via `ctx.invoke`. [CRM](src/modules/crm/index.ts) supplies customer and equipment choices. [Jobs](src/modules/jobs/index.ts) determines priority and diagnostic questions. [Sales](src/modules/sales/index.ts) computes pricing and coverage. [Dispatch](src/modules/dispatch/index.ts) evaluates schedules and rechecks the selected slot at confirmation. Changing estimated duration recalculates the offer. No availability prompts escalation to the branch manager.

A spoken yes cannot authorize a booking. The operator selects the slot and records agreement separately. Refusal creates neither assignment nor order. The advisor retains pending turns for retry with the same key. [Replay tests](src/modules/browser/browser.test.ts) cover duplicate delivery, changed payloads, interrupted calls and stale actions.

## Shared state and concurrent edits

The hosted workspace scopes edits to a browser unless a valid director or dispatcher membership joins it to a session and epoch. Joined reads include advisor jobs. Saved workspace changes overlay the schedule unless a newer advisor version supersedes them. Switching roles in the interface demonstrates responsibilities and provides no authentication guarantee.

The [page](src/app/page.tsx#L83-L142) polls every five seconds, skips refreshes during writes and discards older responses. On write, the [route](src/app/api/v1/workspace/route.ts#L228-L358) locks the joined session row when present and takes a PostgreSQL transaction advisory lock per workspace. [Mission rules](src/server/mission.ts) compare the submitted previous record against current state, check technician availability and reject repeat acceptance. Joined writes batch entity changes and events in the same transaction as workspace persistence. Conflicts can return HTTP 409. Reload and review the latest record before retrying.

Outside public demo mode the workspace delegates to the [local terrain route](src/app/api/terrain/route.ts), which uses JSON files. It and the [private desk](src/app/api/desk/route.ts) require explicit enablement and loopback access. Public [API restrictions](src/server/http.ts#L77-L95) limit customer and job listings to demo records and block general search. Keep raw exports and local state out of deployment bundles.

## How the team built and checked it

![AI orchestration](docs/visuals/agents.png)

The team used **issue #1** to coordinate parallel work, report findings and flag integration conflicts. Codex workstreams covered import, backend contracts, business analysis and the role interfaces. The [frontend handoff record](REPRISE-CODEX.md) identifies six parallel components covering Shell, Home, Dispatch, Mobile, Desk and Insights. They share [types and role definitions](src/app/shared.ts) and a common page controller.

Claude Code workstreams covered voice intake, advisor controls, the [director event feed](src/app/LiveDirector.tsx), demo preparation and independent QA. Reviewers checked HTTP journeys and recalculated business figures. Human integration brought the branches together. The [registry generator](registry.mjs), schema checks and journey tests give contributors common checks across ownership boundaries.

### Build responsibilities and evidence

These workstreams describe the development process. The running service uses the advisor and domain modules shown above.

| Workstream | Handoff | Inspect |
|---|---|---|
| Product and contract | Two builders agreed on the role journey and API boundaries | [Issue 1](https://github.com/ccochod-source/kaoly-hackathon-2026/issues/1) · [API specification](implementation/shared/API-SPECIFICATION.yaml) |
| Codex import and storage | Preserve row identity and separate reference data from edits | [Importer](etl/import_data.py) · [SQL migrations](supabase/migrations) |
| Codex backend | Implement jobs, prices and slot checks against the shared contract | [Jobs](src/modules/jobs) · [Sales](src/modules/sales) · [Dispatch](src/modules/dispatch) |
| Codex frontend | Shell, Home, Dispatch, Mobile, Desk and Insights share one selected job | [Page controller](src/app/page.tsx) · [Role definitions](src/app/shared.ts) |
| Claude Code advisor and voice | Collect the symptom, ask about exposed food, route a turn and handle microphone failure | [Advisor](src/app/Advisor.tsx) · [Voice tool](src/app/VoiceAgent.tsx) · [Tests](src/app/VoiceAgent.test.ts) |
| Claude Code review and director view | Surface session events and check failure cases | [Director](src/app/LiveDirector.tsx) · [Director tests](src/app/LiveDirector.test.ts) |
| Integration and verification | Compare replay, collision and end-to-end outcomes | [HTTP journey](tests/integration/journey.mjs) · [CI](.github/workflows/backend.yml) |

### Two calculations to keep separate

The profitability screen defaults to 400 late **replacement** offers and a three-point gain, charging the subscription alone. The presentation models 1,756 late offers **across all categories**, with a six-point gain and a wider cost budget. The smaller group overlaps the larger one. Never sum their gains.

| Extra wins per 100 late offers | Additional jobs | Year-one contribution after €60,000 |
|---|---:|---:|
| 0 | 0 | −€60,000 |
| 1 | 18 | −€10,338 |
| 3 | 53 | €86,227 |
| 6 | 105 | €229,695 |

The [cash queue](scripts/cashqueue.py) answers a separate question. A recorded zero reminders qualifies an invoice for review. A missing count does not. Reconcile disputes and recent payments before outreach. Accelerated collections do not enter the return calculation.

## Reproduce the checks

From the repository root with dependencies installed, run these checks in a development checkout. The npm commands regenerate the registry.

```sh
python3 examples/load_data.py
python3 etl/import_data.py
python3 -m unittest discover -s etl
python3 pitch/case.py
npm run lint
npm test
npm run build
```

The reported run passed type checking and build, with **67 tests passing and 3 skipped**. Inspect the [workspace transaction test](src/app/api/v1/workspace/route.test.ts) for event ordering and rollback. Local normalization alone cannot verify a deployed database.

For a browser check, create a Lyon request, assign an available technician, depart, arrive, finish the report, issue a quote and accept it. Refresh and verify the same job retains approval. Repeat in Paris. In the advisor, refuse an offer and check that no booking appears. The [walkthrough](pitch/conducteur.md) uses a separate illustrative map and a portfolio finance screen. Neither establishes travel time or payment for that job.
