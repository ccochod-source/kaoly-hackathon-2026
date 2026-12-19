export type Row = Record<string, unknown>
export type Site = 'idf'|'lyon'
export type Role = 'director'|'dispatcher'|'technician'|'customer'
export type Source = 'export'|'demo'|'estimated'|'simulated'|'external'
export type Evidence = {path:string; id:string; field?:string; revision:string}
export type Job = {jobId:string; customerId:string; site:Site; priority:'P1'|'P2'|'P3'; status:string; version:number; symptoms:string; equipment?:string; equipmentId?:string; durationMinutes?:number; latestQuoteId?:string; assignmentId?:string; start?:string; confirmedQuoteId?:string}
export type Point = {id:string; kind:string; site:Site; coordinates:[number,number]; source:Source; precision:string}
export type Candidate = {technicianId:string; start:string; end:string; eta:string; reasons:string[]; mode:string}
export type Part = {ref:string; qty:number}
export type Offer = {offerId:string; kind:'repair'|'replace'|'subscription'; upfrontCents:number; monthlyCents:number; months:number; totalCents:number; assumptions:string[]; source:Source}
export type Kpi = {key:string; value:number|null; unit:string; period:string; source:Source; evidence:Evidence[]}
export type Store = {
 forInvocation?(route:string,key:string,input:Row):Store
 replay?():Promise<Row|null>
 list(kind:string,filter:Row):Promise<Row[]>
 get(kind:string,id:string):Promise<Row|null>
 commit(batch:{changes:Row[];events:Row[];response:Row}):Promise<Row>
}
export type Context = {revision?:string;sessionId:string;epoch:number;role:Role;locale:'fr'|'en';now:string;requestId:string;key:string;store:Store;invoke:(route:string,input:Row,operation?:string)=>Promise<Row>}
export type Handlers = Record<string,(input:Row,ctx:Context)=>Promise<Row>>
