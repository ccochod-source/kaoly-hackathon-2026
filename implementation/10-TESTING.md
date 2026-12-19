# Tests du backend

C0 expose npm run lint, npm test et npm run build. C7 écrit node scripts/bo-check.mjs avec URL comme argument, cookies séparés, UUID par action, temporisation bornée sur events et sortie non nulle sur échec. Aucun appel payant par défaut. Python : python3 examples/load_data.py ou py -3 examples/load_data.py.

1. Contrôler 20 exports, 54 219 visites, 190 missions dont 43 en attente, 41 324 factures, 28 580 équipements, 1 323 contrats actifs. Ne pas coder ces résultats dans les handlers.
2. Exécuter [le parcours](12-DEMO-SCENARIO.md) deux fois, dans deux agences différentes et sans partager de cookies entre les écrans. Vérifier les objets et le journal après rafraîchissement. Mesurer le délai entre écriture et affichage.
3. Rejouer chaque POST avec la même clé, puis un corps différent. Envoyer deux confirmations simultanées du même créneau. Vérifier absence de doublons et de mutations partielles.
4. Essayer mauvais code, code expiré, webhook non authentifié, accès intersession, rôle client sur finance, injection via texte d'email, fichier trop volumineux et quota. Attendre rejet sans fuite.
5. Couper un fournisseur à la fois en test. Confirmer le repli clavier, l’absence d’itinéraire inventé, l’escalade humaine et la reprise après coupure réseau.
6. Contrôler le coût client à la demi-heure, les contrats et les KPI. Rejouer en anglais. Conserver traces expurgées et verdicts dans le compte rendu C7.

[Critères à cocher](integration/ACCEPTANCE-CRITERIA.md) · [Ordre des merges](integration/MERGE-ORDER.md)
