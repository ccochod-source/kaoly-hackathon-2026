# Brévan OS · Workflow IA et architecture

Ce document décrit comment l'équipe a construit Brévan OS avec des agents IA, puis comment le système tourne en ligne. Chaque SHA cité existe sur `origin` et se vérifie avec `git show <sha>`. Les horaires sont ceux des commits (date d'auteur). L'état décrit est celui du 19/12/2026 vers 14 h, heure de Paris.

**Deux équipes, deux outils.** L'équipe C (Clément) travaille avec Codex, d'abord sur Mac, puis sur le VPS OVH. L'équipe O (le binôme) travaille avec Claude Code (modèle Claude Opus 5.5) sous Windows, en lançant des sous-agents en parallèle. L'issue GitHub n° 1 sert de bus de coordination unique entre les deux équipes et tous leurs agents.

## 1. Workflow de construction

```mermaid
flowchart TD
    subgraph HUM["Humains · arbitrent, valident, saisissent les secrets"]
        CL["Clément · équipe C<br/>pilote Codex"]
        BI["Binôme · équipe O<br/>pilote Claude Code"]
    end

    BUS(["Issue GitHub n° 1 · bus de coordination<br/>messages LIVRÉ, BESOIN, DÉCISION, RAPPORT<br/>chaque message donne branche, SHA, tests et limites"])

    subgraph P0["0 · Plan v1 · Codex · main f637270 à f697fe4"]
        V1["16 agents prévus, C0 à C7 et O0 à O7<br/>contrat OpenAPI figé de 47 routes"]
    end

    subgraph P1["1 · Socle C avant la pause · Codex sur Mac"]
        C0["C0 · routeur typé, validation, health<br/>codex/c0-health 8b3022b"]
        C13["C1 sessions 77032ac · C2 import cee1250<br/>C3 devis 4c0fec0 · C7 tests HTTP b5b15f6"]
        C46["C4 finance gardé en local<br/>C5 et C6 non démarrés"]
    end

    subgraph P2["2 · Plan v2 · un seul plan retenu"]
        O6["6 sous-agents Claude Code en parallèle<br/>produit, données, backend, front, voix, orchestration<br/>oansellem-dev/plan-v2 · arrêtés en cours de route"]
        CX["Contre-proposition Codex<br/>codex/plan-v2 b054931"]
        QQ["Un seul tour de questions croisées<br/>11 questions de O, 4 questions de C"]
        PLAN["Plan unique codex.md<br/>codex/plan-v2 86a954e"]
        O6 -.->|plan O abandonné| QQ
        CX --> QQ --> PLAN
    end

    GO{{"Feu vert explicite de Clément · GO BUILD"}}

    subgraph P3C["3a · Build C · Codex sur le VPS OVH · 2 vCPU et 3 Gio, une compilation à la fois"]
        CB["Backend v2 · flow, jobs, sales, dispatch, data<br/>perf, voicebridge, importcheck, voicebackup, api-*<br/>codex/integration jusqu'à 9379b80"]
        CF["Front métier et cockpit c06deb7<br/>puis 4 rôles par 6 agents Codex<br/>Shell, Home, Dispatch, Mobile, Desk, Insights"]
    end

    subgraph P3O["3b · Build O · Claude Code, Claude Opus 5.5 · un worktree et une branche par agent"]
        OB["O-B · texte, micro, authenticateVoice<br/>codex/o-b-voice 7e9c2a2 · b94a630 · 850efad"]
        OTEL["O-TEL · agent ElevenLabs FR et EN, guide Twilio<br/>11a65ff · 26e54d2"]
        OQA["O-QA · environ 140 requêtes sur l'URL en ligne<br/>rapport classé : B1-B2, I1-I8, C1-C5"]
        OFIX["Corrections · O-UI 9b8654f<br/>O-B intake 52a7d7d · O-LIVE 92ce447"]
        OREV["O-DÉMO storyboard · O-JURY audit<br/>O-PUB revue avant publication · O-DIAG ce document"]
        OQA --> OFIX
    end

    subgraph P4["4 · Intégration et preuve · C seul intègre, aucun push sur main"]
        INT["codex/integration<br/>O-B 7e9c2a2, 47090ee et b94a630 fusionnés"]
        FR["codex/four-roles 4c30586<br/>repris : 2ccb234, 8cb73f5, 1c82978"]
        TST["tsc, node --test, next build<br/>C7 · parcours HTTP Paris et Lyon sur PostgreSQL 16"]
        DEP["VPS OVH · nginx, PostgreSQL 16 dédié<br/>API publique, révision 9379b80"]
        INT --> TST --> DEP
        INT --> FR
    end

    CL --> V1 --> C0 --> C13 --> C46
    BI --> O6
    CL --> CX
    PLAN --> GO
    CL --> GO
    GO --> CB
    GO --> CF
    GO --> OB
    OB --> OTEL
    CB --> INT
    OB --> INT
    CF --> FR
    OFIX --> FR
    DEP --> OQA
    P2 -.- BUS
    P3C -.- BUS
    P3O -.- BUS
    P4 -.- BUS
```

