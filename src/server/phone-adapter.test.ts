import test from 'node:test'
import assert from 'node:assert/strict'
import {authenticatedPhone,createPhoneAdapter} from './phone-adapter'
import type {voiceContext} from './voice-bridge'

const req=new Request('https://test.invalid/api/v1/voice/tool',{method:'POST'})
const raw=' { "action": "orders" } '
const verified={callId:'call-001',eventId:'event-01',code:'0123456789abcdef',
 action:'turn',args:{text:'  Panne à Lyon  '}}

test('uses verified fields and bridge replay key, keeping pairing credentials out of input',async()=>{
 const base={key:'bridge-key'} as Awaited<ReturnType<typeof voiceContext>>
 const input={callId:verified.callId,action:'turn',args:{text:'Panne à Lyon'}}
 const phone=createPhoneAdapter(async(...params)=>{
  assert.deepEqual(params,[verified.callId,verified.code,verified.eventId,input])
  return base
 })
 const result=await phone(req,raw,async(request,body)=>{
  assert.equal(request,req)
  assert.equal(body,raw)
  return verified
 })
 assert.deepEqual(result,{base,key:base.key,input})
})

test('authentication failures are opaque and fail closed',async()=>{
 const error=Object.assign(new Error('provider details'),{status:500})
 for(const auth of [()=>{throw error},async()=>{throw error},()=>null,()=>false,
  ()=>({...verified,eventId:''}),()=>({...verified,callId:'bad id'}),()=>({...verified,code:42})]){
  await assert.rejects(authenticatedPhone(req,raw,auth),{status:401,message:'HTTP_401'})
 }
})

test('rejects commands and malformed turns before pairing',async()=>{
 let calls=0
 const phone=createPhoneAdapter(async()=>{calls++; throw new Error()})
 for(const action of ['consent','orders','dispatch/confirm','command']){
  await assert.rejects(phone(req,raw,()=>({...verified,action})),{status:403})
 }
 for(const text of ['/accord',' \n\uFEFF/commande']){
  await assert.rejects(phone(req,raw,()=>({...verified,args:{text}})),{status:403})
 }
 for(const args of [null,[],{}, {text:1},{text:' '},{text:'a'.repeat(2001)},{text:'oui',confirm:true}]){
  await assert.rejects(phone(req,raw,()=>({...verified,args})),{status:422})
 }
 assert.equal(calls,0)
})

test('preserves bridge availability errors for an already paired call',async()=>{
 const phone=createPhoneAdapter(async(_,code)=>{
  assert.equal(code,undefined)
  throw Object.assign(new Error(),{status:503})
 })
 await assert.rejects(phone(req,raw,()=>({...verified,code:undefined})),{status:503})
})
