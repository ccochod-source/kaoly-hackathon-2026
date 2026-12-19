# Brief commun des agents du plan v2

Tu participes à la rédaction du **plan de développement v2 de Brévan OS**. Ce plan remet en question le plan v1 de Clément (`implementation/`, hors `v2/`) et le complète. Tu travailles dans le worktree `C:/Users/oanse/orca/bo-plan`, branche `oansellem-dev/plan-v2`. N'utilise pas d'autre dossier.

## Contexte factuel

- **Kaoly Hackathon 2026**, samedi 19 décembre 2026, Paris. Build de 10 h à 17 h 30 (heure de Paris). Vérification de la soumission à 17 h, clôture BuilderBase à 17 h 30. **Il est environ 12 h et aucune ligne de code n'existe** : seuls la doc du plan v1 et le dataset sont présents.
- **Notation :** démo et preuve en ligne 35 pts, valeur business réelle 30 pts, créativité 25 pts, workflow IA et architecture 10 pts. Le détail est dans `docs/05-judging-and-scoring.md`.
- **Disqualification :** application uniquement en localhost, données codées en dur présentées comme réelles, projet préexistant, incapacité à expliquer son architecture. Des agents de vérification IA inspectent le dépôt et l'URL.
- **Cinq livrables BuilderBase :** nom d'équipe, dépôt GitHub public, URL front en ligne, lien de démo (vidéo), diagramme d'orchestration IA. Voir `docs/04-rules-and-submission.md` et `templates/`.
- **Équipe de deux humains :**
  - **Clément** (`ccochod-source`), équipe C, Codex sur Mac. Propriétaire de l'API OpenAI (seule API LLM autorisée), de Supabase et de Vercel.
  - **Le binôme**, équipe O, Claude Code sous Windows. Propriétaire de Twilio, d'ElevenLabs et d'un VPS OVH (SSH pas encore établi, moteur SQL inconnu).
  - API Anthropic et Mistral exclues, Mapbox exclu (MapLibre et OpenFreeMap à la place). Tu peux signaler qu'une de ces contraintes coûte cher, mais propose toujours une voie qui la respecte.
- **Coordination entre équipes :** issue GitHub épinglée `ccochod-source/kaoly-hackathon-2026#1`.

## Plan v1 à challenger

- `implementation/00-MASTER-PLAN.md` à `12-DEMO-SCENARIO.md`, plus `OVH.md`, `REUSE.md`, `shared/` (OpenAPI de 47 routes, `TYPES.md`, `EVENTS.md`, `DEPENDENCIES.md`), `integration/`, `account-clement/agents/C0-C7.md` et `account-collaborator/agents/O0-O7.md`.
- **Faiblesses déjà repérées** (à confirmer, nuancer ou contredire avec des preuves) :
  - le plan a environ 1 h de retard (le jalon de 11 h 45 n'est pas tenu) ;
  - 16 agents et 47 routes, c'est un niveau production pour 5 h de build restantes ;
  - le front, ce que le jury clique (35 pts), n'a ni spécification ni responsable dédié ;
  - le plan se contredit : il demande d'attendre le VPS avant le build et dit aussi que les branches O démarrent sans SSH ;
  - le VPS est très incertain ;
  - le plan veut garder le dépôt privé alors que la soumission exige un dépôt public ;
  - il ne prévoit ni vidéo de démo ni plan de répétition.

## Décisions de cadrage proposées (à challenger si tu as mieux, en le justifiant)

1. **Base de données :** Supabase dédié de Clément, dès maintenant. Le VPS OVH sort du chemin critique (option tardive au mieux).
2. **Hébergement :** Next.js (App Router, TypeScript) sur Vercel avec Supabase Postgres. Un seul dépôt, `/api/v1`.
3. **Parcours héros :** un restaurateur inconnu appelle (téléphone, micro ou texte), sa panne devient une mission P1, il reçoit un créneau réel tiré du planning, puis un devis calculé selon la grille, et il l'accepte. Le deuxième écran de la direction affiche la carte, la mission et l'impact. Le parcours marche à Paris et à Lyon.
4. **Paliers :**
   - **T0** indispensable, démontrable avant 14 h ;
   - **T1** important, avant 15 h 30 ;
   - **T2** bonus, coupé sans regret.
5. **Front :** démarre tout de suite, en parallèle, sur le contrat d'API. Les fixtures servent au développement et aux tests, jamais en production.
6. **Démo :** tourner une vidéo de 3 minutes. Fichiers de soumission (diagramme, README) prêts à 17 h.

## Règles de rédaction

- **Lis d'abord les skills du dépôt** utiles à ta section, dans `.agents/skills/*/SKILL.md` (domain-primer, data-explorer, cloud-deploy-fast, hackathon-demo-craft). Lis ensuite les sources que tu cites. Le dataset est dans `data/`, schéma dans `data/SCHEMA.json`, chargeur dans `examples/load_data.py` (lancer `python examples/load_data.py`, Python 3.13 disponible, Node 24).
- **Écris en français**, avec tous les accents. Garde les identifiants techniques dans leur forme d'origine.
- **Sois concret et actionnable :**
  - chemins de fichiers exacts, routes, schémas JSON, commandes, variables d'environnement (noms seuls) ;
  - pour chaque tâche : responsable (Clément, Codex agent X, binôme, Claude agent Y ou humain), durée estimée, dépendances, critère d'acceptation vérifiable.
- **Ne pas inventer :**
  - vérifie chaque chiffre en exécutant du code sur `data/`, et cite le fichier source ;
  - marque clairement *hypothèse* ce qui n'est pas vérifié ;
  - n'invente aucune capacité d'un fournisseur : si tu n'es pas sûr d'une fonctionnalité ElevenLabs, Twilio, Vercel ou Supabase, écris « à vérifier » avec le lien de doc.
- **Longueur :** dense, sans remplissage, environ 200 à 450 lignes. Tableaux et listes plutôt que prose.
- **Termine ta section** par « Ce qui change par rapport au v1 » et « Questions ouvertes ».
- **Interdits :**
  - ne modifier aucun fichier hors de ta cible ;
  - ne pas faire de commit, de push, ni de commentaire GitHub ;
  - ne pas appeler d'API payante ;
  - ne pas lire ni écrire de secret.

## Fichiers du plan v2 (pour les références croisées)

`implementation/v2/` :
- `00-PLAN-V2.md` (synthèse, écrite en dernier)
- `01-PRODUIT-DEMO-SCORE.md`
- `02-DONNEES-FAITS.md`
- `03-ARCHITECTURE-BACKEND.md`
- `04-FRONTEND.md`
- `05-VOIX-IA.md`
- `06-ORCHESTRATION-PLANNING.md`
- `07-CHALLENGE.md`
- `challenge/` (critiques)
