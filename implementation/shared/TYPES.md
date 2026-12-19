# Interfaces minimales internes et front

C0 publie dans src/lib/bo/ les types, le client et le contexte. Chaque module exporte depuis index.ts un objet nommé handlers, clé exacte comme "POST jobs" ou "GET map", sans préfixe. C1 implémente Store. Une donnée absente est omise ou explicitement inconnue, jamais convertie en 0.

```ts
type Row = Record<string, unknown>
type Site = 'idf'|'lyon'
type Role = 'director'|'dispatcher'|'technician'|'customer'
type Source = 'export'|'demo'|'estimated'|'simulated'|'external'
type Evidence = {path:string; id:string; field?:string; revision:string}
type Job = {jobId:string; customerId:string; site:Site; priority:'P1'|'P2'|'P3'; status:string; version:number; symptoms:string; equipment?:string}
type Point = {id:string; kind:string; site:Site; coordinates:[number,number]; source:Source; precision:string}
type Candidate = {technicianId:string; start:string; end:string; eta:string; reasons:string[]; mode:string}
type Part = {ref:string; qty:number}
type Offer = {offerId:string; kind:'repair'|'replace'|'subscription'; upfrontCents:number; monthlyCents:number; months:number; totalCents:number; assumptions:string[]; source:Source}
type Kpi = {key:string; value:number|null; unit:string; period:string; source:Source; evidence:Evidence[]}
type Store = {
 list(kind:string,filter:Row):Promise<Row[]>
 get(kind:string,id:string):Promise<Row|null>
 commit(batch:{changes:Row[];events:Row[];response:Row}):Promise<Row>
}
type Context = {sessionId:string;epoch:number;role:Role;locale:'fr'|'en';now:string;requestId:string;key:string;store:Store;invoke:(route:string,input:Row)=>Promise<Row>}
type Handlers = Record<string,(input:Row,ctx:Context)=>Promise<Row>>
```

Chaque changement porte kind,id,expectedVersion,payload. Les événements portent kind,entityId,version,payload. Store est lié à la session, injecté par le routeur. Les routes de session, santé et outils fournisseur sont initialisées par des adaptateurs C0/C1/O0 avant les handlers métier. La racine du devis porte le prix réparation par défaut, chaque offre son coût sur l’horizon annoncé. Entiers EUR HT en centimes. Dates ISO 8601 avec décalage Europe/Paris. Identifiants historiques préservés, nouveaux UUID.
