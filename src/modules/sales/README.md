# C3

POST quotes lit les pièces dans part.saleCents et vérifie equipment.contractId puis contract. Le dossier job fournit site, customerId, equipmentId, start, revisit, surchargeDocumented et service (inspection, absence, prequote ou réparation par défaut). Le prix suit grille_tarifaire_2026 et conditions_contrats_2026. Un contrat non vérifiable ne donne aucune remise automatique.

Les options months (36 par défaut), purchaseCents, rentCents, depositCents (apport), subscriptionCents permettent des simulations HT uniquement. POST orders exige confirmation explicite de la réparation. Toute simulation ou somme supérieure à 20 000 € nécessite une revue hors module. Aucune transaction financière ni notification.

Le dernier devis garde sa validité 24 h de démonstration. La création de devis et la commande incrémentent aussi la version du job. Relire le dossier avant une nouvelle mutation. GET tracking exige une session. Le lien trackingLink renvoyé au personnel encode le dossier et un jeton dans le paramètre jobId. Masquer les requêtes de suivi dans les journaux. Le client muni du lien peut consulter le suivi seulement. La commande revient au personnel.

Tests directs avec Store de test via node --import tsx --test src/modules/sales/sales.test.ts. À vérifier en intégration avec C0/C1, les références C2 et les dossiers O1. O0 non sollicité.
