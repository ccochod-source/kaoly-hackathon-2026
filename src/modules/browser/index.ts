import type {Handlers} from '../../lib/bo'
import {openaiExtractor} from './extract'
import {runTurn, type Deps} from './orchestrator'

const fail = (status:number):never => {throw Object.assign(new Error('HTTP_'+status),{status})}
// Identifiant opaque généré par le navigateur pour chaque conversation (jamais le cookie de session).
export const CALL_ID = /^[A-Za-z0-9_-]{8,64}$/

export function createHandlers(deps:Deps={extractor:()=>openaiExtractor()}):Handlers {
 return {
  'POST voice/browser':async(input,ctx)=>{
   if(ctx.role!=='dispatcher') fail(403)
   const text = String(input.text).trim(), callId = String(input.callId)
   if(!CALL_ID.test(callId) || !text || text.length>2000) fail(422)
   const cmd = text.startsWith('/')
   return runTurn(ctx,{callId,channel:'browser',speaker:cmd?'dispatcher':'customer',text},deps)
  }
 }
}
export const handlers = createHandlers()
