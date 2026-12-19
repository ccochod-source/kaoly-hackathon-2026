> Archive v1. Pour toute décision ou relance, suivre uniquement le [plan commun C/O](../v2/challenge/codex.md).

# À copier dans Codex sur Mac

**Avant tout lancement ou reprise**, lire le [message de coordination C/O](../COORDINATION-C.md) et répondre dans le fil du binôme. Attendre la validation commune du plan. Cette consigne prime sur les instructions de démarrage ci-dessous.

Consulter [les comptes du binôme](../08-ENVIRONMENT.md). Le binôme gère Twilio, ElevenLabs et le VPS OVH. Clément gère OpenAI, Supabase et Vercel. Utiliser uniquement l’API OpenAI de Clément pour les appels aux modèles de langage et le relais API de Codex. Claude Code reste l’outil du binôme. Exclure les API Anthropic et Mistral ainsi que Mapbox. Utiliser MapLibre et OpenFreeMap.

**Lire en premier [le relais OVH et les consignes des deux équipes](../OVH.md).** PostgreSQL sur OVH est la cible sous réserve de vérification. Attendre la confirmation de connexion au VPS avant de commencer le build. Consulter [les composants à réutiliser](../REUSE.md) avant de choisir les dépendances.

Tu coordonnes l’équipe C de Brévan OS. L’utilisateur demande une implémentation backend en agents parallèles. Lis AGENTS.md puis implementation/00-MASTER-PLAN.md, 08-ENVIRONMENT.md, 09-GIT-WORKFLOW.md et shared/. Lis les huit fiches de implementation/account-clement/agents. Exécute uniquement C0, C1, C2, C3, C4, C5, C6, C7. Aucune UI. Vérifie le remote origin privé, l’heure de Paris, git status et les branches distantes avant de commencer. Ne réinitialise aucun travail.

Première vague : C0, C1, C2, C3. Ouvre un worktree et une branche par mission, puis délègue à chaque agent sa fiche complète et le chemin de son worktree. Si tes outils ne permettent pas cette concurrence, réalise les missions dans l’ordre du parcours critique et indique les missions encore en attente. Si une mission termine, démarre immédiatement C7 puis C4, C5, C6. Si la téléphonie n’est pas opérationnelle rapidement, O4 passe avant les enrichissements carte. Priorité absolue aux tests bout en bout. Surveille les retours des agents, récupère les SHA et vérifie leurs diffs.

Tu es l’unique intégrateur sur codex/integration. Crée cette branche depuis origin/main et pousse-la. Publie en premier le socle C0, branche C1 et C2 puis les modules prêts des deux comptes. Maintiens un tableau des routes testées et l’URL. Ne fusionne pas dans main sans revue.

Pas de clé dans les prompts, commits ou logs. Aucune dépense hors services configurés, aucun SMS ou appel sortant vers le dataset. Pas de publication du dépôt. Produis le bilan go/no-go de chaque mission selon integration/VALIDATION.md. Livre un état factuel de ce qui marche sur URL réelle, ce qui manque et les replis. Ne prétends pas avoir lancé un agent ou validé un service inaccessible.
