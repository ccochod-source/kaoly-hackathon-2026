# BREVAN OS

**[Open the live app](https://brevan-os-cc26.vercel.app)** · [Watch the demo video](https://brevan-pitch-cc26.vercel.app/demo.mp4) · [Play the full pitch](https://brevan-pitch-cc26.vercel.app) · [Architecture](ARCHITECTURE.md)

**Kaoly Hackathon 2026** · [ccochod-source](https://github.com/ccochod-source) and [oansellem-dev](https://github.com/oansellem-dev)

*From call to booked repair.* No login required. Choose **Client** to start.

BREVAN OS helps refrigeration teams win more work and collect outstanding bills with the same 150 employees. Dispatch assigns the repair, the technician’s report reaches the office as soon as it is saved, and the customer can accept the price online. Finance can also see which overdue bills need a closer look.

In the year-one scenario, six extra wins per 100 late offers would mean **€1.16M in additional sales and €229,695 after estimated project costs**. The finance view separately flags **€667,758 in overdue invoices** for staff to review and follow up. [Business assumptions and evidence](ARCHITECTURE.md#what-the-business-can-gain)

[Follow a repair through the application](ARCHITECTURE.md#how-a-repair-moves-through-the-business) · [Browse all 23 views](pitch/front-tour.md)

## Where a week disappears

Three sales assistants prepare quotes for Paris and Lyon. [One assistant](data/context-en/entretiens/13_adv_devis.md) sometimes discovers a technician’s handwritten request a week later and estimates spending an hour a day answering customers chasing prices. With staffing fixed at 150, we focused on the moment fieldwork becomes a sales opportunity.

## Follow one Lyon repair

Switch roles in the same browser. The video translates the French interface into English.

1. **Client** → **Nouvelle demande**. Use fictional details and enter “La chambre froide du restaurant ne refroidit plus.” Select **Envoyer la demande**.
2. **Collaborateur** → **Interventions**. Find the restaurant, choose an available technician and click **Affecter**.
3. **Technicien**. Open the job and advance to the visit. In **Compte rendu**, type or dictate “Froid rétabli. Thermostat à remplacer.” Confirm the report and finish the visit.
4. **Dirigeant** → **Devis**. Find the same job, enter the illustrative €450 price and select **Enregistrer le devis**.
5. **Client** → **Suivi**. Open **Voir le devis**, then **Accepter le devis**. Refresh and check for **Devis accepté**. This records approval. Payment remains a separate step.

## What the exports show

All [20 exports](data/SCHEMA.json) are synthetic. We compared [quotes](data/commerce/devis.csv) requested and sent from November 2025 through October 2026, counting acceptances through November 2026.

| Time to send | Accepted | Rate |
|---|---|---|
| Within three days | 274 of 660 | 41.5% |
| Longer | 542 of 1,756 | 30.9% |

Complexity and customer mix could explain part of the gap. Timing alone cannot establish causation.

## What a pilot must prove

A lift of six percentage points among late quotes would mean about **105 additional wins**. If crews complete them without displacing work, at €11,036 per job excluding VAT and 25% contribution margin, €1,158,780 in sales leaves **€229,695 after a proposed €60,000 annual budget**. Break-even takes 22 jobs. Zero lift costs €60,000.

Randomize faster handling within branch and deal size. Compare acceptance after 45 days and monitor delivered margins and urgent response times before extending the workflow to other service firms.

## Inside the product

![How BREVAN OS runs](docs/visuals/runtime.png)

The advisor asks about risks, checks customer records and presents booking choices. Dispatch and pricing run in TypeScript. An operator must confirm the appointment and record customer approval. Live telephone calls still require validation.

## Try it locally

Use Node 24 and Python 3.10+ from the repository root. The following starts the local file-backed workflow on macOS or Linux. [Windows instructions](FRONTEND-HANDOFF.md) are available separately.

```sh
npm ci
python3 scripts/terrain.py
python3 scripts/desk.py
TERRAIN_DEMO=1 npm run dev -- --hostname 127.0.0.1
```

Run `python3 pitch/case.py` for the [sales analysis](pitch/case.py). See [architecture and tests](ARCHITECTURE.md) for database checks, the voice path and failure cases. Type checking and build passed. The test run recorded 67 passes and three skips.

## Hackathon submission chart

![AI Agent Orchestration Chart](docs/visuals/agents.png)

[Download the BuilderBase chart](docs/visuals/agents.png)

## Sources and credits

The [Kaoly starter](https://github.com/abhinxx/kaoly-hackathon-2026) supplied synthetic data and the brief. See the [original handbook](https://github.com/abhinxx/kaoly-hackathon-2026#readme) and [inspiration log](docs/veille-kaoly.md).

[Vercel](deploy/VERCEL.md) serves the Next.js export and API gateway. A temporary Cloudflare tunnel connects to the OVH backend and PostgreSQL. The UI uses React and Lucide. MapLibre renders OpenFreeMap tiles using OpenStreetMap data. OSRM estimates routes without traffic. OpenAI supports optional transcription and extraction. ElevenLabs provides the browser conversation SDK.
