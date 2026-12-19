# Matrice et branches

| Agent | Mission | Périmètre | Branche |
|---|---|---|---|
| [C0](../account-clement/agents/C0.md) | Socle et intégration | A1 | `codex/c0-health` |
| [C1](../account-clement/agents/C1.md) | Persistance et sessions | A5 | `codex/c1-sessions` |
| [C2](../account-clement/agents/C2.md) | Données et CRM | A1 A2 A3 A4 B4 | `codex/c2-crm` |
| [C3](../account-clement/agents/C3.md) | Offres et commandes | F1 F2 F3 F4 F9 F10 B7 | `codex/c3-sales` |
| [O0](../account-collaborator/agents/O0.md) | Téléphone et outils vocaux | B1 B2 B3 B7 B10 | `codex/o0-voice` |
| [O1](../account-collaborator/agents/O1.md) | Qualification et interventions | B5 B6 C7 C10 C11 E2 | `codex/o1-jobs` |
| [O2](../account-collaborator/agents/O2.md) | Carte et mobilité | C1 C2 C3 C4 C5 C11 | `codex/o2-map` |
| [O3](../account-collaborator/agents/O3.md) | Planification et affectation | C6 C7 C8 C9 C10 | `codex/o3-dispatch` |
| [C4](../account-clement/agents/C4.md) | Finance et cockpit | G1 G2 G3 G4 G5 G6 G7 G8 G9 G10 G11 G12 | `codex/c4-finance` |
| [C5](../account-clement/agents/C5.md) | Contrats et croissance | F5 F6 F7 F8 H6 | `codex/c5-contracts` |
| [C6](../account-clement/agents/C6.md) | Mémoire et assistant direction | A4 A5 A6 A7 | `codex/c6-brain` |
| [C7](../account-clement/agents/C7.md) | Tests et livraison | A1 | `codex/c7-qa` |
| [O4](../account-collaborator/agents/O4.md) | Voix navigateur et photo | B8 B9 B3 | `codex/o4-browser` |
| [O5](../account-collaborator/agents/O5.md) | Stocks et garanties | D1 D2 D3 D4 D5 D6 D7 E8 | `codex/o5-stock` |
| [O6](../account-collaborator/agents/O6.md) | Technicien et rapports | E1 E2 E3 E4 E5 E6 E7 | `codex/o6-field` |
| [O7](../account-collaborator/agents/O7.md) | Prévision et météo | H1 H2 H3 H4 H5 H7 | `codex/o7-risk` |

## Chaîne minimale

C0 route vers C1 et C2 → O0 ou O4 crée un client via C2 → O1 crée la mission → O3 propose puis réserve → C3 prépare et confirme → C1 publie → O2 affiche. O3 peut calculer un trajet de repli sans O2 et dégrader le critère stock si O5 est absent. C4 lit les faits sans attendre C6. C7 valide en continu. Aucun cycle d'appel synchrone. O6 appelle O5 puis C3 après confirmation, jamais l’inverse. Pour les étapes multi-domaines, persister le résultat de chaque étape et sa clé, reprendre seulement les étapes manquantes.
