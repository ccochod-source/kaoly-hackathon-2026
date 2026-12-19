# Import et réconciliation

Lire [SCHEMA.json](../data/SCHEMA.json) pour les noms exacts et [le chargeur](../examples/load_data.py). Python standard, UTF-8-sig, point-virgule pour les trois exports lyonnais CRM, facturation et visites. Normaliser espaces, décimales françaises, dates JJ/MM/AA et AAAA, durées 1h16, chaînes vides en null. Ne jamais convertir un code postal ou un SIRET en nombre.

| Source sous data/ | Kind | Identifiant / rattachement |
|---|---|---|
| crm/clients_idf_sellsy + clients_lyon_ebp | customer | id_client ou Code, SIRET normalisé non vide, conserver tous les alias |
| parc/parc_equipements | equipment | equipement_id, client_ref, contrat_id |
| contrats/contrats_maintenance | contract | contrat_id, dates et périmètre par équipement |
| interventions/interventions_idf + interventions_lyon | visit | intervention_id ou N° bon. Matériel lyonnais libre, liens incertains à signaler |
| interventions/interventions_planifiees | job | planif_id, intervention_origine, piece_attendue |
| interventions/pieces_utilisees | part_usage | intervention_id, ref_piece et ligne |
| rh/salaries + planning_techniciens | employee, shift | matricule et date, filtrer site, poste et présence, signaler initiales ambiguës |
| stock/catalogue_pieces + stock_magasins + stock_vehicules | part, depot, kit | ref, lieu, technicien, stock cible distinct du stock physique |
| stock/garanties_constructeur | warranty | demande_id, intervention_id, ref_piece |
| commerce/devis | quote | devis_id, intervention_liee |
| finance/factures_idf_sage + factures_lyon_ebp | invoice | numero ou N° pièce, intervention_id ou Réf. bon |
| telephonie/appels_aircall | call | ligne stable, date_heure, client_ref |
| messagerie/courriels + teams | email, message | id, thread ou reponse_a, noms de pièces jointes uniquement |

La révision comprend le SHA source et la version de normalisation. Les 5 381 fiches CRM brutes ne sont pas 5 381 clients uniques. Vérifier le rapprochement avec les 5 259 annoncés. Les 62 véhicules annoncés ne constituent pas une trace GPS. Le planning actif couvre le 1er au 5 décembre 2026. Horodatage réel pour l'audit et horodatage métier séparés. Contrôler dates incohérentes, doublons et jointures manquantes, isoler les rejets et compter chaque cause. Aucun effacement de la source.
