import { test } from 'node:test'
import assert from 'node:assert/strict'
import type {Context, Row, Offer} from '../../lib/bo'
import { handlers } from './index'

function session(fields: Row = {}): Context {
  const rows = new Map<string,Row>([
    ['job:j',{version:1,site:'lyon',customerId:'c',status:'assigned',...fields}],
    ['part:p',{ref:'p',saleCents:100538}],
    ['equipment:e',{customerId:'c',contractId:'k'}],
    ['contract:k',{customerId:'c',statut:'actif',date_debut:'2026-01-01',date_fin:'2026-12-31',formule:'Premium'}]
  ])
  return {
    sessionId:crypto.randomUUID(), epoch:1, role:'director', locale:'fr', now:'2026-12-01T10:00:00+01:00',
    key:'test-key', requestId:'r', invoke:async()=>({}),
    store:{
      async get(kind,id){return rows.get(kind+':'+id) ?? null},
      async list(){return []},
      async commit({changes,response}){
        for(const c of changes){
          const k = c.kind+':'+c.id
          assert.equal(rows.get(k)?.version ?? 0,c.expectedVersion)
          rows.set(k,{...c.payload as Row,version:Number(c.expectedVersion)+1})
        }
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
  await assert.rejects(order(accept(next,1),ctx),{status:409})
  await assert.rejects(order(accept(first),ctx),{status:409})
  await assert.rejects(order({...accept(next),confirm:false},ctx),{status:422})
  await assert.rejects(order(accept(next),session()),{status:404})
  assert.equal((await order(accept(next),ctx)).status,'confirmed')
  await assert.rejects(order(accept(next),ctx),{status:409})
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
