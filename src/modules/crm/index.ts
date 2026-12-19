import type { InvocationStore } from '../../server/store'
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
  if(!['dispatcher','director','technician'].includes(ctx.role)) fail(403)
}

async function search(input:Row, ctx:Context, broad:boolean) {
  requireInternal(ctx)
  const q = fold(field(input.q))
  if(input.site!==undefined && input.site!=='idf' && input.site!=='lyon') fail(422)
  if(!q || /[\u0000\u001f]/.test(q)) fail(422)
  const store = ctx.store as Context['store'] & Partial<Pick<InvocationStore,'searchCrm'>>
  const items:Row[] = []
  for(const kind of broad ? ['customer','job','equipment','contract'] : ['customer']) {
    const rows:Row[] = store.searchCrm
      ? await store.searchCrm(kind,q,input.site,30-items.length)
      : await store.list(kind,input.site ? {site:input.site} : {})
    for(const row of rows) {
      const {id,customerId,name,city,address,site,source,aliases,aliasNames,siret,modele,marque,numero_serie} = row
      if(input.site && site!==input.site) continue
      if(store.searchCrm || [id,customerId,name,city,address,aliases,aliasNames,siret,modele,marque,numero_serie].some(v=>fold(v).includes(q))) {
        items.push({kind,id,customerId,name,city,address,site,source,modele,marque})
        if(items.length === 30) return {items}
      }
    }
  }
  return {items}
}

// Raw imports include personal contacts, credit limits and free-text reports.
function pick(row:Row, fields:string, ...extra:string[]):Row {
  return Object.fromEntries([...fields.split(' '),...extra].filter(k=>Object.hasOwn(row,k)).map(k=>[k,row[k]]))
}

export const handlers:Handlers = {
  'GET customers': (input,ctx)=>search(input,ctx,false),
  'GET search': (input,ctx)=>search(input,ctx,true),
  'POST customers': async (input,ctx)=>{
    if(ctx.role!=='dispatcher') fail(403)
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
      (await ctx.store.list('customer',{aliases:[id]})).find(r=>Array.isArray(r.aliases) && r.aliases.includes(id))
    if(!customer) fail(404)
    if(typeof customer.customerId!=='string' || !customer.customerId.trim()) fail(422)
    const [equipment,contracts,visits] = await Promise.all(
      ['equipment','contract','visit'].map(kind=>ctx.store.list(kind,{customerId:customer.customerId})))
    const linked = contracts.map(contract=>({
      ...contract,
      equipmentIds:equipment.filter(unit=>unit.contractId && unit.contractId===contract.contractId)
        .map(unit=>unit.equipmentId)
    }))
    return {
      customer: pick(customer,'id customerId name city address site source version evidence aliases aliasNames code_postal CP'),
      equipment,
      contracts:linked,
      visits:visits.map(row=>pick(row,'id visitId customerId site source version evidence equipmentId contractId status durationMinutes type Type date_demande debut_intervention resultat Résultat',
        'Date demande','Date interv'))
    }
  }
}
