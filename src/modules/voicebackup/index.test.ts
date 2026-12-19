import {test} from 'node:test'
import assert from 'node:assert/strict'
import type {Context, Row, Store} from '../../lib/bo'
import {fallbackHandlers} from './index'

function session(candidates:Row[] = []) {
  const calls:{route:string,input:Row}[] = []
  const records = new Map<string,Row>()
  const store:Store = {
    forInvocation(){return store},
    async list(){return []},
    async get(_,id){return records.get(id) ?? null},
    async commit({changes,events,response}){
      const [change] = changes
      const id = String(change.id)
      if((records.get(id)?.version ?? 0)!==change.expectedVersion)
        throw Object.assign(new Error(),{status:409})
      assert.equal(events[0].entityId,id)
      records.set(id,change.payload as Row)
      return response
    }
  }
  const results:Record<string,Row> = {
    'POST customers':{customerId:'c'},
    'POST jobs':{jobId:'j',version:1,priority:'P1'},
    'POST quotes':{quoteId:'q',version:2,grossCents:17100},
    'POST dispatch/options':{candidates}
  }
  const ctx:Context = {
    sessionId:'s',epoch:1,role:'dispatcher',locale:'fr',now:'',requestId:'',key:'k',store,
    async invoke(route,input){
      calls.push({route,input})
      assert.ok(Object.hasOwn(results,route))
      return results[route]
    }
  }
  const turn = (text:string,callId='a',key=text)=>
    fallbackHandlers['POST voice/browser']({text,callId},{...ctx,key})
  return {turn,calls,ctx}
}

test('French turns preserve exposure, isolate calls and stop at proposal',async ()=>{
  const {turn,calls} = session([{technicianId:'t'}])
  assert.match(String((await turn('Arrêt du froid avec marchandises exposées')).reply),/Paris/)
  assert.match(String((await turn('Paris')).reply),/restaurant/)
  assert.match(String((await turn('Le Zinc')).reply),/rue/)
  await turn('12 rue Nationale','b')
  assert.equal(calls.length,0)
  const result = await turn('12 rue Nationale')
  assert.deepEqual(calls.map(c=>c.route),['POST customers','POST jobs','POST quotes','POST dispatch/options'])
  assert.deepEqual(calls[0].input,{site:'idf',city:'Paris',address:'12 rue Nationale',name:'Le Zinc'})
  assert.equal(calls[1].input.symptoms,'Arrêt du froid avec marchandises exposées')
  assert.deepEqual(calls[2].input,{jobId:'j',hours:1,parts:[]})
  assert.deepEqual(calls[3].input,{jobId:'j'})
  const [action] = result.actions as Row[]
  assert.deepEqual([action.jobId,action.quoteId,action.version,action.slots],['j','q',2,[{technicianId:'t'}]])
  assert.deepEqual(await turn('Oui, réservez et commandez'),result)
  assert.equal(calls.length,4)
})

const english = 'Restaurant Blue Moon in Lyon, 8 rue Victor Hugo, our freezer stopped with food inside'
test('English one-turn intake escalates when no slots are available',async ()=>{
  const {turn,calls} = session()
  assert.match(String((await turn(english)).reply),/Escalate/)
  assert.deepEqual(calls[0].input,{site:'lyon',city:'Lyon',name:'Blue Moon',address:'8 rue Victor Hugo'})
})

test('competing keys cannot create two jobs',async ()=>{
  const {turn,calls} = session()
  const results = await Promise.allSettled([turn(english,'x','1'),turn(english,'x','2')])
  assert.equal(results.filter(r=>r.status==='rejected' && r.reason.status===409).length,1)
  assert.equal(calls.filter(c=>c.route==='POST jobs').length,1)
})

test('failed intake resumes with the same key',async ()=>{
  const {turn,ctx} = session()
  const invoke = ctx.invoke
  ctx.invoke = async ()=>{throw Object.assign(new Error(),{status:503})}
  await assert.rejects(turn(english),{status:503})
  await assert.rejects(turn('again'),{status:409})
  ctx.invoke = invoke
  assert.match(String((await turn(english)).reply),/Escalate/)
})

test('audio validation, disabled provider and mocked multipart requests',async t=>{
  const {ctx} = session()
  const send = (audioId:string)=>fallbackHandlers['POST voice/transcribe']({audioId},ctx)
  const env = process.env
  process.env = {NODE_ENV:'test'}
  t.after(()=>{process.env=env})
  const mock = t.mock.method(globalThis,'fetch',async (url:string,init:RequestInit)=>{
    assert.equal(url,'https://api.openai.com/v1/audio/transcriptions')
    assert.ok(init.body instanceof FormData)
    assert.ok(init.body.get('file') instanceof Blob)
    return Response.json({text:' Bonjour '})
  })
  for(const value of ['data:text/plain;base64,YQ==','data:audio/webm;base64,a','x'.repeat(250001)])
    await assert.rejects(send(value),{status:422})
  await assert.rejects(send('data:audio/mp4;base64,YQ=='),{status:503})
  assert.equal(mock.mock.callCount(),0)
  process.env.OPENAI_API_KEY='test-only'
  for(const mime of ['mp4','webm;codecs=opus'])
    assert.deepEqual(await send('data:audio/'+mime+';base64,YQ=='),{text:'Bonjour'})
  assert.equal(mock.mock.callCount(),2)
})
