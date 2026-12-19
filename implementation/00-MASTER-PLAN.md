# Brévan OS · 19 décembre 2026 · Paris

Consulter [les comptes du binôme](08-ENVIRONMENT.md). Le binôme gère Twilio, ElevenLabs et le VPS OVH. Clément gère OpenAI, Supabase et Vercel. Utiliser uniquement l’API OpenAI de Clément pour les appels aux modèles de langage et le relais API de Codex. Claude Code reste l’outil du binôme. Exclure les API Anthropic et Mistral ainsi que Mapbox. Utiliser MapLibre et OpenFreeMap.

**Lire en premier [le relais OVH et les consignes des deux équipes](OVH.md).** PostgreSQL sur OVH est la cible sous réserve de vérification. Attendre la confirmation de connexion au VPS avant de commencer le build. Consulter [les composants à réutiliser](REUSE.md) avant de choisir les dépendances.

Objectif à 15 h : depuis une URL hébergée, un restaurateur inconnu déclare une panne en français ou anglais, vérifie le créneau et accepte une offre de démonstration. La direction voit la mission et son impact sur un deuxième écran. Le même test fonctionne à Lyon et à Paris. Le front et la présentation appartiennent aux deux humains.

## Démarrage en binôme

1. Clément ouvre [son prompt Codex](account-clement/MASTER-PROMPT.md). Le binôme ouvre [son prompt Claude Code](account-collaborator/MASTER-PROMPT.md). Copier chacun le texte dans le compte prévu, à la racine du même dépôt synchronisé. Vérifier [les accès](08-ENVIRONMENT.md).
2. Clément coordonne Git, données, API et mise en ligne. Choisir VPS PostgreSQL si prêt ou Supabase selon 08-ENVIRONMENT. Le binôme coordonne voix, carte et terrain. Chacun possède ses quatre premières branches. [Matrice des 16 fiches](shared/DEPENDENCIES.md) · [commandes Git](09-GIT-WORKFLOW.md).
3. Démarrer les fonctions métier en parallèle. Le squelette partagé et la persistance passent en premier. Partager SHA du socle, URL et état des accès, jamais les secrets. Les agents traitent les extensions seulement après le parcours minimal.
4. Le front utilise [le contrat](shared/API-SPECIFICATION.yaml), [les types](shared/TYPES.md) et [les événements](shared/EVENTS.md). Un seul propriétaire par dossier. Les humains réservent src/app/ hors api, src/components/, public/ et le design. Ils coordonnent leurs dépendances avec C0.

## Jalons cibles, à raccourcir si départ tardif

| Paris | Preuve |
|---|---|
| Départ + 15 min | Deux comptes prêts, accès vérifiés, C0 publie squelette et types. Décider si le numéro entrant est utilisable. |
| 11 h 45 | Health déployé, deux écrans sur une session, import minimal Paris et Lyon, premier outil vocal joignable. |
| 12 h 30 | Client inédit → mission → proposition de créneau → devis par HTTP. Test navigateur de secours sans téléphone. |
| 13 h 15 | Appel ou micro réel, deux écrans synchronisés, carte et validation d’une offre. Première mesure de coût et de latence. |
| 13 h 45 | Rejouer depuis une session vide, relever les pannes sur Vercel. |
| **14 h** | [Arbitrage à deux](integration/VALIDATION.md). Geler les ajouts risqués. |
| 14 h 30 | C7 exécute les tests Paris et Lyon. Réparer les régressions. |
| **15 h** | Backend stabilisé, URL, révision, limites et mode de secours transmis au front. |
| 15 h–17 h 15 | Démo, répétitions, diagramme, README, vérification publique puis BuilderBase avant 17 h 30. |

## Lecture par fonction

[Vision](01-PRODUCT-VISION.md) · [Architecture](02-ARCHITECTURE.md) · [API](04-API-CONTRACTS.md) · [Base](03-DATABASE-SCHEMA.md) · [Données](05-DATA-DICTIONARY.md) · [Métier](06-BUSINESS-RULES.md) · [Économie](07-FINANCIAL-MODEL.md) · [Tests](10-TESTING.md) · [Déploiement](11-DEPLOYMENT.md) · [Démo](12-DEMO-SCENARIO.md).

Ce dossier spécifie le travail à réaliser. Les horaires sont des objectifs. Ni les services externes ni le backend ne sont livrés par ce plan.
