import Ajv from 'ajv'
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {sessionContext,type InvocationStore,type Transaction} from '../../server/store'
import {handlers} from './index'
import type {Context,Row} from '../../lib/bo'

test('reject request without cookie before connecting',async()=>{
 await assert.rejects(sessionContext(new Request('https://test.invalid'),'GET events',{after:0},'',()=>{}),{status:401})
})

test('join accepts optional fr/en locale and reset requires a new code',()=>{
 const paths=JSON.parse(readFileSync('implementation/shared/API-SPECIFICATION.yaml','utf8')).paths
 const ajv=new Ajv({strict:false})
 const join=ajv.compile({...paths['/sessions/join'].post.requestBody.content['application/json'].schema,additionalProperties:false})
 const body={role:'dispatcher',joinCode:crypto.randomUUID()}
 assert.ok(join(body))
 for(const locale of ['fr','en'])assert.ok(join({...body,locale}))
 assert.equal(join({...body,locale:'de'}),false)
 const reset=ajv.compile(paths['/sessions/reset'].post.responses[200].content['application/json'].schema)
 assert.equal(reset({epoch:2}),false)
 assert.ok(reset({epoch:2,joinCode:crypto.randomUUID()}))
})

const modulePath=process.env.BO_PGLITE_MODULE
test('PostgreSQL session lifecycle and atomic commands',{skip:!modulePath},async t=>{
 const {PGlite}=await import(modulePath!)
 const db=new PGlite()
 t.after(()=>db.close())
 await db.exec(readFileSync('supabase/migrations/001_store.sql','utf8'))
 await db.exec(readFileSync('supabase/migrations/002_booking.sql','utf8'))
 await db.exec(`insert into ref.records(revision,kind,source_id,payload) values
 ('fixture','shift','t-2026-12-01','{"technicianId":"t","status":"travail"}'),
 ('fixture','shift','off-2026-12-01','{"technicianId":"off","status":"conge"}')`)
 await db.exec("insert into ref.imports(revision) values('fixture');insert into ref.records(revision,kind,source_id,payload) values('fixture','job','source','{}')")
 const tx:Transaction=fn=>db.transaction((client:typeof db)=>fn(client.query.bind(client)))
 function browser(){
  let cookie=''
  let locale:unknown
  return async(route:string,input:Row,key:string=crypto.randomUUID())=>{
   const base=await sessionContext(new Request('https://test.invalid',{headers:{cookie}}),route,input,key,c=>cookie=c.split(';')[0],tx)
   assert.equal(base.revision,'fixture')
   if(route==='POST sessions/join')locale=input.locale??'fr'
   if(locale)assert.equal(base.locale,locale)
   return handlers[route]?handlers[route](input,{...base,requestId:'test',invoke:async()=>{throw new Error('unexpected invoke')}}):base.store
  }
 }
 const a=browser(),b=browser(),foreign=browser()
 const input={role:'director',locale:'fr'}
 const first=await a('POST sessions',input,'creation')
 assert.deepEqual(await a('POST sessions',input,'creation'),first)
 await foreign('POST sessions',input)
 const join={role:'dispatcher',joinCode:(first as Row).joinCode}
 await b('POST sessions/join',{...join,locale:'en'})
 await assert.rejects(browser()('POST sessions/join',{...join,locale:'de'}),{status:422})
 const store=await a('POST jobs',{site:'lyon'},'command') as InvocationStore
 const batch={changes:[{kind:'job',id:'j',expectedVersion:0,payload:{site:'lyon'}}],events:[{kind:'job.created',entityId:'j',version:1,payload:{}}],response:{ok:true}}
 assert.deepEqual(await Promise.all([store.commit(batch),store.commit(batch)]),[batch.response,batch.response])
 const nested=store.forInvocation('POST jobs','child',{site:'idf',symptoms:'test'})
 assert.equal(await nested.replay(),null)
 const child={...batch,changes:[{...batch.changes[0],id:'child',payload:{site:'idf'}}],events:[],response:{jobId:'child'}}
 await nested.commit(child)
 assert.deepEqual(await store.forInvocation('POST jobs','child',{symptoms:'test',site:'idf'}).replay(),child.response)
 assert.deepEqual(await nested.commit(child),child.response)
 assert.deepEqual(await store.replay(),batch.response)
 await assert.rejects(store.forInvocation('POST jobs','child',{site:'lyon'}).replay(),{status:409})
 assert.equal(await (await foreign('POST jobs',{site:'lyon'},'command') as InvocationStore).replay(),null)
 async function mutate(id:string,kind:string,payload:Row){
  const scoped=await a('POST '+kind,{id}) as Context['store']
  return scoped.commit({changes:[{kind,id,expectedVersion:0,payload}],events:[],response:{ok:true}})
 }
 const slot={jobId:'j',technicianId:'t',start:'2026-12-01T10:00:00+01:00',end:'2026-12-01T11:00:00+01:00'}
 await assert.rejects(mutate('off','assignment',{...slot,technicianId:'off'}),{status:409})
 const results=await Promise.allSettled([
  mutate('s1','assignment',slot),
  mutate('s3','assignment',{...slot,jobId:'child'})
 ])
 assert.equal(results.filter(r=>r.status==='fulfilled').length,1)
 for(const result of results) if(result.status==='rejected') assert.equal(result.reason.status,409)
 assert.equal((await store.list('assignment',{})).length,1)
 await assert.rejects(mutate('s2','assignment',{...slot,jobId:'source'}),{status:409})
 await mutate('s2','assignment',{...slot,jobId:'source',start:slot.end,end:'2026-12-01T12:00:00+01:00'})
 await db.exec(`insert into ref.records(revision,kind,source_id,payload) values('fixture','depot','part','{"stock_venissieux":1}')`)
 const part={ref:'part',site:'lyon',qty:1}
 await mutate('r1','reservation',part)
 await assert.rejects(mutate('r2','reservation',part),{status:409})
 const conflicting=await a('POST jobs',{site:'idf'},'command') as InvocationStore
 await assert.rejects(conflicting.commit(batch),{status:409})
 assert.equal((await store.get('job','j'))?.site,'lyon')
 assert.equal(((await b('GET events',{after:0})) as Row).cursor,1)
 assert.equal(((await foreign('GET events',{after:0})) as Row).cursor,0)
 await assert.rejects(b('POST sessions/reset',{confirm:true}),{status:403})
 await assert.rejects(a('POST sessions/reset',{confirm:false}),{status:422})
 const reset=await a('POST sessions/reset',{confirm:true},'reset-key') as Row
 assert.equal(reset.epoch,2)
 assert.match(String(reset.joinCode),/^[a-f0-9]{16}$/)
 assert.notEqual(reset.joinCode,join.joinCode)
 assert.deepEqual(await a('POST sessions/reset',{confirm:true},'reset-key'),reset)
 for(const preference of [{locale:'fr'},{locale:'en'},{}]){
  const member=browser()
  assert.deepEqual(await member('POST sessions/join',{...join,...preference,joinCode:reset.joinCode}),{sessionId:(first as Row).sessionId,epoch:2})
  await member('GET events',{after:0})
 }
 await assert.rejects(b('GET events',{after:0}),{status:401})
 await assert.rejects(store.commit(batch),{status:401})
 await assert.rejects(nested.replay(),{status:401})
 await assert.rejects(browser()('POST sessions/join',join),{status:401})
 const fresh=await a('GET jobs',{}) as Context['store']
 assert.deepEqual(await fresh.list('job',{}),[{id:'source',version:0}])
})
