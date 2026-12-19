import { randomUUID } from 'node:crypto'
import type { Context, Handlers, Point, Row, Site } from '../../lib/bo'

function fail(status:number, code:string):never {
  throw Object.assign(new Error(code), {status})
}

function field(value:unknown, max=256):string {
  if(typeof value !== 'string' || !value.trim() || value.length > max || value.includes('\0'))
    fail(422,'INVALID_FIELD')
  return value.trim()
}

function agency(value:unknown):Site {
  if(value !== 'idf' && value !== 'lyon') fail(422,'INVALID_SITE')
  return value
}

function staff(ctx:Context) {
  if(!['dispatcher','director','technician'].includes(ctx.role)) fail(403,'STAFF_REQUIRED')
}

async function lookup(input:Row, ctx:Context) {
  staff(ctx)
  const job = await ctx.store.get('job',field(input.jobId))
  if(!job) fail(404,'JOB_NOT_FOUND')
  return job
}

function list(input:Row, ctx:Context) {
  staff(ctx)
  return ctx.store.list('job', input.site === undefined ? {} : {site:agency(input.site)})
}

const procedure = {file:'data/context-en/documents/procedure_depannage_2019.md',id:'2'}

// Procedure v3 §2. Require both signals in each P1 pair. Missing exposure
// information leaves a disruptive cooling fault at P2 pending clarification.
export function qualify(symptoms:string) {
  const s = symptoms.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
    .replace(/[^a-z0-9]+/g,' ').trim()
  const cold = /\b(froid|frigo|frigorifique|refrigerateur|congelateur|froide|cooling|freezer|fridge)\b/.test(s)
  const failure = /\b(panne|perte|arret|arrete[e]?|hs|bloque[e]?|stop|stopped|down|loss|broken|shutdown|ko|en rade|chaud[e]?|monte|remonte|decongele|ne \w+ (plus|pas)|refroidit plus)\b/.test(s)
  const denied = /\b(pas de|aucune?|sans) (perte de froid|panne|arret du froid)\b/.test(s)
  const loss = !denied && ((cold && failure) ||
    /\b(plus de froid|pas de froid|no cooling|ne refroidit plus|ne fait plus froid|froid coupe)\b/.test(s))
  const goods = /\b(marchandises?|denrees?|produits?|aliments?|stock|nourriture|goods|food|pleine?(?! service\b))\b/.test(s)
  const safe = /\b(sans|aucune?|pas de|plus de|no) (marchandises?|denrees?|produits?|aliments?|stock|nourriture|goods|food)\b|\b(vide|empty|a l abri|hors de danger|a l abris|sauves?|sauvees?|non exposes?|non exposees?)\b/.test(s)
  const noExposure = /\b(pas|jamais|ne sont plus|n est plus) (du tout )?(exposee?s?|en danger|a risque)\b|\b(aucun risque|pas de risque) pour (la |les )?(marchandises?|denrees?|produits?|stock)\b/.test(s)
  const service = s.replace(/\b(pas d|aucun|sans) arret (de la cuisine|du service)\b|\b(pas de|aucun|sans) service (bloque|impossible|arrete)\b/g,' ')
  const kitchen = /\b(cuisine|kitchen|service) (est |a l )?(arret|arretee?|bloquee?|impossible|shutdown|stopped|down)\b|\barret (de la cuisine|du service)\b/.test(service) &&
    /\b(en service|pendant le service|en plein service|durant le service|during service|service (bloque|impossible|arrete))\b/.test(service)
  const urgent = (loss && goods && !safe && !noExposure) || kitchen
  const disruptive = loss || failure || /\b(fuite|bruit|defaut|alarme|dysfonctionnement|leak)\b/.test(s)
  const priority = urgent ? 'P1' : disruptive ? 'P2' : 'P3'
  const questions:string[] = []
  if(!urgent && loss && !goods && !safe) questions.push('Des marchandises sont-elles exposées ?')
  if(!disruptive && !urgent && !/\b(entretien|maintenance|visite|revision)\b/.test(s))
    questions.push('Quel équipement est touché et quel est l’impact sur le service ou les marchandises ?')
  return {priority,questions}
}

