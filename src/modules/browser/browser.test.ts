import {test} from 'node:test'
import assert from 'node:assert/strict'
import type {Context, Row, Store} from '../../lib/bo'
import {handlers as jobs} from '../jobs'
import {createHandlers} from './index'
import {loadCall} from './orchestrator'
import {exposureUnknown, extract, openaiExtractor, regexExtract, siteOf, yesNo} from './extract'
import {context, fakeDomains, fakeHandlers, memoryStore, type Fake} from './testkit'

const CALL = 'conv-0001-abcd'
// Doublures des autres domaines, sauf POST jobs et POST diagnosis qui passent par le vrai module jobs (qualify()).
function withJobs(f:Fake) {
 const fake = fakeDomains(f), rows = new Map<string,Row>()
 const store:Store = {
  async list(){return [...rows.values()]},
  async get(kind,id){
   if(kind==='customer') return {customerId:id,site:id.startsWith('411LY')?'lyon':'idf'}
   if(kind==='equipment') return {customerId:'411LY0100',site:'lyon'}
   return rows.get(id) ?? null
  },
  async commit({changes,response}){for(const c of changes) rows.set(String(c.id),c.payload as Row); return response}
 }
 return async (route:string, input:Row) => {
  if(route!=='POST jobs' && route!=='POST diagnosis') return fake(route,input)
  f.calls.push({route,input})
  return jobs[route](input,{role:'dispatcher',locale:'fr',store} as Context)
 }
}
function rig(o:{fail?:Record<string,number[]>;extractor?:()=>undefined|((t:string)=>Promise<Row>);candidates?:Row[];jobs?:boolean;locale?:'fr'|'en'}={}) {
 const mem = memoryStore()
 const f:Fake = {calls:[],fail:o.fail??{},candidates:o.candidates}
 const invoke = o.jobs ? withJobs(f) : fakeDomains(f)
 const h = createHandlers({extractor:(o.extractor ?? (()=>undefined)) as never})
 const say = (text:string, key?:string, role?:'dispatcher'|'director') =>
  h['POST voice/browser']({text,callId:CALL},context(mem.store,invoke,{key,role,locale:o.locale})) as Promise<Row & {reply:string;actions:Row[]}>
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
 assert.match((await r.say('Lyon')).reply,/marchandises sont-elles exposées/) // frigo en panne, rien sur la marchandise
 assert.match((await r.say('Non')).reply,/nom de l’établissement/)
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
 await r.say('/exposition non')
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
 const r2b = await other(new Request('https://test.invalid/api/v1/voice/browser',{method:'POST',headers:{'content-type':'application/json','idempotency-key':crypto.randomUUID()},body:JSON.stringify({text:'/exposition non',callId:'conv-0002-abcd'})}))
 assert.equal(r2b.status,200)
 const r3 = await other(new Request('https://test.invalid/api/v1/voice/browser',{method:'POST',headers:{'content-type':'application/json','idempotency-key':crypto.randomUUID()},body:JSON.stringify({text:'Pausa',callId:'conv-0002-abcd'})}))
 assert.equal(r3.status,503) // GET customers absent : erreur honnête, rien de simulé
 assert.equal((await r3.json()).code,'HTTP_503')
})

// I3 · procédure §2 : perte de froid sans mention de marchandise ni de service bloqué.
async function toSlots(r:ReturnType<typeof rig>) {
 const found = await r.say('Pausa Café')
 const eq = await r.say(r.cmd(found,'choose_customer'))
 return r.say(r.cmd(eq,'choose_equipment'))
}
const stateOf = async (r:ReturnType<typeof rig>) => (await loadCall(context(r.mem.store,fakeDomains(r.f)),CALL)).state

test('exposure detection mirrors jobs; the answer is read without AI', () => {
 for(const [text,ask] of [['À Lyon, la chambre froide ne fait plus de froid.',true],['the walk-in stopped cooling',true],
  ['chambre froide en panne, marchandise exposée',false],['plus de froid, service bloqué',false],['perte de froid, chambre vide',false],['four en panne',false]] as const)
  assert.equal(exposureUnknown(text),ask,text)
 for(const [text,answer] of [['Oui','yes'],['oui, tout est dedans','yes'],['La marchandise est dedans','yes'],['le service est bloqué','yes'],['Yes','yes'],
  ['Non','no'],['non, rien','no'],['La marchandise n’est pas exposée','no'],['No, it is empty','no'],['Nothing','no'],
  ['Je ne sais pas',undefined],['oui et non',undefined],['peut-être',undefined],['I don’t know',undefined],['Pausa Café',undefined]] as const)
  assert.equal(yesNo(text),answer,text)
})

test('I3 FR: cold loss without goods is asked before POST jobs; yes gives P1, no gives P2, priority from jobs', async () => {
 for(const [answer,priority] of [['Oui, toute la marchandise est dedans','P1'],['/exposition oui','P1'],['Non, la chambre est vide','P2'],['/exposition non','P2']] as const) {
  const r = rig({jobs:true})
  const q = await r.say('À Lyon, la chambre froide ne fait plus de froid.')
  assert.equal(q.step,'exposure')
  assert.equal(q.reply,'Perte de froid notée. Des marchandises sont-elles exposées ou le service est-il bloqué ?')
  assert.deepEqual(q.actions.map(a=>a.text),['/exposition oui','/exposition non'])
  assert.equal(r.f.calls.length,0)
  assert.match((await r.say(answer)).reply,/nom de l’établissement/,answer)
  const slots = await toSlots(r)
  assert.equal(slots.priority,priority,answer)
  assert.equal(slots.step,'slot_agreement',answer) // plus aucune question en suspens côté jobs
  assert.match(String(r.f.calls.find(c=>c.route==='POST jobs')!.input.symptoms),priority==='P1'?/marchandises exposées ou service bloqué/:/aucune marchandise exposée/)
  assert.deepEqual(['POST jobs','POST diagnosis','POST dispatch/options'].map(r.count),[1,1,1])
 }
})

