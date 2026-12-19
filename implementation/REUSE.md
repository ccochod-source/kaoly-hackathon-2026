# Brévan OS · composants réutilisables

## Avant de lancer les agents

Le dépôt contient déjà le chargeur Python [load_data.py](../examples/load_data.py), le [schéma des 20 sources](../data/SCHEMA.json), le [contrat des 47 routes](shared/API-SPECIFICATION.yaml) et [le contrôle de soumission](../scripts/check_submission.py). Réutiliser ces quatre fichiers. C0 centralise les dépendances npm et le lockfile, C2 les dépendances ETL. N’installer que les modules effectivement utilisés. Vérifier licence et compatibilité de la version retenue, citer les projets dans le README et conserver les notices applicables.

## Décisions prioritaires

| Responsable | Réutilisation | Travail propre à Brévane |
|---|---|---|
| C0 | [openapi-typescript et openapi-fetch](https://github.com/openapi-ts/openapi-typescript) · MIT | Générer les types à partir du contrat et créer un client commun. Les champs typés object restent à préciser selon TYPES.md. Valider les entrées à l’exécution. |
| C1 | [node-postgres](https://github.com/brianc/node-postgres) · MIT | Un pool borné par instance côté serveur. Même client pour toute transaction, libéré dans finally. Écrire nos contrôles de session, verrous et déduplication. |
| C2 | [RapidFuzz](https://github.com/rapidfuzz/RapidFuzz) · MIT, optionnel | Normaliser SIRET et téléphone, puis chercher des candidats par ville et enseigne si nécessaire. Soumettre les homonymes à validation. |
| C4 | [DuckDB](https://github.com/duckdb/duckdb) · MIT, facultatif | Explorer localement de gros agrégats si utile. Utiliser PostgreSQL seul si les vues SQL suffisent. |
| O0/O4 | [ElevenLabs Agents SDK](https://github.com/elevenlabs/packages) · MIT, [Twilio natif](https://elevenlabs.io/docs/eleven-agents/phone-numbers/twilio-integration/native-integration) | Réutiliser le même agent et les mêmes outils côté téléphone et navigateur. Test entrant, association du code et confirmation séparée de la commande. Préserver la saisie texte en cas de panne. |
| O0 | [twilio-node](https://github.com/twilio/twilio-node) · MIT | Seulement si SMS de test ou webhook Twilio direct. Ne pas doubler l’intégration native du numéro. |
| O1/O4/C6 | [openai-node](https://github.com/openai/openai-node) · Apache-2.0 | Client serveur unique pour extraire les arguments, transcrire si besoin et reformuler des preuves. |
| O2 et front | [MapLibre GL JS](https://github.com/maplibre/maplibre-gl-js) et [Turf](https://github.com/Turfjs/turf) | Le front affiche le GeoJSON. O2 calcule distances indicatives et interpolation. Prévoir un style et une source de tuiles autorisée avec attribution, ou un fond local de démo. MapLibre seul ne fournit ni fond ni trafic. |
| O3 | [OR-Tools](https://github.com/google/or-tools) · Apache-2.0, après validation du parcours | Réserver la résolution globale aux tournées multi-arrêts. Pour un appel, filtrer les disponibilités et compétences puis classer les candidats de manière déterministe. |

## Budget de jetons

1. C2 publie une fois les compteurs, anomalies, exemples minimaux et clés de jointure par révision. Chaque agent consulte sa fiche et les seuls exemples utiles à sa mission.
2. C4 utilise des requêtes SQL pour les chiffres. C6 commence par la recherche plein texte de PostgreSQL, renvoie quelques extraits et leurs identifiants. Aucun envoi intégral du corpus, aucun réencodage de masse au démarrage.
3. Enregistrer par appel fournisseur la durée, le modèle, les unités consommées, les erreurs et la révision, sans transcription ni secret dans les journaux. Dédupliquer les requêtes. Les confirmations et mutations ne sont jamais mises en cache comme une réponse générique.
4. C7 teste hors ligne sur des exemples indépendants, puis un parcours réel par canal pour mesurer le coût. Les SDK libres ne rendent pas gratuits les minutes, les API ou les fonds de carte.
5. Pour une branche déjà lancée, transmettre uniquement le lien vers cette fiche. Ne pas réinitialiser une intégration qui fonctionne.

## Exemples directement exploitables

- O4 et front, [exemple vocal Next.js officiel ElevenLabs](https://github.com/elevenlabs/examples/tree/main/agents/nextjs/quickstart/example). Réutiliser la connexion du micro et les états de session. Garder les actions métier côté serveur. Si le numéro natif échoue, privilégier le navigateur. Le [pont Twilio vers OpenAI Realtime en Node](https://github.com/twilio-samples/speech-assistant-openai-realtime-api-node) demande un processus WebSocket persistant distinct.
- O2, [OpenFreeMap Liberty](https://openfreemap.org/quick_start/) comme fond sans clé, conserver les attributions. [API des communes françaises](https://geo.api.gouv.fr/decoupage-administratif/communes) pour les centres de communes. Cacher par couple code postal et commune, contrôler les homonymes et marquer la précision. Aucune adresse fictive présentée comme une position GPS.
- O3, [OSRM](https://github.com/Project-OSRM/osrm-backend) si un service de routage autorisé est disponible. Les trajets estimés restent identifiés. [VROOM](https://github.com/VROOM-Project/vroom) est une alternative à OR-Tools pour une étape ultérieure. Ne pas installer les deux.
