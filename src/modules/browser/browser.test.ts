import {test} from 'node:test'
import assert from 'node:assert/strict'
import type {Row} from '../../lib/bo'
import {createHandlers} from './index'
import {extract, openaiExtractor, regexExtract, siteOf} from './extract'
import {context, fakeDomains, fakeHandlers, memoryStore, type Fake} from './testkit'

const CALL = 'conv-0001-abcd'
function rig(o:{fail?:Record<string,number[]>;extractor?:()=>undefined|((t:string)=>Promise<Row>);candidates?:Row[]}={}) {
 const mem = memoryStore()
 const f:Fake = {calls:[],fail:o.fail??{},candidates:o.candidates}
 const invoke = fakeDomains(f)
 const h = createHandlers({extractor:(o.extractor ?? (()=>undefined)) as never})
 const say = (text:string, key?:string, role?:'dispatcher'|'director') =>
  h['POST voice/browser']({text,callId:CALL},context(mem.store,invoke,{key,role})) as Promise<Row & {reply:string;actions:Row[]}>
 const count = (r:string) => f.calls.filter(c=>c.route===r).length
 const cmd = (res:{actions:Row[]}, type:string, i=0) => String(res.actions.filter(a=>a.type===type)[i].text)
 return {mem,f,say,count,cmd,h}
}

async function toQuote(r:ReturnType<typeof rig>) {
 await r.say('Notre chambre froide ne fait plus de froid, toute la marchandise est dedans. On est à Lyon 5e.')
 const found = await r.say('Pausa Café')
 const eq = await r.say(r.cmd(found,'choose_customer'))
 const slots = await r.say(r.cmd(eq,'choose_equipment'))
 const quote = await r.say(r.cmd(slots,'confirm_slot'))
 return {found,eq,slots,quote}
}

test('regex fallback: city, site and symptoms', () => {
 assert.equal(siteOf('Lyon 3e'),'lyon')
 assert.equal(siteOf('69200'),'lyon')
 assert.equal(siteOf('Gennevilliers'),'idf')
 assert.equal(siteOf('Gare de Lyon, Paris 12e'),'idf')
 assert.equal(siteOf('Marseille'),undefined)
 assert.equal(regexExtract('le frigo est en panne').symptoms,'le frigo est en panne')
 assert.equal(regexExtract('bonjour').symptoms,undefined)
})

test('cold loss with goods in Lyon: P1 from jobs, slot then quote consent, one booking and one order', async () => {
 const r = rig()
 const first = await r.say('Notre chambre froide ne fait plus de froid, toute la marchandise est dedans. On est à Lyon 5e.')
 assert.match(first.reply,/nom de l’établissement/)
 assert.equal(r.f.calls.length,0)
 const found = await r.say('Pausa Café')
 assert.equal(found.actions.filter(a=>a.type==='choose_customer').length,2) // homonymes : jamais d'association automatique
 const eq = await r.say(r.cmd(found,'choose_customer'))
 assert.equal(eq.step,'equipment')
 const slots = await r.say(r.cmd(eq,'choose_equipment'))
 const job = r.f.calls.find(c=>c.route==='POST jobs')!.input
 assert.deepEqual({site:job.site,customerId:job.customerId,equipmentId:job.equipmentId},{site:'lyon',customerId:'411LY0100',equipmentId:'EQ-000123'})
 assert.match(String(job.symptoms),/marchandise/)
 assert.equal(slots.priority,'P1')
 assert.equal(slots.step,'slot_agreement')
 assert.equal(r.count('POST dispatch/confirm'),0) // options en lecture seule
 const quote = await r.say(r.cmd(slots,'confirm_slot'))
 assert.match(quote.reply,/brut 155,00\s€.*net 155,00\s€ HT/)
 assert.equal(r.count('POST dispatch/confirm'),0)
 const done = await r.say(r.cmd(quote,'accept_quote'))
 assert.equal(done.step,'done')
 const confirm = r.f.calls.find(c=>c.route==='POST dispatch/confirm')!.input
 assert.deepEqual(confirm,{jobId:'job-1',technicianId:'E042',start:'2026-12-01T10:00:00+01:00',version:2,quoteId:'q-1',confirm:true})
 assert.deepEqual(r.f.calls.find(c=>c.route==='POST orders')!.input,{quoteId:'q-1',offerId:'o-1',confirm:true})
 assert.deepEqual(['POST jobs','POST dispatch/confirm','POST orders'].map(r.count),[1,1,1])
 const kinds = r.mem.events.map(e=>e.kind)
 assert.equal(kinds.filter(k=>k==='call.started').length,1)
 assert.ok(r.mem.events.every(e=>!('text' in (e.payload as Row)))) // aucun contenu d'appel dans le flux
})

