# Vérification HTTP Brévan OS

Depuis la racine après installation npm, définir URL sur une origine de test autorisée puis exécuter `node scripts/bo-check.mjs "$URL" --core`. Le script crée deux sessions neuves avec quatre navigateurs HTTP indépendants et réinitialise uniquement ces sessions. Il ne contacte aucun fournisseur. Il utilise Node 22+ et Ajv, déjà prévus par C0. Seuls les noms de routes, états et temps sont affichés. Un échec interrompt le test et retourne un code non nul.

| Mode | Ce qui est vérifié |
|---|---|
| --core | Santé, erreurs, association, rejeu, conflit de clé, inscription à Paris en français puis Lyon en anglais, événement, historique vide, relecture avec le même cookie, cloisonnement, reset |
| Sans option | Ajoute O1 à O3 et C3, qualification P1, carte, créneaux, concurrence, tarif et demi-heure, confirmation explicite, journal et suivi |

La mesure couvre le temps entre écriture et lecture HTTP sur un second écran, y compris les contrôles de rejeu. La reconnexion réutilise le cookie dans un nouveau client. Elle ne simule pas de panne réseau physique. Le mode complet exige une base chargée et les modules métier présents. Ne pas en déduire une validation de la téléphonie, de la sécurité fournisseur ou d’un navigateur graphique.

## Coût variable d’un appel

| Poste | Calcul HT | Mesure |
|---|---|---|
| Téléphonie | minutes facturées × taux du numéro et de la destination | Inconnue |
| Voix | minutes ou crédits consommés × tarif du compte | Inconnue |
| OpenAI | somme par modèle des jetons entrants, mis en cache et sortants × tarifs respectifs, hors usages inclus dans la voix | Inconnue |
| SMS | segments facturés × tarif destination | Inconnue |
| Total variable | somme des quatre postes après conversion EUR datée | Inconnu |

Pour calculer la marge mensuelle du pilote, soustraire les coûts variables mesurés et les charges fixes mensuelles de plateforme, base, hébergement et support au forfait proposé de 990 € HT. Aucun tarif de compte ou coût moyen vérifié dans ce test local.

## Preuves

Les tests directs des modules sont distincts du parcours HTTP. Conserver le SHA, l’origine autorisée, la date et la sortie expurgée de chaque exécution dans le journal local de coordination. Les tests sur URL hébergée et les mesures de coûts restent à effectuer.
