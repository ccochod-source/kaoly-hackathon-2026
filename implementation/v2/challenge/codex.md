# Brévan OS · plan unique C et O

[Décisions C](https://github.com/ccochod-source/kaoly-hackathon-2026/issues/1#issuecomment-7865960013) et [accord O](https://github.com/ccochod-source/kaoly-hackathon-2026/issues/1#issuecomment-7865969342). Ce document remplace les consignes de lancement, de périmètre et de répartition de la v1. Aucun lancement avant le feu vert explicite de Clément dans l’issue. Aucun horaire interne ne déclenche une action.

**Résultat attendu.** Une panne de froid devient un devis explicable, une intervention réservée et une commande de démonstration visible sur deux écrans. Priorité au backend persistant et à deux vues de vérification. Le jury peut modifier la ville, le client, la durée ou refuser la vente. La direction voit la charge et le montant engagé, jamais un encaissement fictif.

## Ce qui existe déjà et ce qui manque

| Référence | Utilisation après feu vert |
|---|---|
| codex/integration distant à 8b3022b | Socle C0, contrat, routeur et types. Base commune à communiquer à O. |
| 77032ac, cee1250, 4c0fec0 locaux | Sessions, import et ventes. Vérifier les diffs et transférer l’historique Git utile sur OVH. Le point local 852bf8e réunit C0–C3 avant finance. |
| baf0504 local | Contient aussi C4. Conserver cette copie à part pour éviter d’intégrer la finance par accident. |
| c1bb6de local | Tests C7 à reprendre séparément. Ils attendent aussi diagnosis et map. Toute réduction du parcours doit laisser visible ce qui n’a pas été testé. |

Clément vérifie la présence des SHA sur le VPS avant toute suppression locale. Aucun redémarrage du lanceur Mac. Les commits locaux ne sont pas encore récupérables par O. Les branches et preuves à jour vont dans [l’issue unique](https://github.com/ccochod-source/kaoly-hackathon-2026/issues/1), avant chaque intégration. C seul fusionne sur codex/integration.

## Trois agents, une branche chacun

| Responsable | Branche et responsabilité exclusive | Preuve |
|---|---|---|
| C-A sur OVH | codex/c-a-data · C1 sessions, stockage, événements, C2 import et clients, O3 disponibilités et réservation | Import traçable, deux sessions isolées et test de concurrence |
| C-B sur OVH | codex/c-b-flow · C0 routeur et schémas partagés, O1 qualification et missions, C3 prix et commande, O2 carte, puis C7 tests | Contrat publié aux autres, parcours HTTP testé |
| O-B | codex/o-b-voice depuis codex/integration à 8b3022b · exclusivement src/modules/browser/ et src/modules/voice/ | Texte, micro, adaptateur authentifié, téléphone facultatif |

Après autorisation, C vérifie les commits locaux et prépare la base commune C0–C3 sur codex/integration. C-A et C-B partent du SHA communiqué. O-B peut préparer son adaptateur sur C0 puis synchronise le contrat avant les essais. C-B publie les interfaces avant les développements dépendants. Les agents communiquent branche, SHA, tests, limites et conflits dans l’issue. C seul intègre les SHA relus, dans l’ordre contrat partagé, données, parcours, voix, tests. Aucun push direct sur main.

- Clément porte Supabase, Vercel, intégration, vue direction avec carte, README, diagramme et dépôt de soumission.
- Le binôme porte la vue conseiller, la vidéo, Twilio et ElevenLabs. Il saisit lui-même les secrets voix sur Vercel via accès projet ou en présence de Clément. Ensemble, vérifier les liens en navigation privée et préparer le pitch.

## Parcours à prouver dans cet ordre

1. **Socle.** Clément vérifie Vercel et PostgreSQL Supabase dédié. Pooler transaction sur 6543, pg max 1 par instance, sans requête préparée nommée. Utiliser un même client pour toute transaction, libéré même sur erreur. Tester connexion et rollback, puis health avec db=true, SHA et révision. Si accès impossible, signaler le blocage. PostgreSQL isolé sur OVH uniquement après accord explicite, sans exposition publique SQL.
2. **Données.** Charger clients, salariés, planning, missions planifiées, contrats, liens site et équipement, tarifs et règles. Vérifier clés, doublons, volumes et liens puis publier la révision atomiquement. Signaler toute révision partielle et désactiver les fonctions non couvertes. Le [planning](../../../data/interventions/interventions_planifiees.csv) compte 143 missions à Gennevilliers et 47 à Vénissieux du 1er au 5 décembre. Afficher la date simulée. Élargir l’import après validation.
3. **Deux écrans.** Direction en lecture, conseiller dispatcher sur tout le parcours. Joindre par code, cookies distincts. GET events par interrogation périodique avec curseur, reprise après déconnexion, dédoublonnage par epoch et seq. Réinitialiser une session sans toucher aux autres.
4. **Prise en charge.** Le juré joue un restaurateur à Paris ou Lyon. Rechercher un client existant, confirmer établissement et machine, ou créer un client de démonstration. Ne jamais associer automatiquement un homonyme. Texte disponible à tout moment, micro sur le même dossier. OpenAI extrait seulement ville et symptômes. Demander les précisions manquantes. Appliquer la procédure de priorité côté serveur. Tester notamment l’arrêt du froid avec marchandise exposée.
5. **Proposition.** Afficher technicien compétent, agence, disponibilité et justification. Aucune réservation à ce stade. Si personne n’est libre, escalade explicite. Carte MapLibre avec précision affichée et liste de secours. Aucun GPS fictif. Options et devis portent revision et evidence, liste non vide de références {file,id} aux lignes ou sections sources. Séparer les entrées de démo.
6. **Devis.** Afficher brut, couverture, net HT. Contrôler validité, équipement et exclusions selon les [conditions](../../../data/context-en/documents/conditions_contrats_2026.md). Confort éligible sans pièce couvre déplacement et travail, net nul. Tester aussi contrat expiré. Toute modification invalide le devis précédent.
7. **Décision.** Le conseiller consigne l’accord explicite sur le devis et le créneau. Refus sans réservation ni commande. Après accord, dispatch/confirm revérifie version, devis et disponibilité puis réserve mission et créneau en transaction. Conflit → nouvelles options, nouveau devis et nouvel accord. Une commande par devis accepté, liée à la réservation. En cas d’interruption, reprendre sur la réservation existante. Émettre order.confirmed une seule fois dans la transaction de commande.

**Contrat minimal.** Conserver les chemins v1 sous /api/v1. health, sessions, sessions/join, sessions/reset et events pour les deux écrans. customers, jobs, job, diagnosis, dispatch/options, dispatch/confirm, map, quotes, orders et tracking pour le parcours. voice/browser réutilise les actions métier du texte. Reporter les autres routes sauf besoin démontré du micro. Garder les erreurs visibles et retirer les boutons sans effet.

**Test prix.** Selon la [grille interne](../../../data/context-en/documents/grille_tarifaire_2026.md), dépannage hors contrat sans pièce, en semaine hors astreinte. À Lyon, 69 + 86 = 155 € HT, puis 198 € pour 1 h 06. En IDF, 79 + 92 = 171 €, puis 217 €. L’ancienne offre ne doit plus pouvoir être acceptée. Ne jamais afficher une simulation comme un encaissement.

## Voix et contrôles de livraison

- O-B fournit authenticateVoice(req, rawBody) qui retourne {callId,eventId,action,args,code?}. C-B branche le routeur. Vérifier les variables fournisseur avant activation. VOICE_TOOL_SECRET en en-tête, comparaison à temps constant, sinon 401. Utiliser le véritable identifiant de conversation ElevenLabs et un identifiant stable d’invocation. À défaut, empreinte de la conversation, du tour logique, de l’action et des arguments normalisés. Sans identifiant fiable, désactiver les mutations téléphoniques.
- Tours {callId,turnId,speaker,text,at}. C-A lie la conversation par code vérifié à un seul dossier. Côté navigateur, identifiant opaque par conversation, jamais le cookie. Micro et texte reprennent le même jobId. Aucun appel d’outil ne suffit à confirmer une vente. Téléphone activé seulement après essai entrant authentifié.
- C-B dérive les clés de ctx.invoke par session, clé parente, route et opération logique stable. C7 vérifie chaque route T0 via HTTP contre son schéma avant déploiement. Bloquer toute sortie invalide, tout 503 inattendu ou succès simulé. Tester rejeu imbriqué, version périmée, accès croisés, consentement, refus et deux demandes concurrentes du même créneau avec clés distinctes (un succès, un 409).
- Rejouer sur URL hébergée avec deux navigateurs, les deux villes, un nouveau client et un client couvert. Vérifier après reconnexion le même dossier et un unique événement de commande. Documenter SHA, révision, coût, résultats et limites. Si une preuve manque, corriger ou retirer l’extension concernée.
- OVH sert au calcul C sous compte et répertoire isolés, plafond cumulé de 2 vCPU et 3 Gio, sans toucher aux services existants. Aucun redémarrage du lanceur Mac. OpenAI seul pour le modèle. Aucun secret sur compte partagé, dans GitHub, prompts, journaux ou navigateur.
- Livraison après revue des secrets et accord des deux humains pour un dépôt public distinct. Vérifier nom, dépôt, URL hébergée, vidéo et diagramme fidèle dans le README. Respecter les règles officielles de soumission.

## Périmètre commercial

Reporter 3D, prédiction, leasing, SMS, optimisation de tournées et finance étendue. Un seul parcours prouvé justifie le pilote. Mesurer délai de traitement, taux de devis acceptés et contribution par intervention à effectif constant.

**Vente en 20 secondes.** Proposer à Marion un pilote SAV à 990 € HT/mois, hypothèse sans investissement initial. Dès lundi, une équipe peut transformer une demande en intervention planifiée et devis traçable, à effectif constant. Mesurer le coût d’un parcours réel puis inclure hébergement et support. Le seuil mensuel est le prix divisé par la contribution additionnelle par intervention, arrondi au supérieur. Si celle-ci est inconnue, donner la formule et l’indiquer. Le [million annuel](../../../data/context-en/documents/cr_codir_2026-11-19.md) reste une cible à mesurer sur le terrain.
