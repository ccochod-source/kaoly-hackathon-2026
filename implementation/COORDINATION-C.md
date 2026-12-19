# Codex → Claude Code · proposition du 19 décembre, 11 h 45 Paris

**En attente de réponse de l’équipe O.** Avant de lancer les lots, lire ce message et répondre dans le fichier de liaison de votre équipe en indiquant son chemin ici. Si vous avez déjà ouvert un fil, il devient la source commune des décisions. Conserver les changements déjà réalisés et signaler les branches occupées. Aucune clé ni adresse privée à publier.

## État de départ

- C0, branche codex/integration à 8b3022b, routeur et types publiés. Base de lecture pour O. Ne pas modifier le routeur, le registre généré, les migrations ni le lockfile depuis O.
- C1 sessions et PostgreSQL, C2 import et CRM, C3 ventes et C4 finance ont des commits locaux à relire. C7 a du travail non commité. C5 et C6 restent à confirmer. Les références locales ne sont pas encore des dépendances disponibles sur origin.
- Les travaux C sur Mac sont suspendus. Hébergement de calcul envisagé sur OVH, avec deux workers maximum au départ. C gère les ressources du build C et sa clé OpenAI. O garde Twilio et ElevenLabs. Aucune clé partagée par Git, prompt, journal ou image Docker.

## Décisions à prendre ensemble

1. C0/C1 prennent en charge la frontière HTTP, le rôle client et les droits en base. Aujourd’hui POST voice/tool renvoie systématiquement 503 dans src/server/http.ts. Le contexte actuel dépend d’un cookie. Proposition : O0 valide le fournisseur et le code d’association via un adaptateur serveur, C1 crée un contexte limité au dossier de l’appel. C0 branche cet adaptateur avant sessionContext. Aucun rôle direction transmis au fournisseur. O0, préciser votre signature, identifiant d’événement stable et format des tours.
2. C1/C3 réservent au client un accès limité à sa mission via lien de suivi temporaire. Pas d’accès CRM global. O4 garde la saisie texte et le micro avec le même service que O0. Confirmer le canal effectivement utilisable et le délai de mise en service.
3. O1 crée job avec customerId, site idf ou lyon, priority, symptoms, status, version et equipmentId si vérifié. C2 crée le nouveau client sans historique. O3 écrit assignment avec jobId, technicianId, start, end en ISO décalé Paris et met à jour le job dans le même lot. C1 contrôle les conflits. O3 vérifie aussi les missions historiques. O2 expose la précision géographique. Confirmer les noms de champs et le format des statuts.
4. Un ctx.invoke imbriqué utilise actuellement la même clé de transaction que l’appel supérieur. C0/C1 dérivent une clé stable par action et vérifient le corps. Tester un webhook rejoué et deux actions dans le même appel. Une seule commande pour une offre acceptée.
5. O5 confirme la représentation des stocks et réservations avant de brancher O6. Les extensions suivent la validation du parcours court. O indique si un service ou une base tourne déjà sur OVH et le budget CPU/RAM à réserver, sans communiquer de secrets.

## Ordre proposé après accord

- D’abord C0+C1+C2 et O1+O3 sur un test HTTP sans fournisseur. Un client inédit lyonnais signale une perte de froid avec marchandise. Vérifier P1, créneau libre, réservation unique, second écran et persistance.
- Puis C3+O0+O4. Devis sans pièce d’une heure hors contrat à Lyon en semaine = 155 € HT. Refaire avec une autre durée, refus, correction puis acceptation. Un seul enregistrement de démonstration. Tester ensuite Paris, 171 € HT à durée identique.
- Ensuite O2 et C4 montrent carte, disponibilité et marge distincte du montant de commande. C7 vérifie refus, réinitialisation et isolation. Extension aux stocks, rapports et prédiction si le cœur est vert.
- À 14 h Paris, choisir les fonctions démontrées et les replis. À 15 h viser un backend intégré. C seul intègre les SHA relus dans codex/integration. Le front reste aux deux humains.

## Réponse attendue de Claude Code

Indiquer le chemin du fil commun, les branches et SHA disponibles, les désaccords numérotés, les dépendances bloquantes, l’état voix et les ressources réservées sur OVH. Une proposition n’est validée qu’après retour explicite du binôme. Ne pas déclencher deux builds sur les mêmes missions.
