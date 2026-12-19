import {voiceContext} from './voice-bridge'

type Authenticate = (req:Request, rawBody:string)=>unknown

function fail(status:number):never {
 throw Object.assign(new Error('HTTP_'+status),{status})
}

function record(value:unknown):value is Record<string,unknown>{
 return typeof value==='object' && value!==null && !Array.isArray(value)
}

function validId(value:unknown):value is string {
 return typeof value==='string' && /^[!-~]{1,256}$/.test(value)
}

async function verify(req:Request,rawBody:string,authenticate:Authenticate){
 try {
  const result=await authenticate(req,rawBody)
  if(!record(result)) fail(401)
  const {callId,eventId,action,args,code}=result
  if(!validId(callId)||!validId(eventId)||typeof action!=='string'||
    (code!==undefined && (typeof code!=='string'||!/^[a-f0-9]{16}$/.test(code)))) fail(401)
  return {callId,eventId,action,args,code}
 } catch {
  // Provider exceptions may contain credentials or request details.
  fail(401)
 }
}

export function createPhoneAdapter(context:typeof voiceContext){
 return async function authenticatedPhone(req:Request,rawBody:string,authenticate:Authenticate){
  const {callId,eventId,action,args,code}=await verify(req,rawBody,authenticate)
  if(action!=='turn') fail(403)
  if(!record(args)||Object.keys(args).length!==1||
    !Object.prototype.hasOwnProperty.call(args,'text')) fail(422)
  const value=args.text
  if(typeof value!=='string') fail(422)
  const text=value.trim()
  if(!text||text.length>2000) fail(422)
  if(text.startsWith('/')) fail(403)

  const input={callId,action:'turn' as const,args:{text}}
  const base=await context(callId,code,eventId,input)
  return {base,key:base.key,input}
 }
}

export const authenticatedPhone=createPhoneAdapter(voiceContext)
