# Claude Code Instructions — Kaoly Hackathon 2026

**Avant tout lancement ou reprise**, lire le [message de coordination C/O](implementation/COORDINATION-C.md) et répondre dans le fil du binôme. Attendre la validation commune du plan. Cette consigne prime sur les instructions de démarrage ci-dessous.

**Lire en premier [le relais OVH et les consignes des deux équipes](implementation/OVH.md).** PostgreSQL sur OVH est la cible sous réserve de vérification. Attendre la confirmation de connexion au VPS avant le build. Voir [les comptes du binôme](implementation/08-ENVIRONMENT.md). Consulter [les composants à réutiliser](implementation/REUSE.md) avant de choisir les dépendances.

Follow all instructions in [`AGENTS.md`](./AGENTS.md) and load the 4 skills inside `.agents/skills/` (or copy them to `.claude/skills/` if needed):
- `.agents/skills/brevane-domain-primer/SKILL.md`
- `.agents/skills/brevane-data-explorer/SKILL.md`
- `.agents/skills/cloud-deploy-fast/SKILL.md`
- `.agents/skills/hackathon-demo-craft/SKILL.md`

Start by reading `data/SCHEMA.json`, skimming `data/context-en/`, and running `python3 examples/load_data.py`. Never ship localhost-only apps, hardcoded fake Brévane outputs, or dead buttons.
