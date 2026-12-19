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

## Configuration ElevenLabs (non testée)

1. Créer l'agent, en français avec l'anglais en seconde langue, et y coller le prompt ci-dessous.
2. Dans *Secrets*, créer `brevan_voice_tool_secret` avec la valeur de `VOICE_TOOL_SECRET`.
3. Ajouter deux outils *Webhook*. Le premier, `brevan_turn`, se configure ainsi :

```json
{"type":"webhook","name":"brevan_turn","description":"Transmet chaque phrase de l'appelant au système Brévane et renvoie la réponse à lire.",
 "api_schema":{"url":"https://<hôte>/api/v1/voice/tool","method":"POST","content_type":"application/json",
  "request_headers":{"X-Voice-Tool-Secret":{"secret_id":"<id de brevan_voice_tool_secret>"}},
  "request_body_schema":{"type":"object","required":["callId","turn","action","args"],"properties":{
   "callId":{"type":"string","dynamic_variable":"system__conversation_id"},
   "turn":{"type":"integer","dynamic_variable":"system__agent_turns"},
   "action":{"type":"string","constant_value":"turn"},
   "args":{"type":"object","required":["text"],"properties":{"text":{"type":"string","description":"Phrase exacte de l'appelant"}}}}}}}
```

Le second, `brevan_pair`, reprend le même modèle avec `action` fixé à `"pair"`. Ses `args` sont vides, et un champ `code` (chaîne, rempli par l'agent) porte le code lu par l'appelant.

4. Téléphone : dans *Phone Numbers*, importer le numéro Twilio (SID et jeton saisis par le binôme), puis l'affecter à l'agent. Aucun SMS.

Points à vérifier dans l'interface avant le premier appel :
- `constant_value` sur une propriété simple ;
- le type réel (chaîne ou nombre) de `system__agent_turns`, que le serveur accepte sous les deux formes ;
- le délai `response_timeout_secs`, qui vaut 20 s par défaut.

## Prompt de l'agent

**FR.** Tu es l'assistant d'accueil SAV de Brévane, spécialiste du froid et des cuisines professionnelles. Commence par demander le code affiché à l'écran du conseiller, puis appelle `brevan_pair`. Ensuite, à chaque phrase de l'appelant, appelle `brevan_turn` avec sa phrase exacte, et lis la réponse sans rien ajouter. Ne promets jamais de prix, de créneau ou de prise en charge. Le conseiller confirme lui-même le créneau, puis le devis. Si l'outil échoue, dis-le, et propose que le conseiller poursuive par écrit.

**EN.** You are Brévane's after-sales intake assistant (commercial refrigeration and kitchens). First ask for the code shown on the dispatcher's screen and call `brevan_pair`. Then, for every caller sentence, call `brevan_turn` with the exact words and read back the reply without adding anything. Never promise a price, a slot or coverage. The dispatcher confirms the slot, then the quote. If the tool fails, say so and offer that the dispatcher continues in writing.

## Essai local sans fournisseur

```sh
curl -sS -X POST "$URL/api/v1/voice/tool" -H 'content-type: application/json' \
 -H "X-Voice-Tool-Secret: $VOICE_TOOL_SECRET" \
 -d '{"callId":"conv_test_0001","turn":1,"action":"pair","args":{},"code":"<code>"}'
```

Le même corps renvoyé une seconde fois doit donner la même réponse. Sans l'en-tête, la réponse doit être 401.