**Règles qui ont rendu le parallèle possible**
- **Un agent, une branche, un périmètre de fichiers.** O-B ne touche que `src/modules/browser/` et `src/modules/voice/`, O-UI que `src/app/Advisor.*`, O-LIVE n'ajoute que trois fichiers nouveaux. Les fusions se font donc sans conflit, ce que vérifie `git merge-tree`.
- **Un seul intégrateur.** C relit et intègre les SHA annoncés dans l'issue, dans un ordre fixe : contrat partagé, données, parcours, voix, tests.
- **Un seul tour de questions.** Après la phase de plan, chaque équipe a posé toutes ses questions en un bloc, puis le build a démarré sur le seul `codex.md` à `86a954e`, sans échéances internes : seules les preuves font avancer.

## 2. Architecture d'exécution

```mermaid
flowchart LR
    subgraph USR["Utilisateurs"]
        ADV["Conseiller · vue Appels<br/>texte ou micro"]
        DIR["Direction · cockpit en direct<br/>dans un autre navigateur"]
        CALL["Appelant · téléphone"]
    end

    subgraph OVH["VPS OVH · compte et dossier dédiés, services existants intacts"]
        NGX["nginx · HTTPS par tunnel<br/>expose seulement /api/v1"]
        subgraph NXT["Next.js 16 · App Router · TypeScript"]
            FRONT["Front 4 rôles · Advisor, LiveDirector, Geo<br/>intégré en local, pas encore servi"]
            API["Routeur /api/v1 · schémas Ajv en entrée et en sortie<br/>rôles, Idempotency-Key, contrôle Origin"]
            ORCH["Orchestrateur O-B · voice/browser, voice/transcribe<br/>repli regex et dictionnaire des communes"]
            RULES["Règles déterministes<br/>jobs.qualify · priorité P1, P2, P3<br/>dispatch · disponibilité du planning, réservation atomique<br/>sales · grille tarifaire, contrat, brut, couverture, net HT<br/>orders · seulement après l'accord du conseiller"]
            VT["POST voice/tool<br/>401 : adaptateur pas encore branché"]
            LOC["Routes locales /api/terrain et /api/desk<br/>tournée, dispatch, exports · .terrain-state.json<br/>403 hors localhost · second store, non relié à PostgreSQL"]
        end
        PG[("PostgreSQL 16 dédié<br/>sessions, journal d'événements<br/>réservations, données importées")]
    end

    DATA["data/ · 20 fichiers Brévane<br/>etl/import_data.py, révision tracée"]

    subgraph AI["OpenAI · seul modèle appelé par le serveur"]
        OAIX["Chat completions<br/>ville et symptômes, rien d'autre"]
        OAIT["Audio transcriptions<br/>dictée du conseiller"]
    end

    subgraph TEL["Téléphonie · non raccordée"]
        TW["Twilio · numéro<br/>pas encore importé"]
        EL["ElevenLabs Agents · FR et EN<br/>LLM gemini-3.5-flash<br/>outils brevan_pair, brevan_turn"]
    end

    MAP["Carte · MapLibre et OpenFreeMap<br/>OSRM public au clic"]

    ADV --> NGX
    DIR -.-> NGX
    NGX --> API
    API --> ORCH
    ORCH -->|ctx.invoke| RULES
    RULES --> PG
    API --> PG
    DATA --> PG
    ORCH -->|si configuré| OAIX
    ORCH --> OAIT
    CALL -.-> TW
    TW -.-> EL
    EL -.->|webhook et secret en en-tête| VT
    FRONT -.->|Appels, Direction| API
    FRONT -.->|Dispatch, Technicien, Desk| LOC
    FRONT -.-> MAP

    classDef enligne stroke:#2e7d32,stroke-width:2px
    classDef local stroke:#1565c0,stroke-width:2px,stroke-dasharray:4 3
    classDef encours stroke:#e65100,stroke-width:2px,stroke-dasharray:6 4
    class NGX,API,ORCH,RULES,PG,OAIT enligne
    class FRONT,DIR,MAP,LOC local
    class VT,TW,EL,CALL encours
```

