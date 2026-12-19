import {fallbackHandlers} from '../modules/voicebackup'
import {handlers as pairing} from './voice-bridge'
import {createHash} from 'node:crypto'
import Ajv from 'ajv'
import formats from 'ajv-formats'
import type {Context, Handlers, Row} from '../lib/bo'
import {handlers, specs, sessionContext} from './generated'

const ajv = formats(new Ajv({strict:false,ownProperties:true,strictNumbers:true}))
const routes = new Map(Object.entries(specs).map(([route,s])=>[route,{
 input:ajv.compile(s.input), output:ajv.compile(s.output),tag:s.tag
}]))
function fail(status:number):never {throw Object.assign(new Error(),{status})}
const limit=256*1024
async function parse(req:Request,limitBytes=limit){
 if(Number(req.headers.get('content-length'))>limitBytes) fail(413)
 const reader=req.body?.getReader()
 if(!reader) fail(422)
 const decoder=new TextDecoder()
 let body='',size=0
 while(true){
  const {done,value}=await reader.read()
  if(done) break
  size+=value.length
  if(size>limitBytes){await reader.cancel();fail(413)}
  body+=decoder.decode(value,{stream:true})
 }
 try{return JSON.parse(body+decoder.decode()) as Row}catch{fail(422)}
}

type Base=Omit<Context,'invoke'|'requestId'>
type Session=(req:Request,route:string,input:Row,key:string,cookie:(value:string)=>void)=>Promise<Base>

function canonical(data:Row){
 return JSON.stringify(data,(_,value)=>value && typeof value==='object' && !Array.isArray(value)
  ?Object.fromEntries(Object.keys(value).sort().map(k=>[k,value[k]])):value)
}

export const createRouter=(actions:Handlers,session:Session)=>async (req:Request)=>{
 const requestId=crypto.randomUUID()
 const headers=new Headers({'Cache-Control':'no-store','X-Request-Id':requestId})
 try{
  const url=new URL(req.url)
  const publicDemo=process.env.BREVAN_PUBLIC_DEMO==='1'
  const route=req.method+' '+url.pathname.replace(/^\/api\/v1\//,'')
  if(route==='POST voice/tool') fail(401)
  if(!routes.has(route)) fail(404)
  const post=req.method==='POST'
  const key=req.headers.get('idempotency-key')||''
  if(post){
   const origin=req.headers.get('origin')
   if((origin && origin!==(process.env.BREVAN_ORIGIN||url.origin))||req.headers.get('sec-fetch-site')==='cross-site') fail(403)
   if(key.length<8||key.length>128) fail(422)
   if(req.headers.get('content-type')?.split(';')[0]!=='application/json') fail(422)
  }
  const input=post?await parse(req,route==='POST voice/transcribe'?3*1024*1024:limit):Object.fromEntries(url.searchParams)
  if(!post){
   for(const [name,field] of Object.entries(specs[route as keyof typeof specs].input.properties)){
    if(field.type==='integer' && typeof input[name]==='string' && /^\d+$/.test(String(input[name]))) input[name]=Number(input[name])
   }
  }
  if(!routes.get(route)?.input(input)) fail(422)
  if(!actions[route]) fail(503)
  const base=route==='GET health'?null:await session(req,route,input,key,c=>headers.append('Set-Cookie',c))
  async function run(name:string,data:Row,depth=0,parent=key,parentRoute=route,operation?:string):Promise<Row>{
   const spec=routes.get(name)
   if(!spec||!actions[name]||depth>8) fail(503)
   const mutation=name.startsWith('POST ')
   if(depth && (!base||spec.tag==='C1'||name==='POST voice/tool'||(mutation&&!post))) fail(403)
   if(base){
    if(base.role==='customer' && name!=='GET tracking') fail(403)
    if(base.role!=='director' && (['C4','C6'].includes(spec.tag)||name==='POST sessions/reset')) fail(403)
    if(base.role==='technician' && ['C2','C5'].includes(spec.tag)) fail(403)
    if(mutation && spec.tag!=='C1' && base.role!=='dispatcher') fail(403)
   }
   if(!spec.input(data)) fail(422)
   if(publicDemo){
    // Public visitors only open their own session overlays. Reference data
    // remains server-side for pricing, aggregate map and dispatch calculations.
    const demoId=(id:unknown)=>typeof id==='string' && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id)
    if(data.customerId!==undefined&&!demoId(data.customerId)) fail(404)
    if(data.jobId!==undefined&&!demoId(String(data.jobId).split('~')[0])) fail(404)
    if(name==='POST jobs'&&data.equipmentId!==undefined) fail(403)
    if(name==='GET search') fail(403)
   }
   const invocationKey=depth && base ? createHash('sha256').update(JSON.stringify([
    base.sessionId,base.epoch,parentRoute,parent,name,operation===undefined?['input',canonical(data)]:['operation',operation]
   ])).digest('hex'):key
   const scoped=depth?base?.store.forInvocation?.(name,invocationKey,data):base?.store
   const store=scoped??base?.store
   const ctx={...base,store,key:invocationKey,requestId,invoke:(n:string,d:Row,op?:string)=>run(n,d,depth+1,invocationKey,name,op)} as Context
   const replay=mutation && spec.tag!=='C1'?await scoped?.replay?.():null
   const result=replay??await actions[name](data,ctx)
   if(publicDemo && ['GET jobs','GET customers'].includes(name) && Array.isArray(result.items))
    result.items=result.items.filter((r:Row)=>r.source==='demo')
   if(!spec.output(result)) fail(503)
   return result
  }
  return Response.json(await run(route,input),{headers})
 }catch(error){
  const n=Number((error as {status?:number})?.status)
  const status=Number.isInteger(n)&&n>=400&&n<500?n:503
  headers.delete('Set-Cookie')
  return Response.json({code:'HTTP_'+status,message:status===503?'Service indisponible':'Requête refusée',requestId},{status,headers})
 }
}

export const serve=createRouter({...fallbackHandlers,...handlers,...pairing},sessionContext)
