# Modèle de stockage à implémenter par C1

Trois schémas privés PostgreSQL, accès via le serveur. RLS et révocation des droits publics par défaut. Migrations versionnées et reproductibles sur une base vide. Aucun changement sur un projet partagé sans identification préalable.

## Référence immuable

- ref.imports(id, revision unique, imported_at, counts jsonb, issues jsonb). Publier seulement après contrôle des 20 sources.
- ref.records(revision, kind, source_id, site, customer_id, equipment_id, occurred_at, payload jsonb, source_path, row_no). PK (revision,kind,source_id). Clé composée ou numéro de ligne stable si aucune clé métier. Index sur client, machine, site, date. Texte indexé pour messages.
- ref.aliases(revision,source,external_id,canonical_id,confidence,reason), unique par source et identifiant. ref.metrics(revision,key,site,period,value,unit,provenance jsonb). C2 écrit les données, C1 seul écrit les migrations.

## Démo persistante

- demo.sessions(id uuid PK, epoch int, revision, clock_start, started_at, expires_at, join_hash). demo.members(token_hash PK, session_id, epoch, role, locale, customer_id nullable, expires_at). Cookie aléatoire HttpOnly, SameSite=Lax, Secure en ligne. Limiter les tentatives de jonction. Le rôle choisi est une permission de bac à sable.
- demo.entities(session_id,epoch,kind,id,version int,payload jsonb,updated_at), PK sur les quatre premiers champs. Kinds customer, equipment, job, assignment, reservation, quote, order, report, contract, correction, invoice, scenario, call. Index sur jobId et customerId dans payload. Vérifier les liens dans la même session avant écriture.
- demo.slots(session_id,epoch,technician_id,job_id,period tstzrange). Exclure les chevauchements [début,fin) via exclusion GiST ou verrou transactionnel par technicien puis vérification des plages, y compris planning source. Verrou par lieu et référence pour le stock. Une seule commande par devis.
- demo.events(session_id,epoch,seq bigint,kind,entity_id,version,payload,created_at), PK(session_id,epoch,seq). demo.requests(session_id,epoch,operation,key,body_hash,response), unique sur les quatre premiers. Pour sessions et join, utiliser un identifiant de tentative temporaire non partagé et rejouer le cookie au même navigateur uniquement.
- demo.pairings(code_hash,session_id,epoch,call_id,expires_at,consumed_at), code vocal à usage unique, durée 5 min. demo.turns(session_id,epoch,call_id,turn_id,speaker,text,created_at), tour unique. Purger les données de démo après 24 h par défaut. Aucun audio brut conservé durablement.

## Écriture

Une RPC SQL atomique verrouille la session puis vérifie epoch, permissions, idempotence, versions, stock et créneau. Appliquer le lot de mutations, incrémenter seq, enregistrer événement et réponse dans la même transaction. Conflit → rollback et 409. Pas d’appel réseau sous verrou. Au reset, incrémenter epoch, renouveler le cookie du créateur, invalider les autres accès et codes, conserver les faits bruts. C1 publie les signatures des RPC et un test transactionnel avant O3/O5.
