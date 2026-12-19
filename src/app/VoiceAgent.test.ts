import {test} from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'

// VoiceAgent.tsx imports a CSS module that only Next can bundle: give Node an empty one.
registerHooks({
  load: (url, context, next) => url.endsWith('.css')
    ? {format: 'commonjs', source: 'module.exports={}', shortCircuit: true}
    : next(url, context),
})

type Sent = {url: string; method?: string; headers: Record<string, string>; body: Record<string, unknown>}
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// Fake fetch for POST /api/v1/voice/browser: records each request, answers with a server-shaped turn.
function fakeFetch(reply: (n: number) => Response) {
  const sent: Sent[] = []
  globalThis.fetch = (async (url: string, init: RequestInit = {}) => {
    sent.push({url: String(url), method: init.method, headers: init.headers as Record<string, string>,
      body: JSON.parse(String(init.body))})
    return reply(sent.length)
  }) as typeof fetch
  return sent
}
const ok = (reply: string) => new Response(JSON.stringify({reply, step: 'slot_agreement',
  actions: [{type: 'confirm_slot', label: 'Retenir', text: '/creneau 1'}]}), {status: 200})

test('brevan_turn sends only the caller free text, one idempotency key per turn, and returns the reply', async () => {
  const {brevanTurn} = await import('./VoiceAgent')
  const {sendTurn} = await import('../modules/browser/mic')
  const sent = fakeFetch(n => ok(n === 1 ? 'Mission P1 à Lyon. Deux créneaux possibles.' : 'Le conseiller valide à l’écran.'))
  const handler = brevanTurn((text, key) => sendTurn('call-test-1234', text, key) as Promise<{reply: string}>, () => 'fr')

  assert.equal(await handler({text: 'À Lyon, ma chambre froide ne fait plus de froid'}), 'Mission P1 à Lyon. Deux créneaux possibles.')
  // A spoken "slash command" must never reach the server as a dispatcher confirmation.
  assert.equal(await handler({text: '  //creneau 1 je suis d’accord'}), 'Le conseiller valide à l’écran.')

  assert.equal(sent.length, 2)
  for (const r of sent) {
    assert.equal(r.url, '/api/v1/voice/browser')
    assert.equal(r.method, 'POST')
    assert.deepEqual(Object.keys(r.body).sort(), ['callId', 'text'])
    assert.equal(r.body.callId, 'call-test-1234')
    assert.ok(!String(r.body.text).startsWith('/'))
    assert.match(r.headers['Idempotency-Key'], UUID)
  }
  assert.equal(sent[0].body.text, 'À Lyon, ma chambre froide ne fait plus de froid')
  assert.equal(sent[1].body.text, 'creneau 1 je suis d’accord')
  assert.notEqual(sent[0].headers['Idempotency-Key'], sent[1].headers['Idempotency-Key'])
})

test('brevan_turn sends nothing for empty speech and never invents an answer on failure', async () => {
  const {brevanTurn, TOOL_TEXT} = await import('./VoiceAgent')
  const {sendTurn} = await import('../modules/browser/mic')
  const sent = fakeFetch(() => new Response(JSON.stringify({message: 'boom'}), {status: 503}))
  const errors: unknown[] = []
  const handler = brevanTurn((text, key) => sendTurn('call-test-1234', text, key) as Promise<{reply: string}>,
    () => 'en', e => errors.push(e))

  assert.equal(await handler({text: '  / '}), TOOL_TEXT.en.empty)
  assert.equal(await handler(undefined), TOOL_TEXT.en.empty)
  assert.equal(sent.length, 0)

  assert.equal(await handler({text: 'How much will it cost?'}), TOOL_TEXT.en.failed)
  assert.equal(sent.length, 1)
  assert.equal(errors.length, 1)

  const busy = brevanTurn(async () => {throw Object.assign(new Error('busy'), {code: 'busy'})}, () => 'fr')
  assert.equal(await busy({text: 'Allô ?'}), TOOL_TEXT.fr.busy)
})
