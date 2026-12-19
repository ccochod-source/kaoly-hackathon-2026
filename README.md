# Brévan OS

[Ouvrir la démonstration publique](https://brevan-kaoly-cc26.vercel.app) · [Sources d’inspiration et propositions](docs/veille-kaoly.md)

Sélectionnez Client puis Nouvelle demande. Utilisez des informations fictives. Dans Collaborateur, affectez la mission. Dans Technicien, ouvrez la mission et renseignez le compte rendu. Dans Dirigeant, préparez un devis puis revenez dans Client pour le valider. Le planning anonymisé de Paris et Lyon vient de PostgreSQL. Les changements de démonstration expirent après 24 h. Le tunnel HTTPS est temporaire.

## AI Agent Orchestration Chart

```mermaid
flowchart TD
  H[Binôme humain · choix métier et validation] --> C[Codex · intégration]
  H --> O[Équipe O · conseiller et voix]
  C --> A[Agent préparation terrain]
  C --> B[Agent encaissements]
  C --> D[Agent tournée]
  C --> E[Agent courriels]
  C --> F[Agent mobile]
  C --> G[Agent interface]
  A & B & D & E & F & G --> Q[Contrôles TypeScript, tests et parcours Chromium]
  O --> Q
  Q --> P[Démo OVH · PostgreSQL isolé]
  P --> J[Décision humaine · affectation, rapport et devis]
```

Le conseiller web utilise les sessions de démonstration. La téléphonie externe reste à valider. Les rapprochements détaillés de stocks et les preuves financières sont réservés au mode privé. Pour celui-ci, exécuter aussi `python3 scripts/readiness.py` et `python3 scripts/cashqueue.py` après la préparation des fichiers terrain et bureau. Appliquer la migration 006 dans la base de démo avec le rôle propriétaire des tables de session.

## Documentation initiale du hackathon

> **Brévan OS** · [Débrief business et conducteur des slides](DEBRIEF-BUSINESS.md) · Lire avant toute mise à jour du pitch ou des projections.

# Kaoly Hackathon — Paris 2026

> **⭐ Star this repo & clone it right now to get started:**
> ```bash
> git clone https://github.com/abhinxx/kaoly-hackathon-2026.git
> cd kaoly-hackathon-2026
> ```
> **Please star this repository** so it stays pinned at the top of your GitHub, then **clone or fork it** as your team's workspace. All instructions, AI agent skills, English memos/interviews, and the full Brévane dataset (`data/`) are included right inside.

> **Don't patch Brévane. Build Brévane 2.0.**
>
> One messy 150-person French refrigeration company. Two years of operational chaos + a live upcoming schedule (Dec 1–5). Teams of 2 build from **`10:00` to `17:30 GMT+1`** to rebuild how a traditional European SMB runs, service for service.

> **The Human North Star:** *"Picture a French technician who does not speak English and barely uses a computer, driving a van to fix commercial fridges. How do you build Version 2 of this company specifically for them?"*

---

## Step-by-Step Reading Order (Start Here)

New to Kaoly and Brévane? Follow this exact order from top to bottom (takes under 5 minutes):

| Step | Open This File | What You Will Learn |
|---:|---|---|
| **1** | [`docs/01-context-and-mission.md`](./docs/01-context-and-mission.md) | Who Kaoly is, Brévane's Paris vs. Lyon split, and the court safeguard rule (**no hiring, no firing**). |
| **2** | [`docs/02-what-you-can-build.md`](./docs/02-what-you-can-build.md) | **No tracks, no boxes.** Build anything for Brévane 2.0 or Kaoly; live external APIs are unlocked. |
| **3** | [`data/context-en/documents/procedure_sauvegarde_2026-10.md`](./data/context-en/documents/procedure_sauvegarde_2026-10.md) | Read the English company memos & 15 staff interviews in [`data/context-en/`](./data/context-en/) first (zero French barrier). |
| **4** | [`docs/03-data-room-guide.md`](./docs/03-data-room-guide.md) & [`data/SCHEMA.json`](./data/SCHEMA.json) | Exact map of all 20 raw French CSV/JSONL files, delimiters, French-to-English columns, and join keys. |
| **5** | [`docs/04-rules-and-submission.md`](./docs/04-rules-and-submission.md) | Hard **online deployment rule (no localhost!)**, 5 BuilderBase submission items, and AI Orchestration Chart rules. |
| **6** | [`docs/05-judging-and-scoring.md`](./docs/05-judging-and-scoring.md) & [`docs/06-resources-and-logistics.md`](./docs/06-resources-and-logistics.md) | How the AI verifier + human judges grade (`35 / 30 / 25 / 10`), schedule, prizes, and cloud hosting tips. |

---

## What Each Folder Contains

| Path | What Is Inside |
|---|---|
| [`docs/`](./docs/01-context-and-mission.md) | 6 short English onboarding guides (`01` to `06`). |
| [`data/`](./data/README.md) | **Hybrid Data Room:** 20 raw French CSV & JSONL company exports (incl. active Dec 1–5 schedule) + machine-readable [`data/SCHEMA.json`](./data/SCHEMA.json) + full English copies of all 13 memos & 15 interviews in `data/context-en/`. |
| [`.agents/skills/`](./.agents/skills/brevane-domain-primer/SKILL.md) | 4 plug-and-play `SKILL.md` packs for AI coding agents (`brevane-domain-primer`, `brevane-data-explorer`, `cloud-deploy-fast`, `hackathon-demo-craft`). |
| [`examples/load_data.py`](./examples/load_data.py) | Working zero-spoiler Python loader that handles Paris `,` CSVs, Lyon `;` + UTF-8 BOM CSVs, French comma decimals, and JSONL streams cleanly. |
| [`scripts/check_submission.py`](./scripts/check_submission.py) | Pre-17:30 self-check verifying your hosted URL is live (not localhost) and your `README.md` has every required link & diagram. |
| [`templates/`](./templates/CASE-STUDY-TEMPLATE.md) | Copy-and-fill submission `README.md` template + AI Agent Orchestration Chart examples. |

---

## Fast AI Coding Agent Guide (Claude Code · Cursor · Codex · Antigravity)

This repository is built so your coding agent catches on in **under 30 seconds** right after `git clone`:

1. **Auto-loaded instructions:** [`AGENTS.md`](./AGENTS.md) and [`CLAUDE.md`](./CLAUDE.md) sit right in the repo root, and all 4 skills live in `.agents/skills/`.
2. **Optional 1-command mirror** (if your harness looks inside `.claude/skills/` or `.gemini/skills/`):
   ```bash
   mkdir -p .claude/skills .gemini/skills && cp -R .agents/skills/* .claude/skills/ && cp -R .agents/skills/* .gemini/skills/
   ```
3. **First command to give your agent:**
   > *"Read `AGENTS.md` and `data/SCHEMA.json`, run `python3 examples/load_data.py` to verify data loading, skim `data/context-en/`, and help us pick one high-leverage Brévane 2.0 product we can deploy live to the cloud within Hour 2."*

---

## Event Snapshot & 5 Submission Items (Submission Closes at `17:30 GMT+1`)

- **When & Where:** Saturday, **19 December 2026** · `09:00–21:00 GMT+1` (Build: `10:00–17:30`) · **Albert School**, 18 Rue de Paradis, 75010 Paris ([Luma](https://luma.com/2iwa7ioo))
- **Format & Prizes:** Teams of 2 · 1 Open Arena · **1st:** Flights to San Francisco (team) · **2nd:** Mac mini each · **3rd:** €300 cash each
- **Hard Rule #1 (Online Only):** Judges never clone repos to run `npm run dev` or local Python servers. **Localhost-only apps are disqualified.**
- **Submit 5 items on [BuilderBase](https://builderbase.com/event/kaoly-hackathon) before `17:30 GMT+1`:**
  1. **Team Name**
  2. **Public GitHub Repo URL** (your fork/repo with live URL, demo link, and chart in `README.md`)
  3. **Live Frontend / Hosted App URL** (1-click testable online, no login wall)
  4. **Demo Link** (any format: screen video, AI video, screenshots, slides, or interactive walkthrough)
  5. **AI Agent Orchestration Chart** (visual Mermaid/SVG/PNG showing how you researched, built, and orchestrated AI — uploaded on BuilderBase + embedded in GitHub)

---

*100% synthetic data: Brévane Froid & Cuisine and every person, company, SIRET, phone number, and email inside `data/` are fictional. Never contact anyone listed in the data.*

## Brévan OS · API v1
Node 24+, npm ci --ignore-scripts, npm run lint (TypeScript strict), npm test, npm run build puis npm start.
Next.js et React (MIT), node-postgres (MIT), Ajv et ajv-formats (MIT).
Le registre est régénéré avant chaque commande depuis le contrat OpenAPI et les modules présents.
GET customers reprend le schéma de GET search conformément à C2.
GET /api/v1/health indique db=false sans base et expose BUILD_REVISION si définie.
Configurer DATABASE_URL côté serveur uniquement après migration. Aucun fournisseur activé par défaut.
Les POST JSON exigent Idempotency-Key stable par intention. Taille maximale de 256 Kio.
Les routes absentes renvoient 503. Le client TypeScript se trouve dans src/lib/bo/client.ts.

### Démo locale Terrain et Dispatch

Depuis la racine, exécuter `npm ci`, puis `python3 scripts/terrain.py`, `python3 scripts/desk.py`, `npm run build` et `TERRAIN_DEMO=1 npm start -- --hostname 127.0.0.1 --port 47658` sous macOS ou Linux.
Les 190 missions sont extraites localement. Un seul serveur partage les mises à jour toutes les cinq secondes entre onglets. Les changements sont enregistrés dans .terrain-state.json, séparément des exports et des indicateurs historiques. Pour rejouer la démo, arrêter le serveur et renommer ce fichier. Garder cette démo sans authentification sur la boucle locale, sans tunnel. Les affectations vérifient le planning et le créneau, les habilitations restent à vérifier par le responsable.

Le lien Vercel redirige vers le tunnel de démonstration temporaire. Mettre à jour la redirection si le tunnel change. Les archives de contrats et la couverture individuelle restent privées. Le conseiller et le suivi en direct proposent le français et l’anglais. Les autres écrans métier sont en français.
