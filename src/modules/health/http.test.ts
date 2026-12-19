import {test} from 'node:test'
import assert from 'node:assert/strict'
import {serve} from '../../server/http'
test('health and rejected requests',async()=>{
 const call=(path:string,init?:RequestInit)=>serve(new Request('https://test.invalid/api/v1/'+path,init))
 assert.equal(typeof (await (await call('health')).json()).db,'boolean')
 assert.equal((await call('unknown')).status,404)
 const headers={'content-type':'application/json','idempotency-key':crypto.randomUUID()}
 assert.equal((await call('sessions',{method:'POST',headers,body:'{'})).status,422)
 assert.equal((await call('sessions',{method:'POST',headers:{...headers,origin:'https://other.invalid'}})).status,403)
})