test('ambiguous request asks for precision and calls nothing', async () => {
 const r = rig()
 assert.match((await r.say('Bonjour, j’ai un souci')).reply,/quelle ville.*que se passe-t-il/)
 assert.match((await r.say('Le frigo est en panne, on est à Paris ou à Lyon, je ne sais plus')).reply,/plusieurs villes/)
 assert.match((await r.say('Lyon')).reply,/nom de l’établissement/)
 assert.equal(r.f.calls.length,0)
})

test('refusal: no booking and no order', async () => {
 const r = rig()
 const {quote} = await toQuote(r)
 const out = await r.say(r.cmd(quote,'refuse'))
 assert.equal(out.step,'refused')
 assert.equal(r.count('POST dispatch/confirm')+r.count('POST orders'),0)
 assert.match((await r.say(r.cmd(quote,'accept_quote'))).reply,/hors étape|Refus/)
 assert.equal(r.count('POST dispatch/confirm'),0)
})

test('free speech or a partial transcript never confirms', async () => {
 const r = rig()
 await r.say('Notre chambre froide ne fait plus de froid, la marchandise est dedans, Lyon.')
 const found = await r.say('Pausa Café')
 const eq = await r.say(r.cmd(found,'choose_customer'))
 await r.say(r.cmd(eq,'choose_equipment'))
 const out = await r.say('oui oui d’accord je confirme')
 assert.match(out.reply,/validation du conseiller/)
 assert.equal(out.step,'slot_agreement')
 await assert.rejects(r.say('/creneau 1 n1',undefined,'director'),{status:403})
 assert.equal(r.count('POST dispatch/confirm'),0)
})

test('resume on the same job after an interruption, without a second customer, job or booking', async () => {
 const r = rig({fail:{'POST orders':[503]}})
 const {quote} = await toQuote(r)
 await assert.rejects(r.say(r.cmd(quote,'accept_quote')),{status:503})
 // Nouvelle instance du handler (micro en échec, reprise au clavier) : même callId, même dossier.
 const again = await createHandlers({extractor:()=>undefined})['POST voice/browser']({text:'/reprendre',callId:CALL},context(r.mem.store,fakeDomains(r.f)))
 assert.equal(again.step,'done')
 assert.equal(again.jobId,'job-1')
 assert.deepEqual(['POST customers','POST jobs','POST dispatch/confirm','POST orders'].map(r.count),[0,1,1,2])
})

test('replay: same key returns the same response, different body is a conflict', async () => {
 const r = rig()
 await r.say('Notre chambre froide ne fait plus de froid, la marchandise est dedans, Lyon.')
 const a = await r.say('Pausa Café','key-replay-1')
 const n = r.f.calls.length
 assert.deepEqual(await r.say('Pausa Café','key-replay-1'),a)
 assert.equal(r.f.calls.length,n)
 await assert.rejects(r.say('Autre nom','key-replay-1'),{status:409})
})

test('slot conflict: new options, new quote, new consent; stale buttons are refused', async () => {
 const r = rig({fail:{'POST dispatch/confirm':[409]}})
 const {quote} = await toQuote(r)
 const out = await r.say(r.cmd(quote,'accept_quote'))
 assert.match(out.reply,/vient d’être pris/)
 assert.equal(out.step,'slot_agreement')
 assert.equal(r.count('POST quotes'),2)
 assert.match((await r.say(r.cmd(quote,'accept_quote'))).reply,/plus valable/)
 const q2 = await r.say(r.cmd(out,'confirm_slot'))
 const done = await r.say(r.cmd(q2,'accept_quote'))
 assert.equal(done.step,'done')
 assert.equal(r.f.calls.filter(c=>c.route==='POST orders')[0].input.quoteId,'q-2')
})

test('duration change recomputes the quote; no technician means explicit escalation', async () => {
 const r = rig()
 await toQuote(r)
 const out = await r.say('/duree 1,1')
 assert.equal(r.f.calls.filter(c=>c.route==='POST quotes')[1].input.hours,1.1)
 assert.match(out.reply,/Durée estimée 1.1 h/)
 assert.equal(out.step,'slot_agreement')
 const e = rig({candidates:[]})
 await e.say('Chambre froide en panne, marchandise dedans, Vénissieux.')
 const found = await e.say('Pausa Café')
 const eq = await e.say(e.cmd(found,'choose_customer'))
 const last = await e.say(e.cmd(eq,'choose_equipment'))
 assert.equal(last.step,'escalated')
 assert.match(last.reply,/aucun technicien disponible/)
 assert.equal(e.count('POST dispatch/confirm'),0)
})

