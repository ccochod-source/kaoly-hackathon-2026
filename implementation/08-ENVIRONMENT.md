# Configuration et choix de base
## Comptes et abonnements du binôme

État déclaré par l’équipe. Le responsable technique coordonne l’intégration. Seul le titulaire du compte peut confirmer le forfait, le solde et les options activées. Garder les montants personnels, clés et identifiants hors du dépôt destiné à devenir public.

| Service | Titulaire ou accès annoncé | Responsable et vérification avant usage |
|---|---|---|
| Codex sur Mac | Clément, deuxième compte ChatGPT connecté selon Clément | C0 vérifie le profil retenu et le quota avant lancement. |
| OpenAI API | Clément, crédits annoncés et clé locale enregistrée | C0 vérifie les modèles et le budget. Relais du lanceur local à tester. Accès serveur à configurer séparément. |
| Supabase et Vercel | Clément, comptes disponibles, aucun crédit payant annoncé | C1 et C0 vérifient les projets et limites si utilisés. |
| Claude Code sous Windows | Binôme, formule non précisée | Coordinateur O vérifie sa capacité de travail parallèle. |
| ElevenLabs | **Binôme**, accès confirmé par Clément | O0 vérifie accès Agents, clé, minutes et intégration du numéro. O4 réutilise le même agent dans le navigateur. |
| VPS OVH Linux | Binôme, propriétaire du serveur | Le binôme autorise la clé publique de Clément. C0 vérifie SSH, C1 vérifie le moteur SQL. |
| Twilio | Binôme, accès confirmé par Clément | O0 vérifie le numéro entrant et sa compatibilité avec ElevenLabs. Aucun achat implicite. |
| API Anthropic et Mistral | Hors périmètre | Ne prévoir ni clés, ni clients, ni bascule vers ces API. |
| Mapbox | Hors périmètre | O2 utilise MapLibre et OpenFreeMap. |

Pour O0, le binôme configure lui-même les secrets Twilio et ElevenLabs dans un environnement privé autorisé. Transmettre seulement le statut, les variables requises et les résultats des tests à Clément. Aucun partage de clé dans les prompts, tickets ou commits.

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
| ROUTING_URL, WEATHER_URL | O2/O7 facultatifs. Exclure Mapbox. |
| ENABLE_SMS, MAX_CALL_SECONDS, MAX_SESSION_ACTIONS | Contrôles de coût. Valeurs proposées false, 180, 60 |

Le crédit OpenAI ne couvre pas Twilio, ElevenLabs ou l’infrastructure. Aucun achat ni ouverture de ligne implicite. Ne pas transmettre de clé aux agents en chat. Utiliser fichiers ignorés ou secrets hébergeur, vérifier git check-ignore avant création. Ne jamais mettre une clé serveur dans NEXT_PUBLIC_. Utiliser exclusivement l’API OpenAI de Clément pour les modèles de langage et la reprise API de Codex. Claude Code reste l’outil de développement du binôme.
