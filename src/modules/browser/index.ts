import type {Handlers} from '../../lib/bo'
import {openaiExtractor} from './extract'
import {runTurn, type Deps} from './orchestrator'
import {asSpeech, openaiTranscriber, parseAudio, type Transcriber} from './transcribe'

const fail = (status:number):never => {throw Object.assign(new Error('HTTP_'+status),{status})}
// Identifiant opaque généré par le navigateur pour chaque conversation (jamais le cookie de session).
export const CALL_ID = /^[A-Za-z0-9_-]{8,64}$/

export type BrowserDeps = Deps & {transcriber?:()=>Transcriber|undefined}
export function createHandlers(deps:BrowserDeps={extractor:()=>openaiExtractor(),transcriber:()=>openaiTranscriber()}):Handlers {
 return {
  'POST voice/browser':async(input,ctx)=>{
   if(ctx.role!=='dispatcher') fail(403)
   const text = String(input.text).trim(), callId = String(input.callId)
   if(!CALL_ID.test(callId) || !text || text.length>2000) fail(422)
   const cmd = text.startsWith('/')
   return runTurn(ctx,{callId,channel:'browser',speaker:cmd?'dispatcher':'customer',text},deps)
  },
  // Le texte transcrit revient au conseiller, qui le relit puis l'envoie comme une saisie à voice/browser.
  'POST voice/transcribe':async(input,ctx)=>{
   if(ctx.role!=='dispatcher') fail(403)
   const audio = parseAudio(String(input.audioId))
   const transcriber = deps.transcriber?.()
   if(!transcriber) fail(503)
   const response = {text:asSpeech(await transcriber!(audio,ctx.locale))}
   // Réponse enregistrée sous la clé du client : un rejeu ne relance pas un appel payant.
   return ctx.store.commit({changes:[],events:[],response})
  }
 }
}
export const handlers = createHandlers()