// Approximate municipality centres (decimal degrees, longitude first).
// These display anchors locate neither the depot building nor a technician.
const anchors:Record<Site,{name:string,coordinates:[number,number]}> = {
  idf:{name:'Gennevilliers',coordinates:[2.30,48.93]},
  lyon:{name:'Vénissieux',coordinates:[4.89,45.70]}
}

export const handlers:Handlers = {
  'POST jobs': async (input,ctx)=>{
    if(ctx.role !== 'dispatcher') fail(403,'DISPATCHER_REQUIRED')
    const customerId = field(input.customerId)
    const site = agency(input.site)
    const symptoms = field(input.symptoms,4000)
    const equipmentId = input.equipmentId === undefined ? undefined : field(input.equipmentId)
    const customer = await ctx.store.get('customer',customerId)
    if(!customer) fail(404,'CUSTOMER_NOT_FOUND')
    if(customer.site !== site) fail(422,'CUSTOMER_SITE_MISMATCH')
    if(equipmentId) {
      const equipment = await ctx.store.get('equipment',equipmentId)
      if(!equipment || equipment.customerId !== customerId || (equipment.site && equipment.site !== site))
        fail(422,'EQUIPMENT_MISMATCH')
    }
    const {priority,questions} = qualify(symptoms)
    const jobId = randomUUID()
    const status = questions.length ? 'created' : 'qualified'
    const response = {jobId,version:1,priority,status}
    const payload = {...response,customerId,site,symptoms,source:'demo',...(equipmentId ? {equipmentId} : {})}
    return ctx.store.commit({
      changes:[{kind:'job',id:jobId,expectedVersion:0,payload}],
      events:[{kind:'job.created',entityId:jobId,version:1,payload:{site,priority,status}}],
      response
    })
  },
  'GET jobs': async (input,ctx)=>({items:await list(input,ctx)}),
  'GET job': async (input,ctx)=>({job:await lookup(input,ctx)}),
  'POST diagnosis': async (input,ctx)=>{
    const job = await lookup(input,ctx)
    const {questions} = qualify(String(job.symptoms ?? ''))
    if(!job.equipmentId) questions.push('Quelle est la référence de la machine ?')
    // Intake alone cannot establish a mechanical cause or a replacement part.
    return {causes:[],parts:[],questions,priority:job.priority,equipmentKnown:!!job.equipmentId,
      evidence:[procedure,{file:job.source === 'export' ? 'data/interventions/interventions_planifiees.csv' : 'demo/jobs',id:job.jobId}]}
  },
  'GET map': async (input,ctx)=>{
    const jobs = await list(input,ctx)
    const points = []
    for(const site of ['idf','lyon'] as const) {
      if(input.site !== undefined && input.site !== site) continue
      const rows = jobs.filter(j=>j.site === site)
      if(!rows.length) continue
      const point:Point = {id:site,kind:'agency',site,coordinates:anchors[site].coordinates,
        precision:'commune',source:'estimated'}
      points.push({...point,name:anchors[site].name,count:rows.length,
        coordinateSource:'src/modules/jobs/index.ts#anchors',
        evidence:rows.filter(j=>j.source === 'export').map(j=>({file:'data/interventions/interventions_planifiees.csv',id:j.jobId})),
        demoJobIds:rows.filter(j=>j.source === 'demo').map(j=>j.jobId)})
    }
    return {points,routes:[],coverage:{total:jobs.length,unmapped:jobs.length-points.reduce((n,p)=>n+p.count,0),
      mode:'agency',precision:'commune',gps:false,simulatedAt:ctx.now}}
  }
}
