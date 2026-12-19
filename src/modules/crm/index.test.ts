import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { Row, Context, Store } from '../../lib/bo'
import { handlers } from './index'

function session() {
  const customers = new Map<string,Row>()
  const store:Store = {
    async list(kind) {return kind==='customer' ? [...customers.values()] : []},
    async get(_,id) {return customers.get(id) ?? null},
    async commit({changes,response,events}) {
      assert.equal(events[0].kind,'customer.created')
      customers.set(String(changes[0].id),changes[0].payload as Row)
      return response
    }
  }
  return {role:'dispatcher',store} as Context
}

test('homonymes distincts, recherche et fiche isolées',async ()=>{
  const a=session(), b=session()
  const input={site:'lyon',name:'Établissement inédit',city:'Lyon',address:'Rue du test'}
  const {customerId}=await handlers['POST customers'](input,a)
  await handlers['POST customers']({...input,site:'idf'},a)
  const {items}=await handlers['GET customers']({q:'etablissement'},a)
  assert.equal((items as Row[]).length,2)
  assert.deepEqual(await handlers['GET search']({q:'inédit'},b),{items:[]})
  await assert.rejects(handlers['GET customer']({customerId},b),{status:404})
  const {equipment,contracts,visits}=await handlers['GET customer']({customerId},a)
  assert.deepEqual([equipment,contracts,visits],[[],[],[]])
  await assert.rejects(handlers['POST customers']({...input,name:' '},a),{status:422})
  await assert.rejects(handlers['GET customers']({q:'test'},{...a,role:'customer'}),{status:403})
})
