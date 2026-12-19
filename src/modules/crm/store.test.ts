import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {sessionContext,type Transaction} from '../../server/store'
import type {Context,Row} from '../../lib/bo'
import {handlers} from './index'

const modulePath=process.env.BO_PGLITE_MODULE
test('CRM filters, literal search, overrides and epoch isolation',{skip:!modulePath},async t=>{
  const {PGlite}=await import(modulePath!)
  const db=new PGlite()
  t.after(()=>db.close())
  for(const name of ['001_store','004_perf']){
    await db.exec(readFileSync('supabase/migrations/'+name+'.sql','utf8'))
  }
  await db.exec(`
    insert into ref.imports(revision) values ('old'),('current');
    insert into ref.records(revision,kind,source_id,payload) values
      ('old','customer','x','{"customerId":"x","name":"Étoile"}'),
      ('current','customer','c','{"customerId":"c","site":"lyon","aliases":["ext"],"aliasNames":["Étoile %_!"],"email":"private"}'),
      ('current','visit','v','{"customerId":"c"}');
    insert into ref.records(revision,kind,source_id,payload)
      select 'current','customer','row'||n,jsonb_build_object('name','Paris','site','idf','customerId','row'||n)
      from generate_series(1,35) n;
  `)
  const tx:Transaction=fn=>db.transaction((client:typeof db)=>fn(client.query.bind(client)))
  async function create():Promise<Context>{
    const base=await sessionContext(new Request('https://test.invalid'),'POST sessions',
      {role:'dispatcher'},crypto.randomUUID(),()=>{},tx)
    return {...base,requestId:'test',invoke:async()=>{throw new Error('unexpected invoke')}}
  }
  const a=await create(),b=await create()
  const search=async(ctx:Context,q:string,site?:string)=>
    (await handlers['GET customers']({q,site},ctx)).items as Row[]
  assert.equal((await search(a,'paris')).length,30)
  assert.deepEqual(await search(a,'etoile','idf'),[])
  assert.deepEqual((await search(a,'%_!','lyon')).map(r=>r.id),['c'])
  assert.deepEqual((await search(a,'etoile')).map(r=>r.id),['c'])
  assert.equal((await a.store.get('visit','v'))?.version,0)
  await db.query(`insert into demo.entities(session_id,epoch,kind,id,version,payload) values
    ($1,1,'visit','v',1,'{"customerId":"other"}'),
    ($1,1,'customer','c',1,'{"customerId":"c","name":"Replacement"}')`,[a.sessionId])
  assert.deepEqual(await a.store.list('visit',{customerId:'c'}),[])
  assert.equal((await a.store.get('visit','v'))?.customerId,'other')
  assert.deepEqual(await search(a,'etoile'),[])
  await assert.rejects(handlers['GET customer']({customerId:'ext'},a),{status:404})
  const detail=await handlers['GET customer']({customerId:'ext'},b)
  assert.equal((detail.visits as Row[]).length,1)
  assert.equal((detail.customer as Row).email,undefined)
  await db.query('update demo.sessions set epoch=2 where id=$1',[a.sessionId])
  await assert.rejects(search(a,'replacement'),{status:401})
  assert.deepEqual(await search(b,'replacement'),[])
})
