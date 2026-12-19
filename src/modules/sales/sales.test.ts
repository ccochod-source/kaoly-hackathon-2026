import { test } from 'node:test'
import assert from 'node:assert/strict'
import type {Context, Row, Offer} from '../../lib/bo'
import { handlers } from './index'

function session(fields: Row = {}): Context & {revision:string;events:Row[]} {
  const events:Row[]=[]
  const rows = new Map<string,Row>([
    ['job:j',{version:1,site:'lyon',customerId:'c',status:'assigned',...fields}],
    ['part:p',{ref:'p',saleCents:100538}],
    ['equipment:e',{customerId:'c',contractId:'k'}],
    ['contract:k',{customerId:'c',statut:'actif',date_debut:'2026-01-01',date_fin:'2026-12-31',formule:'Premium'}]
  ])
  return {
    sessionId:crypto.randomUUID(), epoch:1, role:'dispatcher',revision:'fixture',events, locale:'fr', now:'2026-12-01T10:00:00+01:00',
    key:'test-key', requestId:'r', invoke:async()=>({}),
    store:{
      async get(kind,id){return rows.get(kind+':'+id) ?? null},
      async list(){return []},
      async commit({changes,response,events:batch}){
        for(const c of changes){
          const k = c.kind+':'+c.id
          assert.equal(rows.get(k)?.version ?? 0,c.expectedVersion)
          rows.set(k,{...c.payload as Row,version:Number(c.expectedVersion)+1})
        }
        events.push(...batch)
        return response
      }
    }
  }
}

const input = {jobId:'j',hours:1,parts:[]}
const quote = handlers['POST quotes']
const order = handlers['POST orders']
const track = handlers['GET tracking']
function accept(q: Row, i=0){
  return {quoteId:q.quoteId,offerId:(q.offers as Offer[])[i].offerId,confirm:true}
}

test('tarifs, références et contrat',async()=>{
  assert.equal((await quote(input,session())).totalCents,15500)
  const parts = [{ref:'p',qty:2}]
  assert.equal((await quote({...input,parts,hours:1.1},session({site:'idf'}))).totalCents,7900+13800+201076)
  assert.equal((await quote({...input,parts},session({equipmentId:'e'}))).totalCents,0)
  await assert.rejects(quote({...input,parts:[{ref:'unknown',qty:1}]},session()),{status:422})
})

test('simulation, remplacement de devis, confirmation et isolation', async()=>{
  const ctx = session()
  const first = await quote(input,ctx)
  const next = await quote({...input,options:{rentCents:500,months:12}},ctx)
  assert.equal((next.offers as Offer[])[1].totalCents,6000)
  await assert.rejects(order(accept(next),ctx),{code:'ASSIGNMENT_REQUIRED'})
  await assert.rejects(order(accept(first),ctx),{status:409})
  await assert.rejects(order({...accept(next),confirm:false},ctx),{status:422})
  await assert.rejects(order(accept(next),session()),{status:404})
  assert.equal(ctx.events.length,2)
  await reserve(ctx,next)
  await assert.rejects(order(accept(next,1),ctx),{code:'REVIEW_REQUIRED'})
  const result = await order(accept(next),ctx)
  assert.equal(result.status,'confirmed')
  assert.deepEqual(await order(accept(next),ctx),result)
  await assert.rejects(order(accept(next),{...ctx,key:'another'}),{status:409})
  assert.equal(ctx.events.filter(e=>e.kind==='order.confirmed').length,1)
  const saved = await ctx.store.get('order',String(result.orderId))
  assert.equal(saved?.assignmentId,'a')
  assert.equal(saved?.totalCents,15500)
})

test('suivi restreint et expiration',async()=>{
  const ctx = session()
  const q = await quote(input,ctx)
  const customer = {...ctx,role:'customer' as const}
  const jobId = String(q.trackingLink).split('=')[1]
  assert.equal((await track({jobId},customer)).status,'assigned')
  await assert.rejects(track({jobId:'j'},customer),{status:403})
  ctx.now='2026-12-03T10:00:00+01:00'
  await assert.rejects(order(accept(q),ctx),{status:409})
})

async function reserve(ctx:Context,q:Row,overrides:Row={}) {
  const job = await ctx.store.get('job','j')
  const start='2026-12-01T11:00:00+01:00'
  await ctx.store.commit({changes:[
    {kind:'job',id:'j',expectedVersion:q.version,payload:{...job,start,assignmentId:'a',confirmedQuoteId:q.quoteId}},
    {kind:'assignment',id:'a',expectedVersion:0,payload:{jobId:'j',technicianId:'t',start,
      end:'2026-12-01T12:00:00+01:00',...overrides}}
  ],events:[],response:{}})
}

for (const [site,base,long] of [['idf',17100,21700],['lyon',15500,19800]] as const) {
  test(site+' gross, net, rounded duration and evidence',async()=>{
    const ctx=session({site})
    const first=await quote(input,ctx)
    assert.equal(first.grossCents,base)
    assert.equal(first.coveredCents,0)
    const next=await quote({...input,hours:1.1},ctx)
    assert.equal(next.totalCents,long)
    assert.equal(next.version,3)
    assert.equal(next.revision,'fixture')
    assert.ok((next.evidence as Row[]).some(e=>String(e.file).endsWith('grille_tarifaire_2026.md') && e.id))
    assert.equal((await ctx.store.get('job','j'))?.durationMinutes,90)
    await assert.rejects(order(accept(first),ctx),{code:'QUOTE_STALE'})
  })
}

test('Confort excludes parts and ends at expiry',async()=>{
  const ctx=session({equipmentId:'e'})
  const contract=await ctx.store.get('contract','k')
  assert.ok(contract)
  contract.formule='Confort'
  const q=await quote(input,ctx)
  assert.deepEqual([q.grossCents,q.coveredCents,q.totalCents],[15500,15500,0])
  assert.ok((q.evidence as Row[]).some(e=>e.id==='k'))
  const withParts=await quote({...input,parts:[{ref:'p',qty:1}]},ctx)
  assert.equal(withParts.totalCents,100538)
  contract.date_fin='2026-11-30'
  const expired=await quote(input,ctx)
  assert.equal(expired.coveredCents,0)
  assert.equal(expired.totalCents,15500)
})

test('refusal and invalid assignment produce no order',async()=>{
  const ctx=session()
  const q=await quote(input,ctx)
  await assert.rejects(order({...accept(q),confirm:false},ctx),{status:422})
  assert.equal((await ctx.store.get('job','j'))?.assignmentId,undefined)
  await reserve(ctx,q,{jobId:'other'})
  await assert.rejects(order(accept(q),ctx),{code:'INVALID_ASSIGNMENT'})
  assert.deepEqual(ctx.events.map(e=>e.kind),['quote.created'])
})