test('new demo customer is created only on explicit dispatcher request', async () => {
 const r = rig()
 await r.say('Le congélateur fait un bruit et ne refroidit plus, Paris 11e.')
 const none = await r.say('Le Bistrot Inconnu')
 assert.equal(none.actions.filter(a=>a.type==='choose_customer').length,0)
 assert.equal(r.count('POST customers'),0)
 assert.match((await r.say('/nouveau-client')).reply,/adresse/)
 await r.say('12 rue Oberkampf')
 assert.deepEqual(r.f.calls.find(c=>c.route==='POST customers')!.input,{name:'Le Bistrot Inconnu',city:'Paris',address:'12 rue Oberkampf',site:'idf'})
})

test('OpenAI is injectable; on failure the regex fallback applies; the model never sets the site alone', async () => {
 const ai = async () => ({city:'Lyon',symptoms:'arrêt du froid, marchandise exposée'})
 assert.deepEqual(await extract('allo',ai),{city:'Lyon',symptoms:'arrêt du froid, marchandise exposée',sites:['lyon'],source:'openai'})
 assert.equal((await extract('frigo en panne à Lyon',async()=>{throw new Error('down')})).source,'regex')
 assert.deepEqual((await extract('allo',async()=>({city:'Marseille'}))).sites,[])
 let sent:Row = {}
 const fetcher = (async (_u:string,init:RequestInit) => { sent = JSON.parse(String(init.body)); return Response.json({choices:[{message:{content:'{"city":"Paris","symptoms":"vitrine en panne"}'}}]}) }) as typeof fetch
 const x = openaiExtractor({OPENAI_API_KEY:'test-key',OPENAI_TEXT_MODEL:'test-model'},fetcher)!
 assert.deepEqual(await x('ma vitrine est en panne à Paris'),{city:'Paris',symptoms:'vitrine en panne'})
 assert.equal(sent.model,'test-model')
 assert.equal(openaiExtractor({}),undefined)
})

test('HTTP through the real router: frozen schemas on every nested call, honest 503 when a domain is missing', async () => {
 const {createRouter} = await import('../../server/http')
 const mem = memoryStore(), f:Fake = {calls:[],fail:{}}
 const mine = createHandlers({extractor:()=>undefined})
 const session = (role:'dispatcher'|'director') => async () => ({role,store:mem.store,sessionId:'s',revision:'r',epoch:1,locale:'fr' as const,now:'2026-12-01T08:03:00+01:00',key:''})
 const post = (serve:(r:Request)=>Promise<Response>, text:string) => serve(new Request('https://test.invalid/api/v1/voice/browser',{method:'POST',headers:{'content-type':'application/json','idempotency-key':crypto.randomUUID()},body:JSON.stringify({text,callId:CALL})}))
 const full = createRouter({...fakeHandlers(f),...mine},session('dispatcher'))
 const json = async (t:string) => { const r = await post(full,t); assert.equal(r.status,200,t); return r.json() as Promise<{reply:string;actions:Row[];step:string}> }
 await json('Chambre froide en panne, toute la marchandise est dedans, Lyon 3e.')
 const found = await json('Pausa Café')
 const eq = await json(String(found.actions[0].text))
 const slots = await json(String(eq.actions[0].text))
 const quote = await json(String(slots.actions[0].text))
 const done = await json(String(quote.actions[0].text))
 assert.equal(done.step,'done')
 assert.equal((await post(createRouter(mine,session('director')),'allo')).status,403)
 const partial = createRouter(mine,session('dispatcher')) // autres domaines absents
 await post(partial,'/reprendre').then(r=>assert.equal(r.status,200)) // dossier terminé : rien à appeler
 const other = createRouter(mine,session('dispatcher'))
 const r2 = await other(new Request('https://test.invalid/api/v1/voice/browser',{method:'POST',headers:{'content-type':'application/json','idempotency-key':crypto.randomUUID()},body:JSON.stringify({text:'Frigo en panne, Paris 11e',callId:'conv-0002-abcd'})}))
 assert.equal(r2.status,200)
 const r3 = await other(new Request('https://test.invalid/api/v1/voice/browser',{method:'POST',headers:{'content-type':'application/json','idempotency-key':crypto.randomUUID()},body:JSON.stringify({text:'Pausa',callId:'conv-0002-abcd'})}))
 assert.equal(r3.status,503) // GET customers absent : erreur honnête, rien de simulé
 assert.equal((await r3.json()).code,'HTTP_503')
})
