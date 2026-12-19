# Livraison en ligne

1. C0 sélectionne un projet dédié avec le binôme. Vérifier les accès, l’environnement et les quotas. Déployer la branche d’intégration sur Vercel avec PostgreSQL accessible ou sur le VPS selon [la décision réseau](08-ENVIRONMENT.md). Aucun changement DNS ou publication du dépôt à ce stade.
2. C1 applique les migrations sur base dédiée, C2 importe et compare les compteurs. Configurer les secrets runtime du bon environnement. Vérifier /api/v1/health puis session et requête de lecture depuis le cloud.
3. O0 renseigne l’URL stable HTTPS des outils et les secrets chez le fournisseur. Pas de callback sur une URL de preview changeante. Vérifier en fenêtre privée, sur un téléphone puis depuis le poste Windows. Garder la version verte et un lien de secours.
4. À 17 h compléter le README avec équipe, lien public, démo et diagramme fidèle au travail réellement réalisé. Utiliser les templates du dépôt. Exécuter python3 scripts/check_submission.py --url URL_HEBERGEE avec la vraie URL.
5. Revue des secrets, données de démo et droits avant toute publication. La consigne actuelle est de garder le dépôt privé. Obtenir l’autorisation de le rendre public ou de préparer une soumission publique séparée avant la clôture. Sur [BuilderBase](https://builderbase.com/event/kaoly-hackathon) fournir nom, dépôt public, app, démo et diagramme également intégré au README.
