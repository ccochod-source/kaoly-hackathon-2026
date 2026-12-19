# Brévane au 30 novembre 2026

Du 1er décembre 2025 au 30 novembre 2026 inclus, **5 600 des 21 852 passages correctifs terminés sont des revisites (25,6 %)**. Ce ratio mesure la charge en passages. Un dépannage peut entraîner plusieurs retours, y compris hors période. Il ne mesure donc pas la probabilité de retour par panne.

|Agence|Dépannages|Revisites|Part des passages|Heures de revisite hors trajet identifié|
|---|---:|---:|---:|---:|
|Île-de-France|12 425|4 240|25,4 %|4 007 sur site|
|Lyon|3 827|1 360|26,2 %|1 340 déclarées|

Filtre sur la date effective et les types depannage/revisite ou DEP/RETOUR. Annulations, clients absents et planning de décembre exclus. À Lyon, lecture avec BOM et point-virgule, dates à année courte ou longue, durées en minutes ou heures et minutes. Aucun trajet ajouté à Lyon faute de champ distinct.

## Tester la disponibilité des pièces avant départ

En IDF, le lien explicite intervention_origine retrouve un dépannage terminé, même antérieur à la période, pour 2 299 retours. Parmi eux, 1 916 suivent une pièce à commander et 383 un diagnostic enregistré comme non résolu. Pour les 1 941 autres, aucune cause attribuée. À Lyon, sans clé d’origine, 967 dépannages sur 3 827 signalent une commande de pièce. Impossible de les associer sûrement aux retours.

Les 1 916 retours liés aux pièces représentent **3 353 h** arrondies, dont 1 823 sur site et 1 530 en trajet. C’est un plafond brut. Même avec la pièce disponible, la pose reste nécessaire. Les trajets constituent la première cible à tester. Les données ne permettent pas de chiffrer les heures nettes libérables ni de distinguer les commandes évitables.

## Relancer les clients sans contrat actif

Les 1 323 contrats marqués actifs totalisent 1 824 430 € HT par an. Isoler les contrats échus non renouvelés sur les mêmes douze mois, hors résiliations et hors références clients encore actives, donne **111 clients** (85 IDF, 26 Lyon), soit **144 380 € HT annuels** aux anciens tarifs. Ce montant mesure le portefeuille à relancer, sans hypothèse de conversion. Vérifier les doublons entre références et les équipements encore en service avant contact.

Reproduction depuis la racine avec `python3 audit.py`. False désigne l’IDF et True Lyon.
