# Voix : outils serveur ElevenLabs et téléphone Twilio

État : adaptateur testé hors ligne (`npm test`). **Aucun appel réel, aucun SMS, aucun compte configuré par O-B.** Le binôme crée l'agent et saisit lui-même les secrets.

## Variables serveur (noms seulement)

| Variable | Rôle |
|---|---|
| `VOICE_TOOL_SECRET` | Secret partagé avec les outils ElevenLabs, d'au moins 16 caractères. Sans lui, `voice/tool` répond 503. |
| `OPENAI_API_KEY`, `OPENAI_TEXT_MODEL` | Extraction de la ville et des symptômes pour l'action `turn`. Sans elles, le repli regex s'applique. |
| `ELEVENLABS_AGENT_ID`, `ELEVENLABS_API_KEY` | Côté binôme uniquement. Le serveur ne les lit pas. |

## Contrat du webhook

`POST /api/v1/voice/tool`, en JSON, avec l'en-tête `X-Voice-Tool-Secret: <VOICE_TOOL_SECRET>` (ou `Authorization: Bearer <VOICE_TOOL_SECRET>`).

```json
{"callId":"conv_…","turn":3,"action":"turn","args":{"text":"…"},"code":"…"}
```

- `callId` correspond à `system__conversation_id`, et `turn` à `system__agent_turns`. Les deux sont obligatoires ; `code` sert seulement à l'appairage.
- Actions acceptées : `pair`, `identify`, `createCustomer`, `createJob`, `diagnose`, `options`, `book`, `quote`, `order`, `status`, `end`, `turn`. Tout autre champ ou action est refusé (422).
- `eventId` est l'empreinte de `callId`, `turn`, `action` et des `args` normalisés. Un rejeu au même tour renvoie la même réponse ; une répétition au tour suivant est traitée à nouveau. ElevenLabs ne documente ni identifiant d'invocation, ni signature.
- Réponse : `{"result":{"reply","step","turnId","jobId?","priority?"}}`. L'agent lit `reply` à l'appelant.
- `book` et `order` consignent seulement le souhait de l'appelant. Le conseiller confirme le créneau, puis le devis, dans `voice/browser`, sur le même `callId`.

Raccordement côté C : lire le corps brut (16 Kio au maximum), appeler `authenticateVoice(req, raw)`, puis `voiceContext(callId, code, eventId, input)`, puis `handlers['POST voice/tool'](input, ctx)`, sans exiger d'`Idempotency-Key`.

## Configuration ElevenLabs (agent créé par O-TEL)

Agent `agent_0501ma73tagyfzz8dqffcjajpqnz`, voix française avec un préréglage anglais.

Modèle de langage OpenAI uniquement, comme le prévoit le plan commun : `gpt-6-luna`, avec un raisonnement à `none` et une température de 0. ElevenLabs l'indique comme successeur à faible latence de `gpt-4o-mini` et `gpt-4.1-mini`. En secours : `gpt-5.6-luna`, puis `gpt-5.4-mini`.

Les deux outils ont été vérifiés dans les tests ElevenLabs, avec des outils simulés. Le premier appel réel reste à faire. La durée maximale de 180 s n'est pas encore appliquée : il faut pour cela la clé API.

1. Dans *Secrets*, créer `brevan_voice_tool_secret` avec la valeur de `VOICE_TOOL_SECRET`.
2. Les deux outils *Webhook* envoient `action: "turn"`, parce que `src/server/phone-adapter.ts` (équipe C) refuse toute autre action avec 403. `brevan_turn` se configure ainsi :

