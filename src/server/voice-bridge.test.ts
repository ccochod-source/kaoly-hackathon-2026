import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import type {Context} from '../lib/bo'
import {createVoiceBridge} from './voice-bridge'
import type {Transaction} from './store'

test('rejects invalid identity and permissions before database access',async()=>{
 const bridge=createVoiceBridge(async()=>assert.fail('unexpected query'),()=> 'fixture')
 await assert.rejects(bridge.createPair({role:'director'} as Context),{status:403})
 for(const [call,event] of [['','event'],['call',' '],['call\n','event']]){
  await assert.rejects(bridge.voiceContext(call,undefined,event,{callId:'other',role:'dispatcher'}),{status:401})
 }
 await assert.rejects(bridge.voiceContext('call','invalid','event',{}),{status:401})
})

const modulePath=process.env.BO_PGLITE_MODULE
test('atomic pairing, retry scope, expiration and reset',{skip:!modulePath},async t=>{
 const {PGlite}=await import(modulePath!)
 const db=new PGlite()
 t.after(()=>db.close())
 for(const migration of ['001_store','002_booking','003_voice']){
  await db.exec(readFileSync('supabase/migrations/'+migration+'.sql','utf8'))
 }
 const tx:Transaction=fn=>db.transaction((client:typeof db)=>fn(client.query.bind(client)))
 const {createPair,voiceContext}=createVoiceBridge(tx,()=> 'fixture')
 const a='00000000-0000-4000-8000-000000000001'
 const b='00000000-0000-4000-8000-000000000002'
 await db.query('insert into demo.sessions(id) values ($1),($2)',[a,b])
 const dispatcher=(sessionId:string)=>({sessionId,epoch:1,locale:'en',role:'dispatcher'} as Context)
 const issue=async(id:string)=>String((await createPair(dispatcher(id))).code)
 const connect=(call:string,code?:string,event='event')=>
  voiceContext(call,code,event,{sessionId:b,role:'director',epoch:7})
 await assert.rejects(connect('first'),{status:401})
 const code=await issue(a)
 const results=await Promise.allSettled(['first','second'].map(call=>connect(call,code)))
 assert.equal(results.filter(r=>r.status==='fulfilled').length,1)
 const winner=results[0].status==='fulfilled'?'first':'second'
 const base=await connect(winner)
 assert.equal(base.role,'dispatcher')
 assert.equal(base.locale,'en')
 assert.equal(base.sessionId,a)
 assert.equal(base.epoch,1)
 assert.equal((await connect(winner,code)).key,base.key)
 assert.notEqual((await connect(winner,undefined,'next')).key,base.key)
 assert.equal((await db.query('select count(*)::int as n from demo.members')).rows[0].n,1)
 const expired=await issue(a)
 await db.exec("update demo.pairings set expires_at=now()-interval '1 minute'")
 await assert.rejects(connect('late',expired),{status:401})
 assert.equal((await connect(winner)).sessionId,a)
 const other=await issue(b)
 await assert.rejects(connect(winner,other),{status:401})
 const pending=await issue(a)
 await tx(async q=>{
  await q('update demo.sessions set epoch=epoch+1 where id=$1',[a])
  await q('delete from demo.pairings where session_id=$1',[a])
 })
 await assert.rejects(base.store.list('job',{}),{status:401})
 await assert.rejects(createPair(dispatcher(a)),{status:401})
 await assert.rejects(connect('late',pending),{status:401})
 await assert.rejects(connect(winner),{status:401})
 await assert.rejects(connect(winner,other),{status:401})
 const isolated=await connect('third',other)
 assert.equal(isolated.sessionId,b)
 assert.notEqual(isolated.key,base.key)
})
