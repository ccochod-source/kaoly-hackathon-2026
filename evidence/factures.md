# Brévane — audit au 30 novembre 2026

**93 dépannages à vérifier pour 20 160 € HT théoriques** sur les données synthétiques. Contrôler les bons et les écritures avant toute relance. Aucune perte certaine ne peut être déduite de l’absence de lien.

| Agence | Bons | Déplacement | Main-d’œuvre | Total HT (€) |
|---|---:|---:|---:|---:|
| Paris (IDF) | 57 | 4 503 | 8 142 | 12 645 |
| Lyon | 36 | 2 484 | 5 031 | 7 515 |

## Sélection

Du 20 octobre 2025 au 19 octobre 2026 inclus, selon le début d’intervention, soit douze mois avec au moins 42 jours de recul. Dépannages terminés uniquement, durée positive, hors retours, visites gratuites, installations, préventif et contrôles forfaitaires. Exclusion des mentions de gratuité, garantie, doublon ou non-facturation détectées en commentaire, des identifiants répétés et des journées avec plusieurs bons du même client. Aucun contrat client couvrant la date, bornes incluses, fin vide considérée ouverte. À Paris, contrat et origine doivent aussi être vides.

Grille 2025–2026, déplacement 79/69 € et heure 92/86 € (Paris/Lyon), minimum une heure puis demi-heure commencée. Hors pièces et majorations.

## Fiabilité du rapprochement

Exécution locale avec `python3 audit.py`. Sur tout l’historique, toute référence exacte trouvée en facture écarte le bon, même si le client diffère. Aucune référence renseignée répétée côté factures.

Paris compte 40 951 identifiants distincts pour 41 277 lignes, 106 références de facture sans bon correspondant et 1 017 lignes avec divergence client sur intervention_id. Lyon compte 12 942 numéros uniques et 6 902 références de bon renseignées, toutes retrouvées, mais 1 721 factures d’intervention sans référence. Écarter tout client ayant une telle facture ou une référence orpheline réduit les candidats de 60 à 57 et de 709 à 36 respectivement. Cette précaution peut masquer des oublis. Des erreurs de saisie ou gratuités implicites restent possibles.

## Délai intervention–facture

Même sélection métier, liens directs avec client concordant et délai positif ou nul. Paris (8 009) affiche une médiane de 2 jours et un 90e percentile de 4 jours, contre 16 et 29 à Lyon (1 988). À Lyon, 40 délais atteignent 42 jours contre aucun à Paris. Les dossiers sans lien échappent à cette comparaison.
