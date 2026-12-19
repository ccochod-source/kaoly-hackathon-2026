# Brévane synthétique au 30 novembre 2026

Sur 4 654 devis, les envois sous trois jours calendaires affichent **8,4 points de signature supplémentaires**. Tester en priorité les demandes commerciales, où l’écart atteint 12,7 points sur 905 envois tardifs.

## Méthode

Dans commerce/devis.csv, demande et envoi du 01/12/2024 au 31/10/2026 inclus, envoi au plus tôt le jour de la demande. Ce recul garantit au moins 30 jours d’observation. Signature approchée par le statut accepte avec réponse datée dans la période jusqu’au 30/11/2026. Attentes et absences de réponse restent au dénominateur.

|Délai demande–envoi|Acceptés / envoyés|Taux|Proposé HT|Accepté HT|
|---|---:|---:|---:|---:|
|0–3 j|507 / 1 270|39,9 %|12,51 M€|4,50 M€|
|4 j et plus|1 066 / 3 384|31,5 %|40,34 M€|11,38 M€|

Les dossiers tardifs sont plus gros en moyenne (11 922 contre 9 854 € HT). Les montants acceptés ne garantissent ni facturation ni marge.

## Mix

Chaque cellule donne les envois puis le taux signé. Les trois découpages se recouvrent.

|Segment|0–3 j|4 j et plus|
|---|---:|---:|
|Commercial|328 · 42,1 %|905 · 29,4 %|
|Entrant|647 · 36,8 %|1 574 · 31,9 %|
|Intervention|102 · 52,0 %|424 · 36,6 %|
|Prospection|193 · 40,4 %|481 · 29,7 %|
|Gennevilliers|974 · 40,3 %|2 597 · 31,1 %|
|Vénissieux|296 · 38,5 %|787 · 32,9 %|
|Sous 3 000 € HT|393 · 42,0 %|917 · 32,1 %|
|Dès 3 000 € HT|877 · 39,0 %|2 467 · 31,3 %|

L’association persiste par segment. Complexité, priorité client et durées de suivi variables empêchent une conclusion causale.

## SAV et pilote

Dans telephonie/appels_aircall.csv du 01/12/2024 au 30/11/2026, décroché non pour 9 689/64 454 appels SAV IDF (15,0 %) et 2 911/19 803 à Lyon (14,7 %). Ces 12 600 tentatives incluent potentiellement des rappels. Aucun lien direct appel–devis. Si 30 % représentent des contacts distincts récupérables et 5 % de ceux-ci signent, cela donnerait 189 signatures hypothétiques sur deux ans, sans preuve d’incrémentalité.

Randomiser 400 demandes commerciales par agence et tranche estimée, moitié circuit habituel, moitié file prioritaire visant trois jours. Comparer à J+45 après demande les signatures par demande attribuée et le HT signé, surveiller la marge et les retards ailleurs. Un gain hypothétique de trois points donnerait six signatures supplémentaires sur 200. Rapporter l’incertitude avant généralisation.

Reproduction depuis la racine avec `python3 audit.py` (False = 0–3 jours).
