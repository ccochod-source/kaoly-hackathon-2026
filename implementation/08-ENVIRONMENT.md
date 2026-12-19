# Configuration et choix de base

**Lire en premier [le relais OVH et les consignes des deux équipes](OVH.md).** PostgreSQL sur OVH est la cible sous réserve de vérification. Les branches O démarrent sans attendre SSH.

Un seul PostgreSQL partagé de démonstration. Clément annonce le choix avant migration. Si un VPS dédié est prêt et accessible par liaison sécurisée, choisir PostgreSQL sur VPS. Sinon utiliser un projet Supabase dédié. Même schéma SQL et même interface Store, jamais de double écriture. C1 utilise un pilote PostgreSQL Node côté serveur et des fonctions SQL transactionnelles portables. Aucun besoin de Supabase Auth ou Realtime pour le parcours minimal.

## Option VPS

1. Vérifier fournisseur, région, accès administrateur autorisé, DNS, version PostgreSQL, base vierge ou dédiée, sauvegarde et restauration. Aucun changement sur un serveur existant non identifié.
2. Préférer un service Node et PostgreSQL sur le même réseau privé si Vercel ne dispose pas d’une sortie réseau autorisée stable. Dans ce cas héberger l'application entière sur le VPS derrière HTTPS et reverse proxy. Le front conserve /api/v1. Ne jamais ouvrir 5432 à tout Internet. Si Vercel atteint PostgreSQL via réseau contrôlé, imposer TLS avec vérification du certificat et pool limité.
3. Séparer comptes migrations, import et exécution. Le runtime lit ref et dispose des seules opérations démo nécessaires. Secrets dans environnement serveur, sauvegarde avant migration et restauration testée. Pas de console admin publique.
4. Vérifier depuis le runtime distant : connexion, lecture de révision, transaction annulée, écriture démo, redémarrage, persistance, concurrence, latence. Si accès indisponible après 15 minutes, passer au projet Supabase préparé avant l’import. Ne jamais basculer une démo en cours sans export et contrôle.
5. Le VPS peut aussi accueillir les fichiers temporaires via stockage privé hors racine web. Pour O4 émettre un jeton court à usage unique et supprimer le fichier après traitement. Désactiver les uploads si aucun stockage privé n'est disponible.

## Variables à prévoir

| Variable serveur | Responsable et portée |
|---|---|
| DATABASE_URL, MIGRATION_DATABASE_URL, IMPORT_DATABASE_URL | C1 runtime, migrations et C2 import. Ne mettre que la première dans le déploiement public. |
| SESSION_SECRET, APP_ORIGIN, DATA_REVISION | C0/C1, aléatoire hors Git, origine HTTPS et version validée |
| OPENAI_API_KEY, OPENAI_TEXT_MODEL, OPENAI_TRANSCRIBE_MODEL | O4/C6, vérifier les droits et quotas du projet |
| ELEVENLABS_API_KEY, ELEVENLABS_AGENT_ID, VOICE_TOOL_SECRET | O0, intégration entrante et authentification outils |
| TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM, SMS_TEST_ALLOWLIST | O0 seulement si nécessaires, SMS désactivé par défaut |
| ROUTING_URL, WEATHER_URL | O2/O7 facultatifs. Pas de clé Mapbox présumée. |
| ENABLE_SMS, MAX_CALL_SECONDS, MAX_SESSION_ACTIONS | Contrôles de coût. Valeurs proposées false, 180, 60 |

Le crédit OpenAI ne couvre pas Twilio, ElevenLabs ou l’infrastructure. Aucun achat ni ouverture de ligne implicite. Ne pas transmettre de clé aux agents en chat. Utiliser fichiers ignorés ou secrets hébergeur, vérifier git check-ignore avant création. Ne jamais mettre une clé serveur dans NEXT_PUBLIC_. Anthropic et Mistral restent facultatifs.
