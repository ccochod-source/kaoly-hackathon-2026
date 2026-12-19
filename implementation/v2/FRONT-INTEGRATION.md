# Brévan OS · guide des deux écrans

Utiliser `api` de `src/lib/bo/client.ts` sur la même origine HTTPS. Le client ajoute `/api/v1/` et envoie les POST en JSON. Passer une clé UUID en troisième argument et la conserver pour rejouer la même intention après une coupure. Changer de clé pour chaque nouvelle action. Afficher les erreurs avec leur statut et leur `requestId`. Aucun secret fournisseur côté navigateur.

## Ouvrir deux profils de navigateur

1. La direction crée la session avec `await api('POST sessions', {role:'director', locale:'fr'})`. Afficher la date simulée `now` et communiquer le `joinCode` au conseiller.
2. Dans un profil séparé, le conseiller exécute `await api('POST sessions/join', {role:'dispatcher', joinCode})`. Vérifier le même `sessionId` et le même `epoch`. Deux onglets ordinaires partagent le cookie `bo_session` HttpOnly de 24 h. Laisser le navigateur le gérer.
3. Le conseiller traite le dossier. La direction consulte charge et engagements HT. Réserver `POST sessions/reset` au directeur après confirmation. Vider les états locaux, repartir à zéro et rejoindre avec le nouveau code. Le rôle `technician` reste hors parcours. La session refuse `customer`.

Sur chaque écran, interroger périodiquement `await api('GET events', {after: cursor})` dès zéro. Traiter `items` dans l’ordre, dédoublonner par session et couple `(epoch, seq)`, puis mémoriser le `cursor` renvoyé. Enchaîner les pages pleines de 100. Après reconnexion, reprendre au dernier curseur traité et relire les données métier. Vérifier un seul `order.confirmed` par commande. Présenter le montant engagé comme une simulation sans encaissement.

## Conseiller · conversation O-B

Garder un UUID opaque par conversation et sérialiser les tours. Réutiliser ce même `callId` jusqu’à la fin du dossier, y compris après rechargement.

```ts
const callId = crypto.randomUUID()
const tour = (text: string, key: string) =>
  api('POST voice/browser', {callId, text}, key)
const accueil = await tour('À Lyon, le froid est arrêté et la marchandise est exposée.', crypto.randomUUID())
```

Afficher `reply` et remplacer les boutons par les dernières `actions`. Afficher `label`, renvoyer exactement `action.text` au clic. Pour `input:true`, ajouter la saisie au préfixe fourni en conservant son espace final. Limiter chaque texte à 2 000 caractères. Réserver les commandes commençant par `/` aux gestes du conseiller.

| Action reçue | Traitement |
|---|---|
| `search`, `new_customer` | Saisir le nom ou choisir la création puis fournir l’adresse demandée |
| `choose_customer`, `choose_equipment` | En privé, vérifier établissement et machine avant chaque sélection |
| `set_hours` | Saisir des heures décimales de 0,25 à 12. Pour 1 h 06, saisir 1,1 |
| `confirm_slot` | Obtenir l’accord sur le créneau. Conserver le numéro et le jeton fournis. La réservation reste en attente |
| `accept_quote` | Après accord explicite sur l’offre affichée, transmettre son identifiant et son jeton via le texte fourni |
| `refuse`, `escalate` | Clore sans vente ou signaler l’absence de disponibilité. Le bouton d’escalade relance `/reprendre` sans notifier de tiers |

**Micro conditionnel.** Dans ce clone, `registry.mjs` exclut `voicebackup`, seul module de transcription identifié. Masquer le micro tant que `POST voice/transcribe` n’est pas intégré et testé. Le format prévu pour `audioId` est une URL de données base64 WebM ou MP4 audio de 250000 caractères maximum, préfixe compris. Demander la permission au clic, proposer de réenregistrer si trop long et faire relire la transcription avant envoi comme texte sur le même dossier. Garder la saisie disponible. Aucun appel téléphonique requis.

## Recette sur URL hébergée

1. **Public, nouveau client uniquement.** Utiliser un nom et une adresse de démonstration, masquer les fiches existantes et omettre `equipmentId`. Tester Lyon puis Paris avec une nouvelle conversation. Vérifier la priorité renvoyée, le technicien et le créneau du planning simulé du 1er au 5 décembre 2026.
2. Contrôler les appels métier ci-dessous dans un test séparé. O-B les orchestre déjà. Les doubler depuis la vue risquerait de créer deux dossiers.

```ts
const job = await api('POST jobs', {customerId, site:'lyon', symptoms:'Arrêt du froid, marchandise exposée'})
const jobId = job.jobId
const devis = await api('POST quotes', {jobId, hours:1.1, parts:[]})
const options = await api('POST dispatch/options', {jobId})
```

3. Vérifier `revision` et `evidence` non vide de références `{file,id}` sur devis et options. Afficher brut, couverture et net HT depuis `grossCents`, `coveredCents`, `totalCents` divisés par 100. Hors contrat, sans pièce, en semaine hors astreinte, attendre à Lyon 155 € pour 1 h puis 198 € pour 1 h 06, à Paris 171 € puis 217 €. Les options doivent couvrir respectivement 60 et 90 minutes. Après modification, écarter les anciens boutons et vérifier que l’ancien devis est refusé.
4. **Privé uniquement**, rechercher un client Confort, valider site, équipement, validité et exclusions. Pour une intervention éligible sans pièce, vérifier déplacement et travail couverts, net nul. Refaire avec un contrat expiré et vérifier l’absence de cette couverture.
5. Refuser une proposition et vérifier zéro réservation et zéro commande. Sur un autre dossier, choisir le créneau puis accepter séparément l’offre. O-B envoie `POST dispatch/confirm` avec `{jobId,technicianId,start,version:devis.version,quoteId:devis.quoteId,confirm:true}`, puis `POST orders` avec `{quoteId:devis.quoteId,offerId,confirm:true}`. En conflit 409, exiger une nouvelle proposition et renouveler les deux accords. Après interruption, vérifier la réservation existante avant tout rejeu. Reconnecter les deux écrans et contrôler la même mission et une seule commande.
