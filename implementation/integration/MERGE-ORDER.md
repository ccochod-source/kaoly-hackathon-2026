# Ordre d’intégration

Clément seul possède codex/integration. Avant chaque lot, vérifier git status, git fetch origin, git diff --stat entre la base et la branche candidate, puis lire le diff. Refuser les modifications hors périmètre. Intégrer le SHA relu par git merge --no-ff, lancer les vérifications, pousser la branche et communiquer URL et SHA.

1. C0, puis C1 et C2. Vérifier health et sessions, import, isolation.
2. O1, O2, O3, C3. Vérifier la boucle HTTP avec C7 dès que disponible.
3. O0 et O4. Tester l’appel et son repli séparément.
4. O5 puis O6, C4 puis C5. Rejouer le parcours initial.
5. C6 et O7 seulement après feu vert. C7 valide chaque lot. Les fonctions non vérifiées restent masquées.

En cas de régression, conserver la dernière URL verte, corriger sur branche dédiée ou révoquer le changement par un commit de revert relu. Aucune réécriture de l’historique. Migrations additives uniquement. Les comptes rendus mentionnent SHA, tests, état de la base et scénario de secours.
