# Journal de la démonstration

Exemple de forme, sans valeur métier à coder en dur.

```json
{"epoch":1,"seq":12,"kind":"job.created","entityId":"<jobId>","version":1,"at":"2026-12-01T08:03:00+01:00","payload":{"priority":"P1","site":"idf"}}
```

| Émetteur | Événements | Réaction UI |
|---|---|---|
| O0/O4 | call.started, call.turn, call.ended | Afficher les tours disponibles, signaler si seul un résumé est reçu |
| C2/O1 | customer.created, job.created, job.updated | Centrer la carte et afficher la mission |
| O3/O5 | assignment.confirmed, stock.reserved | Relire planning et disponibilité |
| C3 | quote.created, order.confirmed | Afficher options puis engagement de démonstration |
| O6/C4 | report.confirmed, invoice.drafted | Actualiser la fiche et séparer brouillon et facturation |
| C6/C1 | fact.corrected, session.reset | Invalider le cache et gérer la nouvelle session |

Dédupliquer par session, epoch et seq. Ne jamais envoyer de téléphone, secret, contenu d’appel ou détail financier dans un flux non autorisé. L’horloge métier part le 1er décembre à 08 h Paris et avance avec le temps écoulé, indépendamment des délais réels de sécurité.
