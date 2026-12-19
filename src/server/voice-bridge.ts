import {createHash, createHmac, randomBytes} from 'node:crypto'
import {Pool} from 'pg'
import type {Context, Handlers, Row} from '../lib/bo'
import {sessionContext, type Transaction} from './store'

const hash=(value:string)=>createHash('sha256').update(value).digest('hex')
function fail(status:number):never {
 throw Object.assign(new Error('Association vocale indisponible'),{status})
}

let pool:Pool|undefined
const transaction:Transaction=async run=>{
 if(!process.env.DATABASE_URL) fail(503)
 pool??=new Pool({connectionString:process.env.DATABASE_URL,max:1,connectionTimeoutMillis:3000})
 const client=await pool.connect()
 let discard=false
 try {
  await client.query('begin')
  const result=await run((sql,params)=>client.query(sql,params))
  await client.query('commit')
  return result
 } catch(error) {
  try { await client.query('rollback') } catch { discard=true }
  throw error
 } finally { client.release(discard) }
}

function validId(value:string){
 return typeof value==='string' && /^[!-~]{1,256}$/.test(value)
}

/** Dependency injection for isolated PostgreSQL tests. */
export function createVoiceBridge(tx:Transaction,secret:()=>string|undefined){
 async function createPair(ctx:Context):Promise<Row>{
  if(ctx.role!=='dispatcher') fail(403)
  if(!secret()) fail(503)
  const code=randomBytes(8).toString('hex')
  return tx(async q=>{
   const session=await q(`select id from demo.sessions where id=$1 and epoch=$2
     and expires_at>clock_timestamp() for update`,[ctx.sessionId,ctx.epoch])
   if(!session.rows.length) fail(401)
   const result=await q(`insert into demo.pairings(code_hash,session_id,epoch,locale,expires_at)
     select $1,id,epoch,$4,least(expires_at,clock_timestamp()+interval '5 minutes')
     from demo.sessions where id=$2 and epoch=$3 and expires_at>clock_timestamp()
     returning expires_at`,[hash('voice:'+code),ctx.sessionId,ctx.epoch,ctx.locale])
   if(!result.rows.length) fail(401)
   return {code,expiresAt:result.rows[0].expires_at.toISOString()}
  })
 }

 async function voiceContext(callId:string,code:string|undefined,eventId:string,input:Row):
 Promise<Omit<Context,'invoke'|'requestId'>>{
  if(!validId(callId)||!validId(eventId)) fail(401)
  if(code!==undefined && (typeof code!=='string'||!/^[a-f0-9]{16}$/.test(code))) fail(401)
  const key=secret()
  if(!key) fail(503)
  const call=hash('call:'+callId)
  const event=hash('event:'+call+':'+eventId)
  const credential=await tx(async q=>{
   // Lock the session first, matching reset. Recheck the code on UPDATE.
   const digest=code===undefined?null:hash('voice:'+code)
   const row=(await q(`select s.id,s.epoch,s.expires_at,p.locale,p.code_hash,p.call_id
     from demo.sessions s join demo.pairings p on p.session_id=s.id and p.epoch=s.epoch
     where s.expires_at>clock_timestamp() and
       (p.call_id=$1 or (p.code_hash=$2 and p.call_id is null and p.consumed_at is null
         and p.expires_at>clock_timestamp()))
     order by p.call_id nulls last limit 1 for update of s`,[call,digest])).rows[0]
   if(!row || (digest!==null && digest!==row.code_hash)) fail(401)
   const token=createHmac('sha256',key)
    .update(JSON.stringify(['voice-member',call,row.id,row.epoch,row.code_hash])).digest('hex')
   if(row.call_id===null){
    const fresh=await q('insert into demo.voice_calls(call_hash) values ($1) on conflict do nothing returning call_hash',[call])
    if(!fresh.rows.length) fail(401)
    const claim=await q(`update demo.pairings set call_id=$1,consumed_at=clock_timestamp()
      where code_hash=$2 and session_id=$3 and epoch=$4 and call_id is null
      and consumed_at is null and expires_at>clock_timestamp() returning epoch`,
      [call,digest,row.id,row.epoch])
    if(!claim.rows.length) fail(401)
    await q(`insert into demo.members(token_hash,session_id,epoch,role,locale,expires_at)
      values ($1,$2,$3,'dispatcher',$4,$5)`,[hash(token),row.id,row.epoch,row.locale,row.expires_at])
   }
   return token
  })
  const req=new Request('https://voice.invalid/',{headers:{cookie:'bo_session='+credential}})
  return sessionContext(req,'POST voice/tool',input,event,()=>fail(500),tx)
 }
 return {createPair,voiceContext}
}

const bridge=createVoiceBridge(transaction,()=>process.env.VOICE_TOOL_SECRET)
/** Issue {code, expiresAt} only to the authenticated dispatcher. Never log the code. */
export const createPair=bridge.createPair
/** Router must authenticateVoice first. Supply verified IDs and validated action input.
 * Same-call retries may repeat the original code. No browser cookie leaves this module. */
export const voiceContext=bridge.voiceContext
export const handlers:Handlers={'POST voice/pair':(_,ctx)=>createPair(ctx)}
