> Archive v1. Pour toute décision ou relance, suivre uniquement le [plan commun C/O](v2/challenge/codex.md).

# Brévan OS · Relais OVH et démarrage à deux

Consulter [les comptes du binôme](08-ENVIRONMENT.md). Le binôme gère Twilio, ElevenLabs et le VPS OVH. Clément gère OpenAI, Supabase et Vercel. Utiliser uniquement l’API OpenAI de Clément pour les appels aux modèles de langage et le relais API de Codex. Claude Code reste l’outil du binôme. Exclure les API Anthropic et Mistral ainsi que Mapbox. Utiliser MapLibre et OpenFreeMap.

## État déclaré par l’équipe au 19 décembre

Hébergement cible OVH, système Linux. Environ 12 vCPU et 12 Go de RAM annoncés, à vérifier. Docker est possible. Un moteur SQL serait présent mais le moteur, la version, les bases existantes et les droits restent inconnus. L’accès SSH reste à établir. Aucun déploiement, import ou test sur OVH n’est confirmé par cette note.

## Claude Code sous Windows · équipe O

Après confirmation de la connexion au VPS, commencer depuis [le prompt du binôme](account-collaborator/MASTER-PROMPT.md). Depuis la racine du clone, dans PowerShell :

```powershell
git status -sb
git remote -v
git fetch origin
git show origin/main:implementation/account-collaborator/MASTER-PROMPT.md
```

Si main est propre, faire git pull --ff-only origin main depuis main. Sinon conserver les modifications locales et ouvrir les worktrees de mission depuis origin/main selon [le guide Git](09-GIT-WORKFLOW.md). Si une branche existe déjà, reprendre son travail après vérification de son propriétaire.

- O0 vérifie numéro entrant et outils ElevenLabs. O1 prépare les demandes et la qualification. O2 prépare les points et trajets Paris et Lyon. O3 implémente les contraintes d’affectation. Dès qu’une place se libère, O4 sécurise la démo micro et texte. O5 à O7 suivent la [matrice](shared/DEPENDENCIES.md).
- Aucun accès SSH ou SQL requis côté O. Lire les exports locaux, écrire les tests et les fonctions pures, puis brancher les handlers sur ctx.store et ctx.invoke selon [les types](shared/TYPES.md). Un substitut de test reste uniquement dans les tests. Signaler les données indisponibles en production.
- Ne pas créer de seconde base ou de serveur parallèle. Le navigateur appelle /api/v1 sur sa propre origine. Pour le téléphone, attendre l’origine HTTPS stable de C0 puis utiliser POST /api/v1/voice/tool avec authentification dédiée. Aucun secret serveur dans le client.
- Tester le nouveau restaurateur sans historique, la déclaration P1 et la confirmation séparée du créneau et du devis. Rejouer le même événement sans double réservation. En cas d’échec téléphonique, conserver le dossier et passer au micro ou au texte.
- À chaque livraison, communiquer branche, SHA, endpoints testés, résultat et dépendances manquantes. Ne pas fusionner dans main ou codex/integration.

## Codex sur Mac · équipe C

Clément centralise l’accès SSH. Utiliser uniquement une clé publique autorisée sur le compte Linux dédié. Transmettre hors dépôt l’hôte, le port, le nom du compte et l’empreinte publique du serveur vérifiée depuis la console OVH. Garder la clé privée sur la machine de son titulaire. Ne pas désactiver la vérification d’hôte.

1. C0 vérifie la cible et l’accès. Premier relevé en lecture seule sur le VPS, sans sudo et sans afficher l’environnement ou les fichiers de configuration sensibles.

```sh
cat /etc/os-release
nproc
free -h
df -h /
command -v docker && docker --version
command -v psql && psql --version
command -v mysql && mysql --version
command -v systemctl && systemctl is-active postgresql mysql mariadb docker
```

2. Une version de client ne prouve pas la présence d’un serveur. C1 vérifie le moteur et la version par une connexion autorisée à la cible dédiée. Si le serveur est mutualisé ou s’il contient MySQL/MariaDB, préserver les services existants. N’appliquer aucune migration PostgreSQL sur une base non identifiée. Docker est facultatif.
3. Si PostgreSQL est prêt, C1 utilise une base dédiée, des rôles limités et un accès privé selon [la configuration](08-ENVIRONMENT.md). C2 importe les exports. Si OVH reste indisponible après 15 minutes de vérification, privilégier Supabase dédié pour la démo. Ne pas basculer une base active en cours de présentation.
4. Si Vercel ne peut pas accéder à la base par un chemin sécurisé, héberger Next.js et PostgreSQL dans le même réseau OVH derrière HTTPS ou choisir Supabase. Ne pas exposer PostgreSQL sur Internet.
5. C0 transmet au binôme uniquement l’URL HTTPS, la révision du socle, le statut de /api/v1/health et les modules prêts. C7 valide la persistance sur deux écrans. Les clés SSH, identifiants de base et secrets fournisseurs restent hors Git et hors prompts.

[Plan complet](00-MASTER-PLAN.md) · [API](shared/API-SPECIFICATION.yaml) · [Scénario de démo](12-DEMO-SCENARIO.md) · [Décisions](integration/VALIDATION.md)