Légende : trait vert plein, en ligne et vérifié (`GET /api/v1/health` renvoie `db: true`, révision `9379b80`) ; trait bleu pointillé, intégré et testé en local sur `codex/four-roles` ; trait orange pointillé, en cours, aucun appel réel passé.

**Parcours vérifié en ligne (rapport O-QA, révision `9379b80`).** Le conseiller décrit la panne. L'orchestrateur crée le client de démonstration, puis la mission (P1 pour une perte de froid avec marchandise exposée) et le devis : 155 € HT pour 1 h à Lyon, 171 € HT à Paris, sources `grille_tarifaire_2026.md` et `conditions_contrats_2026.md`. Il propose ensuite les créneaux réels du planning. Après l'accord du conseiller sur le créneau, puis sur le devis, il crée une seule commande. Deux confirmations simultanées du même créneau donnent un 200 et un 409.

## 3. Agents et livraisons

Seuls figurent des SHA présents sur `origin`. Une flèche indique le SHA repris par C lors de l'intégration.

### Équipe O · Claude Code, Claude Opus 5.5, sous-agents en parallèle

| Agent | Outil et modèle | Mission | Branche | SHA livré |
|---|---|---|---|---|
| Plan v2 × 6 | Claude Code, Opus 5.5 | Contester le plan v1 : produit et score, données vérifiées, backend, front, voix et IA, orchestration | `oansellem-dev/plan-v2` | Aucun : arrêtés en cours de route. Le brief commun est `9943371`, et le plan retenu est celui de Codex (`86a954e`). |
| O-B | Claude Code, Opus 5.5 | Orchestrateur texte `voice/browser`, micro `voice/transcribe`, `authenticateVoice` et `voice/tool`, guide du téléphone | `codex/o-b-voice` | `7e9c2a2`, `47090ee` (texte), `b94a630` (micro), `b71f340` et `30277a2` (adaptateur), `850efad` (guide). Les trois premiers sont fusionnés dans `codex/integration`. |
| O-TEL | Claude Code, Opus 5.5, ElevenLabs Agents | Agent vocal FR et EN avec deux outils webhook, import du numéro Twilio, pairage par code à 6 chiffres | `codex/o-b-voice` | `11a65ff`, `26e54d2` (documentation). Agent créé et testé avec des outils simulés (2 sur 2). Numéro pas encore branché. |
| O-QA | Claude Code, Opus 5.5 | Tester la démo en ligne par HTTP (Paris, Lyon, refus, rejeu, concurrence, sécurité), puis rédiger un rapport classé | — | Aucun commit : rapport publié dans l'issue n° 1 |
| O-DÉMO | Claude Code, Opus 5.5 | Storyboard de la vidéo de 3 min et préparation du Q&A | — | Aucun commit |
| O-UI | Claude Code, Opus 5.5 | Vue conseiller : choix de la fiche, références et dates lisibles, FR et EN, deux villes (I2, I6, I8, C3) | `codex/o-advisor-ui` | `9b8654f` → `8cb73f5` |
| O-B intake | Claude Code, Opus 5.5 | Demander si des marchandises sont exposées avant de qualifier une perte de froid (I3), relayer les questions du diagnostic | `codex/o-b-intake-fix` | `52a7d7d` → `2ccb234` |
| O-LIVE | Claude Code, Opus 5.5 | Cockpit direction en direct : code de session et fil `GET events` (B2) | `codex/o-live-director` | `92ce447` → `1c82978` |
| O-JURY | Claude Code, Opus 5.5 | Audit en lecture seule du dépôt (`4c30586`) et de l'URL en ligne selon la grille du jury, avec 13 chiffres recalculés depuis `data/` | — | Aucun commit : audit publié dans l'issue n° 1 |
| O-PUB | Claude Code, Opus 5.5 | Revue avant publication : secrets, données privées, liens | — | Aucun commit à ce stade |
| O-DIAG | Claude Code, Opus 5.5 | Ce document | `codex/o-readme-diagram` | Commit de ce fichier, SHA annoncé dans l'issue n° 1 |

### Équipe C · Codex (information relevée dans les commits et l'issue uniquement)

