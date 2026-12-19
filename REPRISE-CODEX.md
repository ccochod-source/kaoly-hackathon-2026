# Brévan OS — passation Clément

Reprends en français, avec des réponses courtes. Travaille dans cette copie sur codex/four-roles. Sur le Mac elle se trouve sous .brevan-run/business-front du projet Hack_kaoly 2. La racine codex/plan-v2 et le lanceur brevan-build.py pointent vers des instructions historiques. Ne relance pas le build v1. Vérifie git status, les branches distantes et l’issue #1 pour éviter les conflits avec O. Lis AGENTS.md, README.md et DEBRIEF-BUSINESS.md.

## Produit
On incarne Brévan, frigoriste Paris et Lyon. Montrer au jury un restaurateur qui appelle pour une panne, puis la prise en charge jusqu’au rapport terrain et au devis. Viser 1 M€ de résultat annuel et doubler la capacité à effectif constant. Ce sont des objectifs. Séparer trésorerie, marge et hypothèses. Le débrief business sert de base au pitch deck.

Clément veut une interface inspirée de Tesla, sobre, précise, pensée pour les salariés sur téléphone. Aucune fausse 3D client, aucun faux GPS ou diagnostic certain. Priorité au geste métier. Français d’abord, anglais souhaité. La dernière version n’a pas encore reçu son retour.

## Version quatre rôles en cours

Six agents du profil forfait ont implémenté Shell, Home, Dispatch, Mobile, Desk et Insights. Les 20 onglets sont dans shared.ts. page.tsx orchestre les rôles et conserve le dossier, Geo.tsx utilise MapLibre et OpenFreeMap avec centres de communes et arrondissements issus de geo.api.gouv.fr. Les tracés sont indicatifs. Lancer aussi python3 scripts/desk.py avant le démarrage. Parcours Chromium testé avec BREVAN_TEST=1 sur copie isolée (demande, affectation, départ, arrivée, rapport, devis, acceptation puis rechargement). Les exports commerciaux sont consultables, aucune relance réelle. Dictée via navigateur et photo locale temporaire. Pas de validation téléphonie OVH. Le sélecteur est une démo et ne constitue pas un contrôle d’accès.

## Historique et suite
- src/app/page.tsx et Terrain.tsx ouvrent la tournée, puis Dispatch, Appels et Direction. scripts/terrain.py extrait 190 missions du 1 au 5 décembre 2026. src/app/api/terrain/route.ts partage un fichier local avec rafraîchissement toutes les cinq secondes. Build, types, départ, clôture et réaffectation testés. Voir fin du README pour relancer. Sur le même Mac vérifier http://127.0.0.1:47658 avant de lancer un serveur. Le port 47651 montre l’ancien front.
- Attendre la prochaine consigne de Clément si elle change la priorité. Sinon vérifier les contrats jobs, dispatch et sessions dans src/modules et sur les branches d’intégration. Relier la tournée à la base isolée OVH avec contrôle d’accès, sans exposer la route locale ni les exports. Vérifier la synchro sur deux appareils, la gestion des conflits, le brouillon de rapport et les pièces. Les KPI historiques restent distincts des actions de démo.
- Vérifier avec O l’état réel de la voix Twilio et ElevenLabs, tester appel → mission → rapport. Ne pas présumer que le micro, le numéro, le tunnel ou la production fonctionnent. Conserver un parcours de secours. O possède le VPS et la téléphonie. Clément utilise OpenAI. Aucun Mapbox, Anthropic API ou Mistral. Préserver les services OVH existants. Seules les données de démo peuvent passer par le tunnel public.
- Préserver les crédits et la RAM. Ne pas lancer de boucle payante. Aucun secret dans le dépôt, les prompts ou les logs. À chaque étape, actualiser ce fichier avec branche, vérifications et prochaine action avant passation.


## Dernière vérification
La carte est dédiée à l’onglet Carte et accessible depuis les missions. Le calcul envoie les coordonnées choisies au service public OSRM sur clic. Aucun trafic en temps réel. Les positions des clients représentent des secteurs. Chromium a affiché deux trajets, le zoom, les bâtiments 3D et Lyon.
O-UI et O-B intégrés localement. OVH en lecture seule, version publique 9379b80. La racine redirige encore vers HTTP port 8080. Ne pas exposer les exports privés. O a répondu. B2 intégré dans Business.tsx, encore à tester en ligne avec deux navigateurs. B1, voice/tool et le numéro Twilio restent ouverts.
20 fichiers, 321449 lignes, 53 rapprochements SIRET et 3 documents métier supplémentaires donnent 321399 enregistrements privés dont 190 missions. 495 références en démo. Ne pas confondre un appel téléphonique réel avec un test navigateur.