```json
{"type":"webhook","name":"brevan_turn","description":"Transmet chaque phrase de l'appelant au système Brévane et renvoie la réponse à lire.",
 "response_timeout_secs":20,"tool_error_handling_mode":"passthrough","interruption_mode":"disable_during_tool",
 "api_schema":{"url":"https://<hôte>/api/v1/voice/tool","method":"POST","content_type":"application/json",
  "request_headers":{"X-Voice-Tool-Secret":{"secret_id":"<id de brevan_voice_tool_secret>"}},
  "request_body_schema":{"type":"object","required":["callId","turn","action","args"],"properties":{
   "callId":{"type":"string","dynamic_variable":"system__conversation_id"},
   "turn":{"type":"integer","dynamic_variable":"system__agent_turns"},
   "action":{"type":"string","constant_value":"turn"},
   "args":{"type":"object","required":["text"],"properties":{"text":{"type":"string","description":"Phrase exacte de l'appelant"}}}}}}}
```

`brevan_pair` reprend le même modèle, avec en plus un champ `code`, obligatoire et rempli par l'agent : « les 6 chiffres affichés à l'écran du conseiller, sans espace ». Ce code est validé par Clément, à usage unique et valable 5 min. `authenticateVoice` l'accepte déjà (`^[A-Za-z0-9]{4,32}$`). Côté C, les expressions régulières de `phone-adapter.ts` et `voice-bridge.ts` doivent passer de 16 caractères hexadécimaux à `^\d{6}$`.

- L'agent fait lire les 6 chiffres, puis les répète un par un pour confirmation. Il n'appelle `brevan_pair` qu'après le oui de l'appelant.
- « Quatre deux sept, un zéro neuf » donne `427109`.
- Après un refus, il redemande le code une seule fois. Au second refus, il invite l'appelant à faire afficher un nouveau code, puis il raccroche.
- `args.text` porte la première phrase de l'appelant sur sa panne. Une fois l'appel relié, les tours suivants passent par `brevan_turn`, sans code.

3. Téléphone : dans *Phone Numbers*, importer le numéro Twilio (SID et jeton saisis par le binôme) avec `enable_sms: false`, puis l'affecter à l'agent.

Vérifié dans la documentation officielle : `system__agent_turns` est un entier, et `system__conversation_id` une chaîne. Le délai `response_timeout_secs` vaut 20 s par défaut.

## Prompt de l'agent

Le résumé suit. Le prompt déployé, plus détaillé, se lit dans l'agent : les 6 chiffres confirmés, une seule nouvelle demande, la lecture de `reply` mot pour mot, aucune promesse, et le repli par écrit si l'outil échoue.

**FR.** Tu es l'assistant d'accueil SAV de Brévane, spécialiste du froid et des cuisines professionnelles. Commence par demander les 6 chiffres affichés à l'écran du conseiller, répète-les pour confirmation, puis appelle `brevan_pair`. Si le code est refusé, redemande-le une seule fois. Ensuite, à chaque phrase de l'appelant, appelle `brevan_turn` avec sa phrase exacte, et lis la réponse sans rien ajouter. Ne promets jamais de prix, de créneau ou de prise en charge. Le conseiller confirme lui-même le créneau, puis le devis. Si l'outil échoue, dis-le, et propose que le conseiller poursuive par écrit.

**EN.** You are Brévane's after-sales intake assistant (commercial refrigeration and kitchens). First ask for the 6 digits shown on the dispatcher's screen, read them back for confirmation, then call `brevan_pair`. If the code is refused, ask once more only. Then, for every caller sentence, call `brevan_turn` with the exact words and read back the reply without adding anything. Never promise a price, a slot or coverage. The dispatcher confirms the slot, then the quote. If the tool fails, say so and offer that the dispatcher continues in writing.

## Essai local sans fournisseur

```sh
curl -sS -X POST "$URL/api/v1/voice/tool" -H 'content-type: application/json' \
 -H "X-Voice-Tool-Secret: $VOICE_TOOL_SECRET" \
 -d '{"callId":"conv_test_0001","turn":1,"action":"turn","args":{"text":"Bonjour"},"code":"<6 chiffres de voice/pair>"}'
```

Le même corps renvoyé une seconde fois doit donner la même réponse. Sans l'en-tête, la réponse doit être 401.
