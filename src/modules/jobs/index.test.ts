import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { Context, Row, Store } from '../../lib/bo'
import { handlers } from './index'

function session() {
  const jobs:Row[] = []
  const store:Store = {
    async list(kind,filter) {
      assert.equal(kind,'job')
      return jobs.filter(j=>!filter.site || j.site === filter.site)
    },
    async get(kind,id) {
      if(kind === 'customer' && ['idf','lyon'].includes(id)) return {customerId:id,site:id}
      if(kind === 'equipment' && id === 'eq') return {customerId:'lyon',site:'lyon'}
      return jobs.find(j=>j.jobId === id) ?? null
    },
    async commit({changes,events,response}) {
      assert.equal(changes.length,1)
      const change = changes[0]
      assert.deepEqual([change.kind,change.id,change.expectedVersion],['job',response.jobId,0])
      assert.equal(events.length,1)
      assert.deepEqual([events[0].kind,events[0].entityId,events[0].version],['job.created',response.jobId,1])
      jobs.push(change.payload as Row)
      return response
    }
  }
  return {jobs,ctx:{role:'dispatcher',store} as Context}
}

const create = handlers['POST jobs']
const input = {customerId:'lyon',site:'lyon',symptoms:'Arrêt du froid avec marchandises exposées'}

test('procedure §2 and clarification',async ()=>{
  const {ctx} = session()
  for(const [symptoms,priority] of [
    [input.symptoms,'P1'],['Cuisine à l’arrêt en plein service','P1'],
    ['Perte de froid sans marchandise','P2'],['Panne du frigo vide','P2'],
    ['Entretien programmé','P3'],['Fuite','P2']
  ]) assert.equal((await create({...input,symptoms},ctx)).priority,priority)
  const {jobId,status} = await create({...input,symptoms:'Perte de froid'},ctx)
  assert.equal(status,'created')
  const result = await handlers['POST diagnosis']({jobId},ctx)
  assert.match(String(result.questions),/marchandises/)
  assert.deepEqual([result.causes,result.parts],[[],[]])
  assert.ok((result.evidence as Row[]).length)
})

test('ownership, roles and session isolation',async ()=>{
  const {ctx,jobs} = session()
  for(const invalid of [{site:'idf'},{site:'other'},{symptoms:' '},{equipmentId:'unknown'},
    {site:'idf',customerId:'idf',equipmentId:'eq'}])
    await assert.rejects(create({...input,...invalid},ctx),{status:422})
  await assert.rejects(create({...input,customerId:'missing'},ctx),{status:404})
  const director:Context = {...ctx,role:'director'}
  await assert.rejects(create(input,director),{status:403})
  assert.equal(jobs.length,0)
  const {jobId,version} = await create({...input,equipmentId:'eq'},ctx)
  assert.equal(version,1)
  const {job} = await handlers['GET job']({jobId},director)
  assert.equal((job as Row).equipmentId,'eq')
  await assert.rejects(handlers['GET job']({jobId},session().ctx),{status:404})
  for(const handler of Object.values(handlers))
    await assert.rejects(handler({...input,jobId},{...ctx,role:'customer'}),{status:403})
})

test('agency aggregates separate exported and demo jobs',async ()=>{
  const {ctx,jobs} = session()
  jobs.push({jobId:'planned',source:'export',site:'idf'})
  const {jobId} = await create(input,ctx)
  const {points,routes} = await handlers['GET map']({},ctx)
  const [paris,lyon] = points as Row[]
  assert.notDeepEqual(paris.coordinates,lyon.coordinates)
  assert.equal(paris.precision,'commune')
  assert.equal((paris.evidence as Row[])[0].id,'planned')
  assert.deepEqual(lyon.demoJobIds,[jobId])
  assert.deepEqual(routes,[])
  assert.deepEqual((await handlers['GET map']({site:'lyon'},ctx)).points,[lyon])
  assert.deepEqual((await handlers['GET jobs']({site:'idf'},ctx)).items,[jobs[0]])
})

test('qualification respects negative exposure and service statements', async ()=>{
  const {ctx} = session()
  for(const symptoms of [
    'Aucune marchandise exposée, simple bruit du compresseur.',
    'Perte de froid, les marchandises ne sont pas exposées.',
    'Panne frigorifique, pas d’arrêt du service en plein service.',
    'Fuite, pas de service bloqué.'
  ]) assert.equal((await create({...input,symptoms},ctx)).priority,'P2',symptoms)
})
