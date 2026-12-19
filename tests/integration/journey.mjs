import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import { setTimeout as pause } from 'node:timers/promises'
import Ajv from 'ajv'

const spec = JSON.parse(readFileSync(new URL('../../implementation/shared/API-SPECIFICATION.yaml',import.meta.url),'utf8'))
const ajv = new Ajv({strict:false})
function check(ok, message) {
  if (!ok) throw Error(message)
}

function browser(origin, cookie = '') {
  async function send(method, route, input = {}, expected = 200, key = randomUUID()) {
    const post = method === 'POST'
    const label = method + ' ' + route
    const url = new URL('/api/v1/' + route, origin)
    if (!post) url.search = new URLSearchParams(input)
    const headers = {origin}
    if (cookie) headers.cookie = cookie
    if (post) Object.assign(headers,{'content-type':'application/json','idempotency-key':key})
    const res = await fetch(url,{method,headers,body:post ? JSON.stringify(input) : undefined,
      signal:AbortSignal.timeout(15000),redirect:'error'})
    const race=Array.isArray(expected)
    check(race ? expected.includes(res.status) : res.status === expected,label + ' HTTP ' + res.status + ' attendu ' + expected)
    const data = await res.json().catch(()=>{throw Error(label+' JSON invalide')})
    const schema = res.status === 200 ?
      spec.paths['/'+route][method.toLowerCase()].responses['200'].content['application/json'].schema :
      spec.components.schemas.Error
    check(ajv.validate(schema,data), label + ' schéma incorrect')
    const updated = res.headers.getSetCookie().find(c=>c.startsWith('bo_session='))
    if (updated) cookie = updated.split(';')[0]
    console.log(label,res.status)
    return race ? res.status : data
  }
  return {
    get:(...args)=>send('GET',...args),
    post:(...args)=>send('POST',...args),
    reconnect:()=>browser(origin,cookie),
    async replay(route,input,other) {
      const key = randomUUID()
      const result = await send('POST',route,input,200,key)
      check(isDeepStrictEqual(await send('POST',route,input,200,key),result),route+' rejeu divergent')
      if(other) await send('POST',route,other,409,key)
      return result
    }
  }
}

async function event(screen,kind,id,start) {
  let after = 0
  for(let page=0;page<20;page++){
    const {items,cursor} = await screen.get('events',{after})
    for(const entry of items){
      check(entry.seq>after,'Ordre du journal incorrect')
      after=entry.seq
    }
    check(cursor===after,'Curseur incorrect')
    const matches=items.filter(e=>e.kind===kind && e.entityId===id)
    if(matches.length){
      check(matches.length===1,'Événement dupliqué')
      console.log(kind,Math.round(performance.now()-start),'ms entre écriture et lecture')
      return
    }
    if(items.length<100) await pause(100)
  }
  throw Error('Événement absent '+kind)
}

async function field(team) {
  const {director,second,customerId,site}=team
  const {jobId,priority}=await second.replay('jobs',{customerId,site,symptoms:'Arrêt du froid avec marchandises exposées'})
  check(priority==='P1','Qualification P1 attendue')
  await second.post('diagnosis',{jobId})
  await second.get('map',{site})
  const quote={jobId,hours:1,parts:[]}
  const first=await second.replay('quotes',quote,{...quote,hours:2})
  check(first.totalCents===(site==='lyon'?15500:17100),'Tarif hors contrat incorrect')
  const revised=await second.replay('quotes',{...quote,hours:1.1})
  check(revised.totalCents===(site==='lyon'?19800:21700),'Demi-heure incorrecte')
  const {candidates}=await second.post('dispatch/options',{jobId})
  check(candidates.length>0,'Aucun créneau admissible')
  const {technicianId,start}=candidates[0]
  const {job}=await second.get('job',{jobId})
  const booking={jobId,technicianId,start,version:job.version,quoteId:revised.quoteId,confirm:true}
  const attempts=await Promise.all([second,second.reconnect()].map(screen=>
    screen.post('dispatch/confirm',booking,[200,409])))
  check(attempts.sort().join(',')==='200,409','Conflit de réservation attendu')
  const order={quoteId:revised.quoteId,offerId:revised.offers[0].offerId,confirm:true}
  await second.post('orders',{...order,confirm:false},422)
  const time=performance.now()
  const {orderId}=await second.replay('orders',order)
  await second.post('orders',order,409)
  await event(second.reconnect(),'order.confirmed',orderId,time)
  await second.reconnect().get('tracking',{jobId})
}

export async function run(origin,core) {
  const visitor=browser(origin)
  check((await visitor.get('health')).db,'Base indisponible')
  await visitor.get('unknown',{},404)
  await visitor.post('sessions',{},422)
  await visitor.get('events',{after:0},401)
  await visitor.post('sessions/join',{joinCode:randomUUID(),role:'dispatcher'},401)
  const teams=[]
  for(const [site,city,locale] of [['idf','Paris','fr'],['lyon','Lyon','en']]){
    console.log(city)
    const director=browser(origin), second=browser(origin)
    const {sessionId,joinCode,epoch}=await director.replay('sessions',{role:'director',locale},{role:'dispatcher',locale})
    const joined=await second.replay('sessions/join',{joinCode,role:'dispatcher'},{joinCode,role:'technician'})
    check(joined.sessionId===sessionId && joined.epoch===epoch,'Association incorrecte')
    await second.post('sessions/reset',{confirm:true},403)
    const input={name:'Restaurant QA '+randomUUID(),city,address:'1 rue de la République',site}
    const time=performance.now()
    await director.post('customers',input,403)
    const {customerId}=await second.replay('customers',input,{...input,name:input.name+' bis'})
    await event(second.reconnect(),'customer.created',customerId,time)
    const record=await second.reconnect().get('customer',{customerId})
    check(record.customer.name===input.name && record.customer.site===site &&
      [record.visits,record.equipment,record.contracts].every(a=>a.length===0),'Historique ou agence incorrecte')
    const team={director,second,customerId,site,epoch}
    teams.push(team)
    if(!core) await field(team)
  }
  for(const [i,t] of teams.entries()){
    const other=teams[1-i]
    await t.second.get('customer',{customerId:other.customerId},404)
    const reset=await t.director.replay('sessions/reset',{confirm:true})
    check(reset.epoch===t.epoch+1,'Époque incorrecte')
    await t.second.get('events',{after:0},401)
    await t.director.get('customer',{customerId:t.customerId},404)
    if(!i) await other.second.get('customer',{customerId:other.customerId})
  }
  console.log(core?'OK sessions et CRM uniquement':'OK parcours métier Paris et Lyon')
}
