// Outils de test uniquement : magasin en mémoire et doublures des autres domaines (contrat annoncé par C).
// Rien ici n'est importé par le code de production.
import type {Context, Handlers, Row, Role, Store} from '../../lib/bo'

export function memoryStore() {
 const rows = new Map<string,{version:number;payload:Row}>()
 const events:Row[] = []
 const store:Store = {
  async list(){return []},
  async get(kind,id){const r = rows.get(kind+':'+id); return r?{version:r.version,payload:structuredClone(r.payload)}:null},
  async commit(batch){
   for(const c of batch.changes){
    const k = c.kind+':'+c.id, cur = rows.get(k)?.version ?? 0
    if(cur!==c.expectedVersion) throw Object.assign(new Error('conflict'),{status:409})
   }
   for(const c of batch.changes) rows.set(c.kind+':'+c.id,{version:Number(c.expectedVersion)+1,payload:structuredClone(c.payload as Row)})
   events.push(...batch.events)
   return batch.response
  }
 }
 return {store,rows,events}
}

export type Fake = {calls:{route:string;input:Row}[]; fail:Record<string,number[]>; candidates?:Row[]; questions?:string[]}
export function fakeDomains(f:Fake) {
 let quotes = 0, version = 1
 return async (route:string, input:Row):Promise<Row> => {
  f.calls.push({route,input})
  const st = f.fail[route]?.shift()
  if(st) throw Object.assign(new Error('HTTP_'+st),{status:st})
  switch(route) {
   case 'GET customers': return {items:/pausa/i.test(String(input.q))?[{customerId:'411LY0100',name:'Pausa Café Lyon-5e',city:'Lyon 5e'},{customerId:'CLI-10000',name:'Pausa Café Rungis',city:'Rungis'}]:[]}
   case 'GET customer': return {customer:{customerId:input.customerId},equipment:[{equipmentId:'EQ-000123',label:'Chambre froide positive'}],contracts:[],visits:[]}
   case 'POST customers': return {customerId:'demo-cust-1',source:'demo'}
   case 'POST jobs': return {jobId:'job-1',version,priority:/froid/i.test(String(input.symptoms))&&/marchandise/i.test(String(input.symptoms))?'P1':'P3'}
   case 'POST diagnosis': return {causes:[],parts:[],questions:f.questions ?? [],evidence:[{file:'data/context-en/documents/procedure_depannage_2019.md',id:'2'}]}
   case 'POST quotes': quotes++; version++; return {quoteId:'q-'+quotes,offers:[{offerId:'o-'+quotes,kind:'repair',totalCents:Math.round(6900+8600*Number(input.hours))}],totalCents:Math.round(6900+8600*Number(input.hours)),grossCents:Math.round(6900+8600*Number(input.hours)),coveredCents:0,version,revision:'rev-test',evidence:[{file:'documents/grille_tarifaire_2026.md',id:'lyon'}]}
   case 'POST dispatch/options': return {candidates:f.candidates ?? [{technicianId:'E042',start:'2026-12-01T10:00:00+01:00',end:'2026-12-01T11:00:00+01:00',eta:'2026-12-01T10:00:00+01:00',reasons:['froid'],mode:'drive'}],rejections:[],revision:'rev-test',evidence:[{file:'rh/planning_techniciens.csv',id:'E042'}]}
   case 'POST dispatch/confirm': return {assignmentId:'as-1',eta:'10:00',status:'confirmed'}
   case 'POST orders': return {orderId:'ord-1',status:'confirmed',jobId:'job-1'}
  }
  throw Object.assign(new Error('HTTP_503'),{status:503})
 }
}

export const DOMAIN_ROUTES = ['GET customers','GET customer','POST customers','POST jobs','POST diagnosis','POST quotes','POST dispatch/options','POST dispatch/confirm','POST orders']
export function fakeHandlers(f:Fake):Handlers {
 const invoke = fakeDomains(f)
 return Object.fromEntries(DOMAIN_ROUTES.map(r=>[r,(input:Row)=>invoke(r,input)]))
}

export function context(store:Store, invoke:(r:string,i:Row)=>Promise<Row>, o:{role?:Role;key?:string;locale?:'fr'|'en'}={}):Context {
 return {sessionId:'sess-test',epoch:1,role:o.role??'dispatcher',locale:o.locale??'fr',now:'2026-12-01T08:03:00+01:00',requestId:'req',key:o.key??crypto.randomUUID(),store,invoke}
}
