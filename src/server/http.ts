import Ajv from 'ajv'
import formats from 'ajv-formats'
import type {Context, Row} from '../lib/bo'
import {handlers, specs, sessionContext} from './generated'

const ajv = formats(new Ajv({strict:false}))
const routes = new Map(Object.entries(specs).map(([route,s])=>[route,{
 input:ajv.compile(s.input), output:ajv.compile(s.output),tag:s.tag
}]))
function fail(status:number):never {throw Object.assign(new Error(),{status})}
const limit=256*1024
async function parse(req:Request){
 if(Number(req.headers.get('content-length'))>limit) fail(413)
 const reader=req.body?.getReader()
 if(!reader) fail(422)
 const decoder=new TextDecoder()
 let body='',size=0
 while(true){
  const {done,value}=await reader.read()
  if(done) break
  size+=value.length
  if(size>limit){await reader.cancel();fail(413)}
  body+=decoder.decode(value,{stream:true})
 }
 try{return JSON.parse(body+decoder.decode()) as Row}catch{fail(422)}
}

export async function serve(req:Request){
 const requestId=crypto.randomUUID()
 const headers=new Headers({'Cache-Control':'no-store','X-Request-Id':requestId})
 try{
  const url=new URL(req.url)
  const route=req.method+' '+url.pathname.replace(/^\/api\/v1\//,'')
  if(!routes.has(route)) fail(404)
  const post=req.method==='POST'
  const key=req.headers.get('idempotency-key')||''
  if(post){
   const origin=req.headers.get('origin')
   if((origin && origin!==url.origin)||req.headers.get('sec-fetch-site')==='cross-site') fail(403)
   if(key.length<8||key.length>128) fail(422)
   if(req.headers.get('content-type')?.split(';')[0]!=='application/json') fail(422)
  }
  const input=post?await parse(req):Object.fromEntries(url.searchParams)
  if(!post){
   for(const [name,field] of Object.entries(specs[route as keyof typeof specs].input.properties)){
    if(field.type==='integer' && typeof input[name]==='string' && /^\d+$/.test(String(input[name]))) input[name]=Number(input[name])
   }
  }
  if(!routes.get(route)?.input(input)) fail(422)
  if(!handlers[route]||route==='POST voice/tool') fail(503)
  const base=route==='GET health'?null:await sessionContext(req,route,input,key,c=>headers.append('Set-Cookie',c))
  async function run(name:string,data:Row,depth=0):Promise<Row>{
   const spec=routes.get(name)
   if(!spec||!handlers[name]||depth>8) fail(503)
   if(!spec.input(data)) fail(422)
   if(depth && (spec.tag==='C1'||name==='POST voice/tool')) fail(403)
   if(base){
    if(base.role==='customer' && name!=='GET tracking') fail(403)
    if(base.role!=='director' && (['C4','C6'].includes(spec.tag)||['POST sessions/reset','POST voice/pair'].includes(name))) fail(403)
    if(base.role==='technician' && ['C2','C5'].includes(spec.tag)) fail(403)
   }
   const ctx={...base,requestId,invoke:(n:string,d:Row)=>run(n,d,depth+1)} as Context
   const result=await handlers[name](data,ctx)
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
