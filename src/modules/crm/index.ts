import { randomUUID } from 'node:crypto'
import type { Handlers, Row, Context } from '../../lib/bo'

function fail(status:number):never {
  throw Object.assign(new Error('CRM'), {status})
}

function field(value:unknown) {
  if(typeof value !== 'string' || !value.trim() || value.length > 256) fail(422)
  return value.trim()
}

function fold(value:unknown) {
  return String(value ?? '').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
}

function requireInternal(ctx:Context) {
  if(ctx.role === 'customer') fail(403)
}

async function search(input:Row, ctx:Context, broad:boolean) {
  requireInternal(ctx)
  const q = fold(field(input.q))
  const items:Row[] = []
  for(const kind of broad ? ['customer','job','equipment','contract'] : ['customer']) {
    const rows = await ctx.store.list(kind,{})
    for(const row of rows) {
      const {id,customerId,name,city,address,site,source,aliases,aliasNames,siret,modele,marque,numero_serie} = row
      if([id,customerId,name,city,address,aliases,aliasNames,siret,modele,marque,numero_serie].some(v=>fold(v).includes(q))) {
        items.push({kind,id,customerId,name,city,address,site,source,modele,marque})
        if(items.length === 30) return {items}
      }
    }
  }
  return {items}
}

export const handlers:Handlers = {
  'GET customers': (input,ctx)=>search(input,ctx,false),
  'GET search': (input,ctx)=>search(input,ctx,true),
  'POST customers': async (input,ctx)=>{
    if(!['dispatcher','director'].includes(ctx.role)) fail(403)
    const site = field(input.site)
    if(site!=='idf' && site!=='lyon') fail(422)
    const id = randomUUID()
    const response = {customerId:id,source:'demo'}
    const payload = {...response,id,site,name:field(input.name),city:field(input.city),address:field(input.address)}
    return ctx.store.commit({
      changes:[{kind:'customer',id,expectedVersion:0,payload}],
      events:[{kind:'customer.created',entityId:id,version:1,payload:{site}}],
      response
    })
  },
  'GET customer': async (input,ctx)=>{
    requireInternal(ctx)
    const id = field(input.customerId)
    const customer = await ctx.store.get('customer',id) ??
      (await ctx.store.list('customer',{})).find(r=>Array.isArray(r.aliases) && r.aliases.includes(id))
    if(!customer) fail(404)
    const [equipment,contracts,visits] = await Promise.all(
      ['equipment','contract','visit'].map(kind=>ctx.store.list(kind,{customerId:customer.customerId})))
    return {customer,equipment,contracts,visits}
  }
}
