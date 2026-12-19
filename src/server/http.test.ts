import {test} from 'node:test'
import assert from 'node:assert/strict'
import type {Handlers,Role,Row,Store} from '../lib/bo'
import {createRouter} from './http'

const job={customerId:'c',site:'lyon',symptoms:'Arrêt du froid'}
const created={jobId:'j',version:1,priority:'P1'}
const empty:Store={list:async()=>[],get:async()=>null,commit:async()=>assert.fail()}
function router(actions:Handlers,role:Role='dispatcher',store:Store=empty,sessionId='s'){
 const serve=createRouter(actions,async()=>({
  role,store,sessionId,revision:'r',epoch:1,locale:'fr',now:'',key:'parent-key'
 }))
 return (path:string,body?:Row,key='parent-key')=>serve(new Request('https://test.invalid/api/v1/'+path,
  body?{method:'POST',headers:{'content-type':'application/json','idempotency-key':key},body:JSON.stringify(body)}:{}))
}

test('job input, role boundaries and disabled voice tool',async()=>{
 const actions:Handlers={'POST jobs':async()=>created,'GET jobs':async()=>({items:[]})}
 const call=router(actions)
 assert.equal((await call('jobs',{...job,equipmentId:'e'})).status,200)
 for(const extra of [{site:'Paris'},{symptoms:' '},{priority:'P1'},{equipmentId:''}]){
  assert.equal((await call('jobs',{...job,...extra})).status,422)
 }
 for(const role of ['director','customer','technician'] as const){
  assert.equal((await router(actions,role)('jobs',job)).status,403)
 }
 assert.equal((await router(actions,'director')('jobs')).status,200)
 assert.equal((await call('voice/tool',{})).status,401)
})

test('explicit consent and quote required for booking',async()=>{
 const call=router({'POST dispatch/confirm':async()=>({assignmentId:'a',eta:'soon',status:'assigned'})})
 const slot={jobId:'j',technicianId:'t',version:2,start:'2026-12-01T10:00:00+01:00'}
 for(const extra of [{confirm:true},{quoteId:'q'},{quoteId:'q',confirm:false}]){
  assert.equal((await call('dispatch/confirm',{...slot,...extra})).status,422)
 }
 assert.equal((await call('dispatch/confirm',{...slot,quoteId:'q',confirm:true})).status,200)
})

test('fresh and replayed results must satisfy evidence schema',async()=>{
 const input={jobId:'j',parts:[],hours:1}
 const quote={quoteId:'q',offers:[],totalCents:100,grossCents:100,coveredCents:0,version:2,revision:'r'}
 const actions:Handlers={'POST quotes':async()=>quote}
 assert.equal((await router(actions)('quotes',input)).status,503)
 for(const evidence of [[],[{id:'1'}],[{file:' ',id:'1'}],[{file:'rates',id:'1'}]]){
  const call=router(actions,'dispatcher',{...empty,replay:async()=>({...quote,evidence})})
  assert.equal((await call('quotes',input)).status,(evidence[0] as {file?:string}|undefined)?.file==='rates'?200:503)
 }
})

test('nested replay uses stable scoped keys before calling the child',async()=>{
 const keys:string[]=[]
 let runs=0
 const store:Store={...empty,forInvocation(route,key,input){
  assert.equal(route,'POST jobs')
  assert.deepEqual(input,job)
  keys.push(key)
  return {...empty,replay:async()=>created}
 }}
 const actions:Handlers={'POST jobs':async()=>{runs++;return created},
  'POST dispatch/options':async(_,ctx)=>{
   await ctx.invoke('POST jobs',job)
   await ctx.invoke('POST jobs',Object.fromEntries(Object.entries(job).reverse()))
   await ctx.invoke('POST jobs',job,'second')
   return {candidates:[],rejections:[],revision:ctx.revision,evidence:[{file:'planning',id:'1'}]}
  }}
 for(const [session,key] of [['s','parent-key'],['s','parent-key'],['s','other-key'],['other','parent-key']]){
  const res=await router(actions,'dispatcher',store,session)('dispatch/options',{jobId:'j'},key)
  assert.equal(res.status,200)
 }
 assert.equal(runs,0)
 assert.equal(keys[0],keys[1])
 assert.notEqual(keys[0],keys[2])
 assert.deepEqual(keys.slice(0,3),keys.slice(3,6))
 assert.equal(new Set(keys).size,6)
})

test('director administers reset while dispatcher cannot',async()=>{
 const actions:Handlers={'POST sessions/reset':async()=>({epoch:2,joinCode:'0123456789abcdef'})}
 for(const role of ['director','dispatcher'] as const){
  const res=await router(actions,role)('sessions/reset',{confirm:true})
  assert.equal(res.status,role==='director'?200:403)
 }
})

test('order refusal is rejected before replay or execution',async()=>{
 let touched=false
 const call=router({'POST orders':async()=>{touched=true;return {}}},'dispatcher',{
  ...empty,replay:async()=>{touched=true;return null}
 })
 assert.equal((await call('orders',{quoteId:'q',offerId:'o',confirm:false})).status,422)
 assert.equal(touched,false)
})