| Agent ou flux | Outil | Mission | Branche | SHA livré |
|---|---|---|---|---|
| Plan v1 | Codex | Plan v1 avec 16 agents, contrat de 47 routes, passation OVH | `main` | `f637270` à `f697fe4` |
| C0 | Codex sur Mac | API typée, registre généré depuis la spécification, validation, health | `codex/c0-health` | `6a9878d`, `8b3022b` |
| C1 | Codex sur Mac | Sessions PostgreSQL transactionnelles, overlays par session, journal d'événements | intégré dans `codex/integration` | `77032ac` (fusion `842ac25`) |
| C2 | Codex sur Mac | Normalisation des 20 flux de référence, CRM par session | intégré dans `codex/integration` | `cee1250` (fusion `60f69af`) |
| C3 | Codex sur Mac | Devis versionnés, commande, suivi restreint | intégré dans `codex/integration` | `4c0fec0` (fusion `852bf8e`) |
| C7 | Codex sur Mac | Sessions et parcours commercial vérifiés par HTTP, Paris et Lyon | `codex/integration` | `b5b15f6` |
| C4, C5, C6 | Codex | Finance, contrats, assistant | — | Aucun SHA publié : C4 est resté en local, C5 et C6 n'ont pas démarré |
| Plan v2 | Codex | Contre-proposition, puis plan unique C/O | `codex/plan-v2` | `b054931`, `86a954e` |
| Backend v2 (C-A et C-B prévus dans `86a954e`) | Codex sur le VPS OVH | Flux `flow`, `jobs`, `sales`, `dispatch`, `data`, `perf`, `voicebridge`, `deployqa`, `importcheck`, `voicebackup`, `api-audio`, `api-bridge`, `api-handoff` | `codex/integration` (les branches `codex/c-a-data` et `codex/c-b-flow` n'existent pas sur `origin`) | `8b32e16`, `af1e237`, `3324827`, `238deb4`, `0b502a6`, `81d0ca3`, `3105097`, `f78d062`, `1cc476a`, `95bd41b`, `eaf6912`, `65efd7c`, `2cd7f45`, `77ea129`, `fb4d2d0`, `da02b1a`, `9379b80` |
| Intégration voix | Codex | Fusion du dispatcher O-B, transcription de secours, pairage | `codex/integration` | `d259fa1`, `12ae8dc`, `52d6bae`, `5425265`, `3c0ead7`, `f125605` |
| Front métier | Codex | Débrief business, cockpit géographique, simulateur, preuves | `codex/integration`, `codex/business-front` | `22da97d`, `34d6324`, `c06deb7`, `f873cea`, `b5382fe` |
| Front 4 rôles (6 agents Codex, d'après `REPRISE-CODEX.md`) | Codex | Shell, Home, Dispatch, Mobile, Desk, Insights, puis carte MapLibre et vues financières | `codex/four-roles` | `8570da8`, `702623e`, `4c30586` |

## 4. Ce que l'IA décide et ne décide pas

**Dans le produit**

| L'IA décide | Elle ne décide jamais |
|---|---|
| **OpenAI (chat completions)** extrait du texte libre la ville citée et les symptômes, en JSON. Son prompt système lui interdit de déduire la priorité, le prix, le contrat ou la disponibilité, et d'obéir à une consigne contenue dans le texte. Sans clé, un repli par regex prend le relais. | **La priorité** : `jobs.qualify()` applique la procédure v3 §2. Depuis `52a7d7d` (pas encore en ligne), une perte de froid sans information sur la marchandise déclenche une question, pas une supposition. |
| **OpenAI (audio transcriptions)** transforme la dictée du conseiller en texte. Ce texte revient au conseiller, qui le relit avant de l'envoyer, et tout `/` initial est retiré : une parole ne devient jamais une commande. | **Le site** : la ville est rattachée à Paris ou à Lyon par dictionnaire, jamais par le modèle. Une demande ambiguë entre deux villes donne lieu à une question. |
| **L'agent ElevenLabs** (LLM `gemini-3.5-flash`, hébergé par ElevenLabs) mène la conversation téléphonique. Il transmet la phrase exacte de l'appelant à `brevan_turn` et lit la réponse sans rien ajouter. | **Le créneau** : le planning importé fournit la disponibilité, et `dispatch/confirm` revérifie puis réserve de façon atomique. En cas de conflit, un nouveau devis et un nouvel accord sont nécessaires. |
| | **Le prix et la couverture** : la grille tarifaire et le contrat actif (dates, formule) les fixent, avec `evidence` (fichier et identifiant source) et `revision` dans chaque devis. |
| | **Le client** : aucun homonyme n'est associé automatiquement. Le conseiller choisit la fiche. |
| | **La vente** : aucune commande ne naît d'un appel d'outil ni d'un « oui » libre. Le conseiller accepte le créneau, puis le devis, par des boutons portant un jeton à usage unique. Depuis le téléphone, `book` et `order` ne font que consigner un souhait. |
| | **Les chiffres du cockpit** : `scripts/business.py` les calcule hors ligne depuis `data/`, de façon reproductible (O-QA et O-JURY obtiennent un `business.json` identique). |

**Pendant la construction.** Les agents ont écrit le code, les tests et la documentation. Les humains ont choisi le plan, donné le feu vert du build, fixé les règles du VPS (plafond de ressources, service existant hors périmètre), saisi eux-mêmes les secrets hors de GitHub et du chat, et C seul a fusionné. Les hallucinations se sont fait attraper par trois boucles : les tests (`tsc`, `node --test`, schémas Ajv appliqués aussi aux appels imbriqués), les parcours HTTP de C7, et la QA en ligne d'O-QA. O-B a par exemple vérifié dans la documentation officielle qu'ElevenLabs ne fournit ni identifiant d'invocation ni signature HMAC pour les outils webhook. D'où un `eventId` calculé par empreinte du tour et un secret passé en en-tête.

## 5. Limites connues

1. **Front pas encore servi en ligne (B1).** La racine de l'URL publique redirige vers `health`. L'URL actuelle vient d'un tunnel temporaire, et une URL stable reste à fournir.
2. **Cockpit en direct (B2) testé en local seulement.** Il est intégré dans `codex/four-roles` à `4c30586`, mais pas encore en ligne. La direction et le conseiller doivent utiliser deux navigateurs, car ils partagent le cookie de session.
3. **Téléphone non raccordé (retiré de la démo, pas de numéro).** `POST voice/tool` répond toujours 401 dans le routeur : l'adaptateur `850efad` n'est pas branché. Le numéro Twilio n'est pas importé, et aucun appel réel n'a été passé. Le pairage par code à 6 chiffres est validé, mais les regex de `phone-adapter.ts` et `voice-bridge.ts` restent à modifier.
4. **Un LLM non OpenAI dans la boucle vocale.** L'agent ElevenLabs utilise `gemini-3.5-flash`, alors que l'équipe avait retenu OpenAI comme seul fournisseur de modèle. Son rôle se limite à relayer la parole, et il ne décide de rien (section 4).
5. **Démo publique limitée aux données de démonstration.** Les clients existants du CRM et leurs contrats ne sont pas accessibles en ligne (I1), donc la couverture vaut toujours 0 € dans la démo publique. Les routes locales `terrain` et `desk`, ainsi que les exports, ne sont pas publiées.
6. **Défauts encore ouverts côté API.** Pas de nouveau code de session après un reset (I4). Des erreurs génériques sans motif métier (I5). Un technicien affiché `T-xx`, sans lien avec les matricules `E0xx` de `data/rh/salaries.csv`. `sessions/join` sans `locale`, et des textes serveur en FR seulement. La majoration de 50 % du samedi n'est pas appliquée.
7. **Extraction de secours limitée.** Le repli regex ne reconnaît que les communes des deux CRM et les codes postaux 75, 77, 78, 91 à 95 et 69.
8. **Tests navigateur partiels.** L'extension Chrome a échoué, et les rendus ont été vérifiés dans Chromium headless sur `next dev` ou `next start`.
9. **Deux stores dans le front 4 rôles.** Les vues Appels et Direction écrivent dans `/api/v1`, donc dans PostgreSQL. Dispatch, Technicien et Desk passent par les routes locales `/api/terrain` et `/api/desk` et le fichier `.terrain-state.json`. Une mission créée par le conseiller n'arrive donc pas dans la tournée : « appel, tournée, rapport » n'est pas encore un flux unique.
10. **Révision en ligne en retard sur le dépôt.** L'API publique tourne en `9379b80`, alors que le front et les corrections d'O-B intake sont intégrés à `4c30586`. Par exemple, la question sur la marchandise exposée (I3) n'existe pas encore en ligne.
11. **Chiffres hors ligne pas toujours signalés.** D'après l'audit O-JURY, `Home.tsx` et `Insights.tsx` affichent des agrégats de `business.json` sans mention « hors ligne », et Insights présente un chiffre d'affaires de base comme un gain.
12. **Attribution incomplète côté C.** Les commits du backend v2 portent des noms de flux, pas d'agent. Les branches C-A et C-B prévues n'existent pas sur `origin`, et le modèle Codex utilisé n'apparaît dans aucun commit.
