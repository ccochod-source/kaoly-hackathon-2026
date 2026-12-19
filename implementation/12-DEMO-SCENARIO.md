# Démo de trois minutes

**0–20 s.** Marion ouvre son cockpit. 150 salariés, objectif +1 M€ de résultat annuel à effectif constant. Distinguer année prévisionnelle et activité simulée.

**20–75 s.** Un juré incarne un nouveau restaurant hors fichier. Il choisit le nom et donne une ville de la zone. Il signale une perte de froid avec marchandise. Lire le code d’association de la session sur l’écran direction. En cas d’échec téléphone, micro puis texte, en gardant la même session. Tester avec un second nom inconnu.

**75–120 s.** Sur l’autre appareil la carte affiche la demande et les candidats issus du planning. Montrer la précision géographique. Le client confirme un créneau disponible. Si aucune ressource ne convient, expliquer le blocage et proposer le prochain créneau sans promettre une disponibilité.

**120–145 s.** Présenter un devis calculé. Exemple pour un nouvel établissement lyonnais, une heure de travail hors contrat sans pièce en semaine, montant estimé 155 € HT. Changer la durée. Laisser le jury accepter ou refuser. Historique vide pour un nouveau client. Aucun paiement.

**145–160 s.** Montrer l’événement persistant, la capacité mobilisée, le montant proposé puis éventuellement commandé. Un contrat signé en démo n’est pas une recette encaissée.

**160–180 s.** Le jury redevient acheteur. Présenter l’offre à Marion avec périmètre du lundi, prix, coût mesuré, seuil de rentabilité et maintien des effectifs. [Présentation officielle, page 7](https://abhinxx.github.io/kaoly-hackathon-website/presentation.html).

## Suite HTTP de référence

Dans l’ordre, POST sessions → sessions/join depuis le second navigateur → voice/pair pour le téléphone → customers → jobs → diagnosis → dispatch/options → dispatch/confirm → quotes → orders. Les outils vocaux exécutent les mêmes actions. Sur le deuxième écran GET events, map, job, tracking. Recharger, contrôler la persistance, puis POST sessions/reset. Ne jamais utiliser un numéro issu des exports.
