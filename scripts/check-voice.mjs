import {randomUUID} from 'node:crypto'
import assert from 'node:assert/strict'
const origin=new URL(process.argv[2]).origin
const callId=randomUUID()
let cookie
async function post(route,body,key=randomUUID()){
 const headers={'content-type':'application/json','idempotency-key':key,origin}
 if(cookie) headers.cookie=cookie
 const res=await fetch(origin+'/api/v1/'+route,{method:'POST',headers,body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(20000)})
 assert.equal(res.status,200,route+' HTTP '+res.status)
 const token=res.headers.getSetCookie().find(s=>s.startsWith('bo_session='))
 if(token) cookie=token.split(';')[0]
 return res.json()
}
await post('sessions',{role:'dispatcher',locale:'fr'})
const say=(text,key)=>post('voice/browser',{callId,text},key)
const action=(turn,type)=>{
 const match=turn.actions.find(a=>a.type===type)
 assert.ok(match?.text,'missing '+type+' at '+turn.step)
 return match.text
}
await say('Arrêt du froid avec marchandises exposées à Lyon')
const lookup=await say('Restaurant Démo '+callId.slice(0,8))
await say(action(lookup,'new_customer'))
const proposed=await say('12 rue Nationale')
assert.equal(proposed.priority,'P1')
const slot=action(proposed,'confirm_slot')
const quote=await say(slot)
assert.equal(quote.jobId,proposed.jobId)
const accept=action(quote,'accept_quote')
const before=await say('oui')
assert.ok(before.actions.some(a=>a.type==='accept_quote'))
const key=randomUUID()
const result=await say(accept,key)
assert.deepEqual(await say(accept,key),result)
assert.equal(result.jobId,proposed.jobId)
const events=await fetch(origin+'/api/v1/events?after=0',{headers:{cookie}})
assert.equal(events.status,200)
const {items}=await events.json()
for(const kind of ['job.created','assignment.confirmed','order.confirmed']){
 assert.equal(items.filter(e=>e.kind===kind).length,1,kind)
}
console.log('OK O-B · intake, P1, slot, quote, explicit acceptance and replay')
