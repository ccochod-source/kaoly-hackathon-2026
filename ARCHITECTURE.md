# BREVAN OS architecture

[Open the product](https://brevan-os-cc26.vercel.app) · [Presentation](https://brevan-pitch-cc26.vercel.app) · [Watch the walkthrough](https://brevan-pitch-cc26.vercel.app/demo.mp4)

BREVAN OS connects the people who handle a refrigeration breakdown, from the restaurant that reports it to the office that prices the follow-up work. Each person sees the same repair at the stage where they need to act.

![Application workflow from customer request to approval](docs/visuals/application-workflow.png)

[Full-size workflow](docs/visuals/application-workflow.svg) · [PDF edition](docs/BREVAN-OS-Architecture.pdf)

**Contents** · [Repair workflow](#how-a-repair-moves-through-the-business) · [Business gains](#what-the-business-can-gain) · [System and data](#how-the-application-connects-the-four-roles) · [Advisor](#how-an-advisor-turn-becomes-a-booking) · [Persistence](#shared-state-and-concurrent-edits) · [Verification](#reproduce-the-checks)

## How a repair moves through the business

```mermaid
flowchart LR
    A["Restaurant<br/>Reports a breakdown"] --> B["Dispatcher<br/>Checks the request and assigns a technician"]
    B --> C["Technician<br/>Records the work and any follow-up"]
    C --> D["Office<br/>Uses the report to prepare a price"]
    D --> E["Restaurant<br/>Reviews and accepts the offer"]
    E --> F["Office<br/>Can see the approval on the job"]
    B & C & D & E --> G[("Shared job record<br/>Status, technician, report, quote and approval")]
```

| Who | What they do in the application | What the next person gets |
|---|---|---|
| Customer | Creates a request with the site, equipment and symptoms | A repair request the dispatcher can act on |
| Dispatcher | Selects a technician. The map can estimate a route without traffic | An assigned job in the technician's view |
| Technician | Marks departure and arrival, records the repair and flags follow-up | A field report with the facts needed to price the next job |
| Office | Opens the same job, checks the report and saves an offer | The price appears in the customer's tracking view |
| Customer | Accepts the offer online | Approval is saved and visible after refresh |
| Management | Reviews blocked jobs, late offers and overdue bills across the business | Worklists for parts, sales follow-up and collections |

In the filmed Lyon case, a restaurant reports a cooler failure. The technician restores cooling temporarily and flags a thermostat replacement. The office offers the replacement for €450 and the restaurant accepts it. The finance view uses historical invoices from the wider business. The demo ends at quote approval. [Role walkthrough](pitch/front-tour.md) · [Watch the product demo](https://brevan-pitch-cc26.vercel.app/demo.mp4)

## What the business can gain

- **Less time lost at handoffs.** The office can price follow-up work from the technician’s saved report. In the case interviews, a sales assistant describes waiting up to a week to discover handwritten requests and spending roughly an hour per day answering customers chasing prices. These are reported pain points. The demo verifies the handoff, and a pilot would measure time saved. [Sales assistant interview](data/context-en/entretiens/13_adv_devis.md)
- **More work won with the same 150 employees.** Offers sent within three days were accepted in 41.5% of cases, compared with 30.9% later. If the team wins six more jobs for every 100 late offers, the modeled result is **105 extra jobs, €1.16M in additional annual sales and €229,695 in contribution after a €60,000 project budget** at a 25% margin. The pilot must verify the improvement and whether existing crews can deliver the extra jobs. [Reproducible calculation](pitch/case.py)
- **A clearer place to start collecting cash.** The finance view identifies **755 overdue Paris-region invoices totaling €667,758** with no recorded reminder. Staff can check balances and disputes before following up. Collections are tracked separately from sales and margin. [Business evidence](DEBRIEF-BUSINESS.md)

## How the application connects the four roles

```mermaid
flowchart LR
    subgraph UI["Next.js on Vercel"]
      R["Customer · dispatch · technician · management"]
      W["Shared job workspace"]
      A["Intake advisor"]
      R --> W
      R --> A
    end
    W -->|"Read or update a job"| V["Same-origin Vercel API gateway"]
    A -->|"Send a text or voice turn"| V
    V -->|"HTTPS through Cloudflare"| O["OVH application"]
    O --> M["Workspace endpoint<br/>Validate job transitions and save changes"]
    O --> B["Advisor orchestrator<br/>Customer lookup, triage, pricing and slots"]
    B -->|"Optional text extraction or transcription"| L["OpenAI"]
    M --> P[("PostgreSQL<br/>Imported reference data and isolated demo changes")]
    B --> P
```

The workspace and the advisor serve two distinct moments. The workspace follows the repair and its follow-up offer. The advisor helps a dispatcher qualify a request and book a visit. The advisor can ask about exposed food, look up customer and equipment records, and show a price and available slots. Booking requires the operator to select a slot and record agreement. TypeScript domain handlers compute price and check availability. Text entry remains available if transcription fails.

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

## What happens behind each action

| Action | Application route or handler | Record or validation |
|---|---|---|
| Open or refresh the job list | `GET /api/v1/workspace` | Read the 190 reference jobs and overlay edits visible to the workspace |
| Create a request | `POST /api/v1/workspace` | Validate required inputs and create a demo job |
| Assign a technician | Workspace mutation | Verify the proposed assignment and reject a stale job or conflicting edit |
| Record a visit | Workspace mutation | Save visit status and technician notes. Dispatch and office see the updated job |
| Save a price | Workspace mutation | Validate and round the amount. An accepted offer cannot be repriced |
| Accept the price | Workspace mutation | Require an existing quote and explicit acceptance. Persist the result |
| Send an advisor turn | `POST /api/v1/voice/browser` | Route the request through CRM, jobs, dispatch and sales under the session |
| Transcribe microphone audio | `POST /api/v1/voice/transcribe` | Return text for review when configured. Allow keyboard entry as fallback |

[Workspace endpoint](src/app/api/v1/workspace/route.ts) · [Job transition rules](src/server/mission.ts) · [Advisor endpoints](src/modules/browser/index.ts)

## Shared state and concurrent edits

The hosted workspace scopes edits to a browser unless a valid director or dispatcher membership joins it to a session and epoch. Joined reads include advisor jobs. Saved workspace changes overlay the schedule unless a newer advisor version supersedes them. Switching roles in the interface demonstrates responsibilities and provides no authentication guarantee.

The [page](src/app/page.tsx#L83-L142) polls every five seconds, skips refreshes during writes and discards older responses. On write, the [route](src/app/api/v1/workspace/route.ts#L228-L358) locks the joined session row when present and takes a PostgreSQL transaction advisory lock per workspace. [Mission rules](src/server/mission.ts) compare the submitted previous record against current state, check technician availability and reject repeat acceptance. Joined writes batch entity changes and events in the same transaction as workspace persistence. Conflicts can return HTTP 409. Reload and review the latest record before retrying.

Outside public demo mode the workspace delegates to the [local terrain route](src/app/api/terrain/route.ts), which uses JSON files. It and the [private desk](src/app/api/desk/route.ts) require explicit enablement and loopback access. Public [API restrictions](src/server/http.ts#L77-L95) limit customer and job listings to demo records and block general search. Keep raw exports and local state out of deployment bundles.

## How the financial views differ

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
