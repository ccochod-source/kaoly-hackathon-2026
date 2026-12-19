# Architecture cible

Un dépôt et une application Next.js TypeScript sur Vercel. Python prépare la base hors requête. PostgreSQL sur VPS ou Supabase conserve faits et sessions. Les navigateurs ne reçoivent aucun secret serveur.

```mermaid
flowchart LR
  P[Python et exports] --> D[(Supabase)]
  T[Twilio entrant] --> E[ElevenLabs]
  E --> V[Outils authentifiés]
  B[Micro ou texte] --> V
  V --> S[Services métier Next.js]
  F[Quatre vues] --> A[API v1]
  A --> S
  S --> D
  D --> J[Journal par session]
  J --> A
  S --> L[OpenAI pour extraction bornée]
```

Le téléphone utilise [Twilio et ElevenLabs](https://elevenlabs.io/docs/eleven-agents/phone-numbers/twilio-integration/native-integration) si le compte et le numéro le permettent. Éviter un serveur audio permanent dans les routes HTTP. Repli O4 par tours de parole. Un seul moteur d’actions métier pour les deux. Les modèles proposent des arguments, les handlers contrôlent identité, prix, disponibilité, décision et persistance.

C0 crée un registre statique généré avant dev/build en parcourant les index de modules présents. Les appels internes ctx.invoke réutilisent session et contrôles sans boucle HTTP. Une intégration incomplète expose 503 pour les routes manquantes. Les tests utilisent des fixtures locales distinctes de la production. Démarrer avec lecture incrémentale du journal toutes les 1–2 s, ajouter Supabase Realtime privé seulement si l’isolation a été vérifiée.

Limiter les coûts par minute, appel et session. Pas d’import brut de 47 Mo en contexte LLM. Restreindre les sources aux quelques lignes pertinentes. Utiliser un cache par révision pour les agrégats historiques. Ne jamais confondre pré-calcul historique et nouvel événement réel.