test('I3 FR: an unclear answer is asked again once, then jobs keeps P2 and its question is relayed before dispatch/options', async () => {
 const r = rig({jobs:true})
 await r.say('À Lyon, la chambre froide ne fait plus de froid.')
 const again = await r.say('Je ne sais pas')
 assert.equal(again.step,'exposure')
 assert.match(again.reply,/^Je n’ai pas compris la réponse\. Des marchandises sont-elles exposées ou le service est-il bloqué \? Répondez par oui ou par non\.$/)
 const moved = await r.say('Peut-être')
 assert.match(moved.reply,/^Exposition non confirmée.*nom de l’établissement/)
 const relay = await toSlots(r)
 assert.deepEqual([relay.step,relay.priority],['questions','P2'])
 assert.match(relay.reply,/à demander au client : Des marchandises sont-elles exposées \?/)
 assert.deepEqual(['POST quotes','POST dispatch/options'].map(r.count),[0,0])
 const slots = await r.say('Oui, la marchandise est dedans')
 assert.equal(slots.step,'slot_agreement')
 assert.deepEqual(['POST jobs','POST dispatch/options'].map(r.count),[1,1])
 assert.deepEqual((await stateOf(r))?.answers,['Oui, la marchandise est dedans'])
})

test('I3: a sentence that already mentions exposed goods or blocked service gives P1 without the question, FR and EN', async () => {
 for(const [text,locale,ask] of [['À Lyon, la chambre froide ne fait plus de froid et la marchandise est exposée.','fr',/nom de l’établissement/],
  ['À Lyon, plus de froid en chambre froide, service bloqué.','fr',/nom de l’établissement/],
  ['In Lyon, the cold room stopped cooling and the goods are exposed.','en',/name of the business/]] as const) {
  const r = rig({jobs:true,locale})
  const first = await r.say(text)
  assert.equal(first.step,'identify',text)
  assert.match(first.reply,ask)
  const slots = await toSlots(r)
  assert.deepEqual([slots.priority,slots.step],['P1','slot_agreement'],text)
 }
})

test('I3 EN: same question in English; yes gives P1, no gives P2, unclear is asked again', async () => {
 for(const [answer,priority] of [['Yes, the stock is inside','P1'],['/exposure yes','P1'],['No, it is empty','P2'],['/exposure no','P2']] as const) {
  const r = rig({jobs:true,locale:'en'})
  const q = await r.say('In Lyon, the walk-in cold room stopped cooling.')
  assert.equal(q.step,'exposure')
  assert.equal(q.reply,'Cooling loss noted. Are any goods exposed, or is service blocked?')
  assert.equal(r.f.calls.length,0)
  assert.match((await r.say(answer)).reply,/name of the business/,answer)
  assert.equal((await toSlots(r)).priority,priority,answer)
 }
 const u = rig({jobs:true,locale:'en'})
 await u.say('In Lyon, the walk-in cold room stopped cooling.')
 assert.match((await u.say('I don’t know')).reply,/^I did not catch the answer\. Are any goods exposed/)
 assert.match((await u.say('Maybe')).reply,/^Exposure not confirmed.*name of the business/)
})

test('I3: replaying the answer to the question is idempotent', async () => {
 const r = rig({jobs:true})
 await r.say('À Lyon, la chambre froide ne fait plus de froid.')
 const a = await r.say('Non','key-exposure-1')
 assert.deepEqual(await r.say('Non','key-exposure-1'),a)
 await assert.rejects(r.say('Oui','key-exposure-1'),{status:409})
 const s = await stateOf(r)
 assert.equal(s?.exposure,'no')
 assert.equal(s?.symptoms?.split('aucune marchandise exposée').length,2) // ajoutée une seule fois
 assert.equal((await toSlots(r)).priority,'P2')
 assert.deepEqual(await r.say('Non','key-exposure-1'),a) // même réponse après la mission, rien de réappliqué
 assert.equal(r.count('POST jobs'),1)
 assert.equal((await stateOf(r))?.symptoms,s?.symptoms)
})

test('questions returned by POST diagnosis are relayed before dispatch/options; /continuer goes on', async () => {
 const r = rig()
 r.f.questions = ['Quelle est la référence de la machine ?']
 await r.say('Notre chambre froide ne fait plus de froid, toute la marchandise est dedans. On est à Lyon 5e.')
 const relay = await toSlots(r)
 assert.equal(relay.step,'questions')
 assert.match(relay.reply,/priorité P1\. Avant les créneaux, à demander au client : Quelle est la référence de la machine \?/)
 assert.deepEqual(['POST quotes','POST dispatch/options'].map(r.count),[0,0])
 assert.match((await r.say('/creneau 1 n1')).reply,/hors étape/)
 const slots = await r.say(r.cmd(relay,'continue'))
 assert.equal(slots.step,'slot_agreement')
 assert.deepEqual(['POST diagnosis','POST dispatch/options'].map(r.count),[1,1])
 assert.match((await r.say('/continuer')).reply,/hors étape/)
})
