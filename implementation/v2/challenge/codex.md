# Brévan OS · contre-proposition C pour la décision de 12 h 40

19 décembre 2026, heure de Paris. Document de travail pour [l’arbitrage C/O](https://github.com/ccochod-source/kaoly-hackathon-2026/issues/1#issuecomment-7865719730). Aucune autorisation de relance dans cette note.

**Décision recommandée.** Consacrer les 255 minutes de 12 h 45 à 17 h à une seule vente de dépannage, visible sur deux écrans. Viser une première preuve hébergée à 14 h, geler les fonctions à 15 h, réserver les deux dernières heures à la fiabilité et à la vente. Garder les 30 minutes suivantes pour soumettre et corriger un lien défectueux.

## Pourquoi le plan v1 ne tient pas

- Les [47 opérations](../../shared/API-SPECIFICATION.yaml) et [16 missions](../../shared/DEPENDENCIES.md) multiplient les interfaces à intégrer. Le [barème](../../../docs/05-judging-and-scoring.md) consacre 65 points à la démonstration et à la valeur métier. Un jury doit pouvoir changer la ville, la durée ou sa décision et en voir les conséquences.
- Le planning v1 attend une boucle HTTP à 12 h 30, avant la reprise prévue. On repart sur des preuves observables. Un test local ne valide ni le déploiement, ni la persistance, ni la téléphonie.
- Le [routeur publié à 8b3022b](https://github.com/ccochod-source/kaoly-hackathon-2026/blob/8b3022b/src/server/http.ts) renvoie 503 pour voice/tool. Le [health](https://github.com/ccochod-source/kaoly-hackathon-2026/blob/8b3022b/src/modules/health/index.ts) peut répondre 200 avec db=false. Exiger db=true, une révision identifiable et une écriture relue depuis un autre navigateur.
- C1 local autorise direction, planification et technicien à ouvrir une session. C3 confie la commande au personnel. Une vente autonome sur le téléphone du client imposerait de revoir les droits. Pour la démo, le juré donne son accord et le conseiller l’enregistre explicitement.
- Une panne entrante ne prouve ni le doublement de capacité ni un million d’euros de résultat. Mesurer délai de prise en charge, créneau mobilisé et devis accepté. Rattacher chaque montant au bon statut.

## Ce qui existe déjà et ce qui manque

| Référence | Utilisation après feu vert |
|---|---|
| codex/integration distant à 8b3022b | Socle C0, contrat, routeur et types. Base commune à communiquer à O. |
| 77032ac, cee1250, 4c0fec0 locaux | Sessions, import et ventes. Vérifier les diffs et transférer l’historique Git utile sur OVH. Le point local 852bf8e réunit C0–C3 avant finance. |
| baf0504 local | Contient aussi C4. Conserver cette copie à part pour éviter d’intégrer la finance par accident. |
| c1bb6de local | Tests C7 à reprendre séparément. Ils attendent aussi diagnosis et map. Toute réduction du parcours doit laisser visible ce qui n’a pas été testé. |

Clément vérifie la présence des SHA sur le VPS avant toute suppression locale. Aucun redémarrage du lanceur Mac. Les commits locaux ne sont pas encore récupérables par O. Les branches et preuves à jour vont dans [l’issue unique](https://github.com/ccochod-source/kaoly-hackathon-2026/issues/1), avant chaque intégration. C seul fusionne sur codex/integration.

## T0 · la scène que le jury peut rejouer

Le juré invente un restaurant à Lyon ou en région parisienne. Il annonce une perte de froid avec marchandise. Le conseiller reformule, propose un créneau, recalcule le devis si la durée change et reçoit un oui ou un non. Marion voit la mission apparaître, puis l’engagement commercial. La démonstration fonctionne sans compte personnel.

| Étape | Responsable | Preuve de passage |
|---|---|---|
| Ouvrir la démo | C | Un clic en direction, second navigateur en planification via code. Deux cookies distincts. |
| Comprendre | O et C2 | Micro navigateur visé dès T0, texte disponible immédiatement. Extraction OpenAI du symptôme et de la ville, correction possible. Aucune invention d’historique. Une panne ambiguë provoque une question. |
| Affecter | O1/O3 et C1 | Une mission P1, un technicien de la bonne agence présent et libre selon planning, un motif de choix. Sans disponibilité, proposer une escalade. |
| Montrer | O2 et Clément | Carte centrée sur l’agence ou la commune, précision affichée, fiche client et créneau. Repli liste géographique si les tuiles échouent. Aucun faux GPS. |
| Vendre | C3 et binôme | Une seule offre de réparation HT, durée modifiable, refus sans commande. Une confirmation explicite du personnel crée une commande de démonstration. |
| Prouver | C7 | Le deuxième écran reçoit order.confirmed une fois, même après reconnexion. Réinitialiser une session laisse l’autre intacte. |

**Contrat minimal.** Conserver les chemins v1 sous /api/v1. health, sessions, sessions/join, sessions/reset et events pour les deux écrans. customers, jobs, job, diagnosis, dispatch/options, dispatch/confirm, map, quotes, orders et tracking pour le parcours. voice/browser réutilise les actions métier du texte. Reporter les autres routes sauf besoin démontré du micro. Garder les erreurs visibles et retirer les boutons sans effet.

**Critères non négociables.** Reprendre job.version avant chaque modification. Deux confirmations concurrentes du même créneau avec deux clés distinctes doivent donner un 200 et un 409. Un rejeu identique renvoie la réponse initiale. Un nouvel essai de commande pour un devis déjà accepté échoue. Réserver atomiquement créneau et mission. Après refus, libérer toute réservation provisoire. Si cette libération manque, présenter le créneau comme une proposition et réserver après consentement, puis traiter explicitement un conflit.

**Test prix.** Selon la [grille interne](../../../data/context-en/documents/grille_tarifaire_2026.md), dépannage hors contrat sans pièce, en semaine hors astreinte. À Lyon, 69 + 86 = 155 € HT, puis 198 € pour 1 h 06. En IDF, 79 + 92 = 171 €, puis 217 €. L’ancienne offre ne doit plus pouvoir être acceptée. Ne jamais afficher une simulation comme un encaissement.

## Données, calcul et hébergement

**Choix proposé : PostgreSQL Supabase dédié et Next.js sur Vercel.** L’accès SSH au VPS a été vérifié, avec des coupures. Docker est actif, aucune base PostgreSQL prête n’a été démontrée. OVH accueille les agents et la compilation C. Séparer ces processus de la base facilite le retour à une version stable lors des tests.

- À 13 h, C doit avoir vérifié depuis l’environnement applicatif une connexion et une transaction annulée sur une base dédiée. Si Supabase est inaccessible, retenir PostgreSQL sur OVH uniquement avec base isolée et accès privé vérifié. Au besoin, héberger aussi l’application derrière HTTPS sur OVH. Ne pas exposer le port SQL. Si aucun chemin ne fonctionne, signaler le blocage immédiatement, conserver les tests locaux et affecter C à la résolution. Un export statique ne remplace pas la persistance.
- Importer une seule fois après choix. Le chargeur C2 actuel vérifie les 20 sources et publie la révision en fin de transaction. Le laisser tourner si son débit convient. Si l’import complet menace le jalon de 13 h 25, utiliser une révision explicitement partielle, contrôlée et distincte. Clients des deux sites, salariés, disponibilités et missions suffisent à la vente hors contrat sans pièce. Désactiver les fonctions dépendant des tables absentes.
- Contrôle direct du [planning](../../../data/interventions/interventions_planifiees.csv) par comptage de la colonne agence : 143 missions à Gennevilliers et 47 à Vénissieux, soit 190 du 1er au 5 décembre. Parmi elles, 43 sont en attente de pièce. Ne pas additionner catégories de statut et types de mission. La date simulée doit rester visible.
- Si l’isolation des secrets sur le VPS partagé n’est pas garantie, aucun dépôt de clé sur le compte commun. Limiter l’accès OpenAI au processus autorisé. Aucun secret dans les logs, le front, les commits ou le fil.

## Répartition · quatre agents de build au maximum

| Responsable | Périmètre exclusif | Première livraison |
|---|---|---|
| C-A | C1 et C2, base, droits, import | Session persistante et planning des deux agences |
| C-B | C0, C3 et C7, routeur, lockfile, assemblage et déploiement | URL, health, devis et tests HTTP |
| O-A | O1 et O3, missions et créneaux, puis O2 pour les points carte | Mission P1 et candidat vérifiable |
| O-B | O4 puis O0, texte, micro et essai Twilio/ElevenLabs | Phrase libre corrigible, repli sans microphone |
| Clément | Front direction, carte, vue partagée, navigation et styles communs | Cockpit affichant les événements et les preuves |
| Binôme | Front conseiller, saisie, micro, créneau et consentement | Parcours mobile complet et capture vidéo |

Deux agents par équipe, chacun traite ses missions en série. Sur OVH, proposer un plafond cumulé initial de 2 vCPU et 3 Gio pour C, une seule compilation. Si saturation, réduire à un processus C. Le binôme garde ses propres ressources. Les deux humains valident les décisions et relisent les fusions. Aucun cinquième agent chargé de réécrire l’architecture.

## Les 255 minutes

| Heure de Paris | Durée | Résultat et décision |
|---|---:|---|
| 12 h 45–13 h | 15 min | Après accord, C vérifie les SHA, la base et la première URL. O vérifie micro et numéro. Les humains figent les deux écrans et le vocabulaire. |
| 13 h–13 h 25 | 25 min | Import et session partagée. O propose une mission et un créneau. Front sur le contrat avec exemples réservés au développement. À 13 h 15 abandonner le numéro pour la scène si aucun appel entrant n’atteint l’outil authentifié. |
| 13 h 25–14 h | 35 min | Brancher les deux fronts, faire accepter un devis depuis une session vide sur le web. Si la voix échoue, garder texte et qualification IA. |
| 14 h–14 h 10 | 10 min | Arbitrage à deux sur URL réelle. Si T0 échoue, toutes les extensions sont coupées. |
| 14 h 10–15 h | 50 min | Tests C7 à 14 h 30, deux villes, refus, doublons, isolation, reprise réseau. Stabiliser un SHA et une URL. |
| 15 h–15 h 45 | 45 min | Gel fonctionnel. Corriger les défauts visibles, mesurer les coûts, vérifier le parcours mobile. Préparer dépôt public et diagramme. |
| 15 h 45–16 h 30 | 45 min | Filmer une vraie exécution, préparer la proposition à Marion, répéter trois minutes et deux minutes de questions. |
| 16 h 30–17 h | 30 min | Vérifier le README, les accès anonymes et les cinq livrables. Contrôle de soumission à 17 h. |

**17 h–17 h 30 hors budget de build.** Déposer sur BuilderBase à 17 h 15 au plus tard et vérifier la confirmation. Le binôme teste tous les liens en fenêtre privée. Clément soumet le nom, le dépôt public, l’URL hébergée, la démo et le diagramme également intégré au README. Préférer un dépôt de soumission distinct, après accord humain et revue de l’historique, avec les commits de la journée et les attributions. Décider du propriétaire et des droits dès 12 h 40.

## Ce qu’on coupe et ce que Marion achète

**T1 uniquement si T0 fonctionne à 14 h.** Un seul enrichissement avant 15 h. Priorité au téléphone si déjà relié et fiable, sinon à une vue technicien en lecture seule ou au suivi de commande. Pour le téléphone, O0 vérifie le fournisseur et fournit un identifiant de tour stable. C0/C1 lient le code à un seul dossier, empêchent les rejeux et refusent les appels non authentifiés. Une panne audio ne doit pas créer un deuxième client.

**T2 hors livraison.** Pas de 3D, prévision météo, leasing, SMS sortants, photos, moteur de tournées, assistant généraliste ou simulation de résultat 2036. Réutiliser les acquis C4 seulement si déjà vérifiés. Garder la vision d’abonnement dans le pitch.

**Vente en 20 secondes.** Proposer à Marion un pilote SAV à 990 € HT/mois, hypothèse sans investissement initial. Dès lundi, une équipe peut transformer une demande en intervention planifiée et devis traçable, à effectif constant. Mesurer le coût d’un parcours réel puis inclure hébergement et support. Le seuil mensuel est le prix divisé par la contribution additionnelle par intervention, arrondi au supérieur. Si celle-ci est inconnue, donner la formule et l’indiquer. Le [million annuel](../../../data/context-en/documents/cr_codir_2026-11-19.md) reste une cible à mesurer sur le terrain.

**À valider oralement vers 12 h 40.** Base et repli, périmètre T0, propriétaires des deux vues, quatre agents maximum, seuil de coupure téléphone et modalité de publication. Consigner l’accord dans [l’issue n°1](https://github.com/ccochod-source/kaoly-hackathon-2026/issues/1) avant toute reprise.
