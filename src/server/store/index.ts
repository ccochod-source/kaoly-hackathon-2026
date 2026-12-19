import {createHash,randomBytes,randomUUID} from 'node:crypto'
import {Pool} from 'pg'
import type {Context,Row,Store} from '../../lib/bo'

type Query = (sql:string,params?:unknown[])=>Promise<{rows:Record<string,any>[]}>
export type Transaction = <T>(run:(query:Query)=>Promise<T>)=>Promise<T>
const hash=(s:string)=>createHash('sha256').update(s).digest('hex')
const joinCode=(value:string)=>hash('join:'+value).slice(0,16)
const token=()=>randomBytes(32).toString('hex')
function fail(status:number):never{throw Object.assign(new Error('Session indisponible'),{status})}
let pool:Pool|undefined
const transaction:Transaction=async run=>{
 if(!process.env.DATABASE_URL) fail(503)
 pool??=new Pool({connectionString:process.env.DATABASE_URL,max:1,connectionTimeoutMillis:3000})
 const client=await pool.connect()
 try{
  await client.query('begin')
  const result=await run((sql,params)=>client.query(sql,params))
  await client.query('commit')
  return result
 }catch(e){
  await client.query('rollback')
  throw e
 }finally{client.release()}
}
export async function dbReady(){
 try{return await transaction(async q=>!!(await q('select revision from ref.imports limit 1')).rows.length)}
 catch{return false}
}
let joins=0, windowStart=0
export type InvocationStore = Omit<Store,'forInvocation'|'replay'> & {
 forInvocation(route:string,key:string,input:Row):InvocationStore
 searchCrm(kind:string,term:string,site:unknown,limit:number):Promise<Row[]>
 replay():Promise<Row|null>
 session():Promise<Row>
}
type Base=Omit<Context,'invoke'|'requestId'|'store'> & {revision:string;store:InvocationStore}
function fingerprint(input:Row){
 return hash(JSON.stringify(input,(_,value)=>value && typeof value==='object' && !Array.isArray(value)
   ? Object.fromEntries(Object.keys(value).sort().map(k=>[k,value[k]])) : value))
}
export async function sessionContext(req:Request,route:string,input:Row,key:string,setCookie:(s:string)=>void,tx:Transaction=transaction):Promise<Base>{
 const raw=req.headers.get('cookie')?.match(/(?:^|;\s*)bo_session=([a-f0-9]{64})(?:;|$)/)?.[1]
 const digest=fingerprint(input)
 const create=route==='POST sessions', join=route==='POST sessions/join'
 if(!raw&&!create&&!join)fail(401)
 function cookie(value:string){
  setCookie('bo_session='+value+'; Path=/api/v1; HttpOnly; SameSite=Lax; Max-Age=86400'+((process.env.BREVAN_PUBLIC_DEMO==='1'||new URL(req.url).protocol==='https:')?'; Secure':''))
 }
 if(join){
  if(Date.now()-windowStart>60000){joins=0;windowStart=Date.now()}
  if(++joins>60)fail(429)
 }
 let credential=raw||''
 let response:Row={}
 const session=await tx(async q=>{
  if(create||join){
   if(!['director','dispatcher','technician'].includes(String(input.role))||
      (input.locale!==undefined && input.locale!=='fr' && input.locale!=='en'))fail(422)
   await q('delete from demo.sessions where expires_at<=now()')
   // Bind retries to the browser holding the minted cookie.
   const attempt=hash(route+':'+key)
   await q('select pg_advisory_xact_lock(hashtext($1))',[attempt])
   const prior=(await q('select * from demo.members where attempt=$1',[attempt])).rows[0]
   if(prior){
    if(prior.token_hash!==hash(credential)||prior.body_hash!==digest)fail(409)
    response={...prior.response,...(create?{joinCode:joinCode(credential)}:{})}
   }else{
    credential=token()
    const code=joinCode(credential)
    const s=create?
     (await q('insert into demo.sessions(id,revision,join_hash) select $1,revision,$2 from ref.imports order by id desc limit 1 returning *',[randomUUID(),hash(code)])).rows[0]:
     (await q('select * from demo.sessions where join_hash=$1 and expires_at>now() for update',[hash(String(input.joinCode))])).rows[0]
    if(!s)fail(create?503:401)
    response={sessionId:s.id,epoch:s.epoch,...(create?{joinCode:code,now:businessTime(s.clock_start)}:{})}
    await q('insert into demo.members(token_hash,session_id,epoch,role,locale,expires_at,attempt,body_hash,response) values ($1,$2,$3,$4,$5,$6,$7,$8,$9)',
     [hash(credential),s.id,s.epoch,input.role,input.locale??'fr',s.expires_at,attempt,digest,JSON.stringify({...response,joinCode:undefined})])
   }
  }
  const s=(await q(`select s.*,m.role,m.locale,s.clock_start+(now()-s.started_at) as business_now
    from demo.sessions s join demo.members m on s.id=m.session_id and s.epoch=m.epoch
    where m.token_hash=$1 and least(s.expires_at,m.expires_at)>now()`,[hash(credential)])).rows[0]
  if(!s)fail(401)
  return s
 })
 if(create||join)cookie(credential)
 const args=[session.id,session.epoch,hash(credential)]
 const guarded=<T>(fn:(q:Query)=>Promise<T>)=>tx(async q=>{
  const active=await q(`select s.id from demo.sessions s join demo.members m on m.session_id=s.id and m.epoch=s.epoch
    where s.id=$1 and s.epoch=$2 and m.token_hash=$3 and least(s.expires_at,m.expires_at)>now() for update of s`,args)
  if(!active.rows.length)fail(401)
  return fn(q)
 })
 function forInvocation(route:string,key:string,input:Row):InvocationStore{
  const digest=fingerprint(input)
  function read(kind:string,filter:Row,search?:{term:string;limit:number}):Promise<Row[]>{
   const params:unknown[]=[session.id,session.epoch,kind,session.revision,JSON.stringify(filter)]
   function bind(value:unknown){
    return '$'+params.push(value)
   }
   const id=typeof filter.id==='string' ? bind(filter.id) : null
   const owner=typeof filter.customerId==='string' ? bind(filter.customerId) : null
   const aliases=kind==='customer' && Array.isArray(filter.aliases) ? bind(JSON.stringify(filter.aliases)) : null
   const pattern=search ? bind('%'+search.term.replace(/[!%_]/g,'!$&')+'%') : null
   function predicates(key:string){
    return [
     id && `and ${key}=${id}`,
     owner && `and payload->>'customerId'=${owner}`,
     aliases && `and kind='customer' and payload->'aliases' @> ${aliases}::jsonb`,
     pattern && `and kind in ('customer','job','equipment','contract')
       and bo.crm_text(${key},payload) like ${pattern} escape '!'`
    ].filter(Boolean).join(' ')
   }
   // An override hides its reference even when the override no longer matches.
   const data=search ? `jsonb_strip_nulls(jsonb_build_object('id',id,'customerId',payload->'customerId',
     'name',payload->'name','city',payload->'city','address',payload->'address',
     'site',payload->'site','source',payload->'source','modele',payload->'modele','marque',payload->'marque'))`
     : `payload||jsonb_build_object('id',id,'version',version)`
   const sql=`with merged as (
     select id,payload,version from demo.entities
       where session_id=$1 and epoch=$2 and kind=$3 ${predicates('id')}
     union all
     select source_id,payload,0 from ref.records r
       where revision=$4 and kind=$3 ${predicates('source_id')}
       and not exists(select 1 from demo.entities where session_id=$1 and epoch=$2 and kind=$3 and id=r.source_id)
    ) select ${data} as data from merged
      where (payload||jsonb_build_object('id',id,'version',version)) @> $5::jsonb
      order by id ${search ? 'limit '+bind(search.limit) : ''}`
   return guarded(async q=>(await q(sql,params)).rows.map(r=>r.data))
  }
  const store:InvocationStore={
   forInvocation,
   async replay(){
    if(!key || !route.startsWith('POST ') || route.startsWith('POST sessions'))return null
    return guarded(async q=>{
     const prior=(await q(`select body_hash,response from demo.requests
      where session_id=$1 and epoch=$2 and operation=$3 and key=$4`,
      [session.id,session.epoch,route,key])).rows[0]
     if(!prior)return null
     if(prior.body_hash!==digest)fail(409)
     return prior.response
    })
   },
   async session(){
    if(create||join)return response
    if(route==='GET events')return guarded(async q=>{
     const after=Number(input.after??0)
     if(!Number.isSafeInteger(after)||after<0)fail(422)
     const items=(await q(`select epoch,seq::int,kind,entity_id as "entityId",version,payload,created_at as at
      from demo.events where session_id=$1 and epoch=$2 and seq>$3 order by seq limit 100`,[session.id,session.epoch,after])).rows
     return {items,cursor:items.at(-1)?.seq??after}
    })
    if(route!=='POST sessions/reset'||session.role!=='director')fail(403)
    if(input.confirm!==true)fail(422)
    const next=token()
    const code=joinCode(next)
    const result=await guarded(async q=>{
     const attempt=hash(route+session.id+key)
     const prev=(await q('select response from demo.members where attempt=$1',[attempt])).rows[0]
     if(prev)return prev.response
     await q('update demo.sessions set epoch=epoch+1,seq=0,started_at=now(),join_hash=$2 where id=$1',[session.id,hash(code)])
     await q('delete from demo.pairings where session_id=$1',[session.id])
     const body={epoch:session.epoch+1}
     await q('update demo.members set epoch=epoch+1,token_hash=$1,attempt=$2,response=$3 where token_hash=$4',[hash(next),attempt,JSON.stringify(body),args[2]])
     return null
    })
    if(result)return {...result,joinCode:joinCode(credential)}
    cookie(next)
    return {epoch:session.epoch+1,joinCode:code}
   },
   async list(kind,filter){
    return read(kind,filter)
   },
   async searchCrm(kind,term,site,limit){
    return read(kind,site ? {site} : {},{term,limit})
   },
   async get(kind,id){return (await store.list(kind,{id}))[0]??null},
   async commit(batch){
    try{return await tx(async q=>(await q('select bo.apply_batch($1,$2,$3,$4,$5,$6) as result',
      [args[2],session.epoch,route,key,digest,JSON.stringify(batch)])).rows[0].result)}
    catch(e){
     const code=(e as {code?:string}).code
     if(code==='23505'||code==='23P01'||code==='40001')fail(409)
     if(code?.startsWith('B04'))fail(Number(code.slice(1)))
     throw e
    }
   }
  }
  return store
 }
 const store=forInvocation(route,key,input)
 return {revision:session.revision,sessionId:session.id,role:session.role,locale:session.locale,epoch:session.epoch,now:businessTime(session.business_now),key,store}
}
function businessTime(value:Date){
 // All sessions run within the first two days of December in metropolitan France.
 return new Date(new Date(value).getTime()+3600000).toISOString().replace('Z','+01:00')
}
