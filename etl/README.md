# Référence locale

Python 3.10+ avec fuseaux IANA. Exécuter depuis la racine.

- `python3 etl/import_data.py` vérifie les 20 compteurs, calcule la révision et affiche les anomalies agrégées.
- `python3 -m unittest discover -s etl` rejoue deux fois la normalisation et vérifie les clés.
- Sur une base locale dédiée déjà migrée par C1, avec rôle d’import autorisé, `python3 etl/import_data.py --sql | psql -X -v ON_ERROR_STOP=1`. Le flux contient les données complètes. Ne pas le journaliser. Une erreur de contrôle interrompt la transaction avant COMMIT. Lots de 500, conflits ignorés sur les clés immuables de la révision. Incrémenter le préfixe de version si les règles changent.

Colonnes françaises conservées après normalisation, montants en euros doublés de champs en centimes. Les noms et les identifiants secondaires sont recherchables. Un SIRET identique à 14 chiffres rattache la fiche au premier identifiant rencontré dans la même agence. Aucun rapprochement par nom seul. Les identifiants répétés de visites et kits reçoivent un suffixe de ligne, sans résolution forcée des liens ambigus. Les initiales lyonnaises ambiguës restent sans technicianId.

Échantillon de vérification anonymisé dérivé des créneaux actifs, sans coordonnées personnelles.

| site | missions du 1 au 5 décembre |
|---|---:|
| idf | 143 |
| lyon | 47 |

Les sessions de test utilisent un Store isolé. La vérification locale de génération SQL ne valide pas son exécution PostgreSQL.

La révision v2 inclut trois documents de référence dans le type rule. Pour un contrat actif sans fin explicite, sourceEndDate conserve la valeur vide. date_fin indique la veille de la prochaine échéance annuelle calculée depuis le dernier renouvellement ou, à défaut, la signature. endDateBasis indique le champ utilisé. Aucun renouvellement supplémentaire implicite. Les anomalies de rattachement sont comptées dans issues.

Le calendrier simulé exige 62 lignes par jour du 1 au 4 décembre et 14 le 5. Les créneaux déjà occupés restent bloquants même en cas d'anomalie de planning. Les disponibilités utilisent shift.working et shift.onCall.
