import {test} from 'node:test'
import assert from 'node:assert/strict'
import type {Row} from '../../lib/bo'
import {authenticateVoice, createVoiceHandlers, handlers} from './index'
import {createHandlers} from '../browser/index'
import {context, fakeDomains, memoryStore, type Fake} from '../browser/testkit'

const SECRET = 'test-secret-0123456789'
const env = {VOICE_TOOL_SECRET:SECRET}
const CALL = 'conv_01jtestcall0001'
const req = (body:Row, headers:Record<string,string>={authorization:'Bearer '+SECRET}) => {
 const raw = JSON.stringify(body)
 return [new Request('https://test.invalid/api/v1/voice/tool',{method:'POST',headers:{'content-type':'application/json',...headers},body:raw}),raw] as const
}
const auth = (body:Row, headers?:Record<string,string>, e:Record<string,string|undefined>=env) => { const [r,raw] = req(body,headers); return authenticateVoice(r,raw,e) }
const tool = {callId:CALL,turn:3,action:'identify',args:{name:'Pausa Café',city:'Lyon 5e',symptoms:'chambre froide en panne, marchandise dedans'}}

test('authenticateVoice: 401 without or with a wrong secret, 503 when not configured', async () => {
 await assert.rejects(auth(tool,{}),{status:401})
 await assert.rejects(auth(tool,{authorization:'Bearer wrong-secret-0123456789'}),{status:401})
 await assert.rejects(auth(tool,{authorization:'Bearer '}),{status:401})
 await assert.rejects(auth(tool,undefined,{}),{status:503})
 assert.equal((await auth(tool,{'x-voice-tool-secret':SECRET})).action,'identify')
})

test('authenticateVoice: strict body, stable eventId per logical turn, distinct per action', async () => {
 const a = await auth(tool)
 assert.deepEqual({callId:a.callId,action:a.action,args:a.args},{callId:CALL,action:'identify',args:tool.args})
 assert.equal((await auth({...tool,args:{symptoms:tool.args.symptoms,city:'Lyon 5e',name:'Pausa Café'}})).eventId,a.eventId) // ordre des clés indifférent
 assert.notEqual((await auth({...tool,turn:4})).eventId,a.eventId) // répétition volontaire au tour suivant
 assert.notEqual((await auth({...tool,action:'status',args:{}})).eventId,a.eventId)
 assert.equal((await auth({...tool,code:'ab12cd34'})).code,'ab12cd34')
 for(const bad of [{...tool,turn:undefined},{...tool,action:'refund'},{...tool,extra:1},{...tool,callId:'x'},{...tool,args:[]}])
  await assert.rejects(auth(bad as Row),{status:422})
})

test('voice/tool: identical replay returns the same result; two actions in one call are both applied', async () => {
 const mem = memoryStore(), f:Fake = {calls:[],fail:{}}
 const invoke = fakeDomains(f)
 const ev1 = await auth(tool)
 const ctx = (key:string) => context(mem.store,invoke,{key})
 const r1 = await handlers['POST voice/tool'](ev1,ctx(ev1.eventId))
 const n = f.calls.length
 assert.deepEqual(await handlers['POST voice/tool'](ev1,ctx(ev1.eventId)),r1)
 assert.equal(f.calls.length,n)
 assert.match(String((r1.result as Row).reply),/fiche\(s\) trouvée\(s\)/)
 const ev2 = await auth({callId:CALL,turn:3,action:'status',args:{}})
 const r2 = await handlers['POST voice/tool'](ev2,ctx(ev2.eventId))
 assert.notEqual((r2.result as Row).turnId,(r1.result as Row).turnId)
 const history = await handlers['GET voice/history']({callId:CALL},context(mem.store,invoke))
 assert.deepEqual((history.items as Row[]).map(t=>t.speaker),['agent','assistant','agent','assistant'])
 await assert.rejects(handlers['GET voice/history']({callId:CALL},context(mem.store,invoke,{role:'technician' as never})),{status:403})
})

test('a phone tool call never books or orders; the dispatcher confirms on the same call', async () => {
 const mem = memoryStore(), f:Fake = {calls:[],fail:{}}
 const invoke = fakeDomains(f)
 const phone = async (turn:number, action:string, args:Row={}) => { const e = await auth({callId:CALL,turn,action,args}); return (await handlers['POST voice/tool'](e,context(mem.store,invoke,{key:e.eventId}))).result as Row }
 await phone(1,'identify',tool.args)
 const browser = createHandlers({extractor:()=>undefined})['POST voice/browser']
 const say = (text:string) => browser({text,callId:CALL},context(mem.store,invoke)) as Promise<{actions:Row[];step:string}>
 const pick = async (res:{actions:Row[]},type:string) => say(String(res.actions.find(a=>a.type===type)!.text))
 const found = await say('/reprendre')
 const eq = await pick(found,'choose_customer')
 const slots = await pick(eq,'choose_equipment')
 const asked = await phone(2,'book',{slot:1})
 assert.match(String(asked.reply),/Le conseiller le confirme/)
 await phone(3,'order',{offerId:'o-1'})
 assert.equal(f.calls.filter(c=>c.route==='POST dispatch/confirm'||c.route==='POST orders').length,0)
 const quote = await pick(slots,'confirm_slot')
 const done = await pick(quote,'accept_quote')
 assert.equal(done.step,'done')
 const end = await phone(4,'end')
 assert.match(String(end.reply),/Appel terminé/)
 assert.equal(mem.events.filter(e=>e.kind==='call.ended').length,1)
 // Un outil téléphonique ne peut pas viser une conversation du navigateur.
 await browser({text:'frigo en panne à Paris',callId:'browser-conv-01'},context(mem.store,invoke))
 const e = await auth({callId:'browser-conv-01',turn:1,action:'status',args:{}})
 await assert.rejects(handlers['POST voice/tool'](e,context(mem.store,invoke,{key:e.eventId})),{status:409})
})

test('turn relays caller speech to the text orchestrator; spoken slashes never become commands', async () => {
 const mem = memoryStore(), f:Fake = {calls:[],fail:{}}
 const invoke = fakeDomains(f)
 const h = createVoiceHandlers({extractor:()=>undefined})
 const say = async (turn:number, text:string) => { const e = await auth({callId:CALL,turn,action:'turn',args:{text}}); return (await h['POST voice/tool'](e,context(mem.store,invoke,{key:e.eventId}))).result as Row }
 assert.match(String((await say(1,'La chambre froide ne fait plus de froid, la marchandise est dedans, à Lyon')).reply),/nom de l’établissement/)
 await say(2,'Pausa Café')
 const r = await say(3,'/nouveau-client')
 assert.equal(r.step,'identify')
 assert.equal(f.calls.filter(c=>c.route==='POST customers').length,0)
})
