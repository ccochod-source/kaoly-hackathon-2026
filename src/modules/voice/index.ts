import {createHash, timingSafeEqual} from 'node:crypto'
import type {Handlers, Row} from '../../lib/bo'
import {openaiExtractor} from '../browser/extract'
import {loadCall, runTurn, type Deps, type Input} from '../browser/orchestrator'
import {asSpeech} from '../browser/transcribe'

// Adaptateur des outils serveur ElevenLabs (webhooks). Vérifié dans la documentation officielle :
// en-têtes à valeur fixe, secrète ({secret_id}) ou variable dynamique ; system__conversation_id lié à une
// propriété du corps par dynamic_variable ; aucun identifiant d'invocation ni signature HMAC fournis.
// 'turn' (args.text) relaie la parole de l'appelant au même orchestrateur que le texte, comme préparé par C.
export const VOICE_ACTIONS = ['pair','identify','createCustomer','createJob','diagnose','options','book','quote','order','status','end','turn'] as const
export type VoiceAction = typeof VOICE_ACTIONS[number]
export type VoiceEvent = {callId:string; eventId:string; action:VoiceAction; args:Row; code?:string}

const fail = (status:number):never => {throw Object.assign(new Error('HTTP_'+status),{status})}
const sha = (s:string) => createHash('sha256').update(s).digest()
export const VOICE_CALL_ID = /^[A-Za-z0-9_-]{8,64}$/
const MAX_BODY = 16*1024

export function canonical(v:unknown):string {
 return JSON.stringify(v,(_,x)=>x && typeof x==='object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])) : x)
}

/**
 * Authentifie un appel d'outil ElevenLabs puis renvoie {callId, eventId, action, args, code?}.
 * Corps attendu : {callId: system__conversation_id, turn: system__agent_turns, action, args, code?}.
 * Secret : Authorization: Bearer <VOICE_TOOL_SECRET> (ou X-Voice-Tool-Secret), comparé à temps constant.
 * eventId : empreinte de la conversation, du tour logique, de l'action et des arguments normalisés.
 * Le même outil rejoué dans le même tour donne le même eventId ; une répétition volontaire à un tour suivant, un autre.
 */
export async function authenticateVoice(req:Request, rawBody:string, env:Record<string,string|undefined>=process.env):Promise<VoiceEvent> {
 const secret = env.VOICE_TOOL_SECRET
 if(!secret || secret.length<16) fail(503) // téléphone désactivé tant que le secret n'est pas configuré
 const auth = req.headers.get('authorization') ?? ''
 const given = auth.startsWith('Bearer ') ? auth.slice(7).trim() : (req.headers.get('x-voice-tool-secret') ?? '')
 if(!timingSafeEqual(sha(given),sha(secret!)) || !given) fail(401)
 if(req.method!=='POST' || req.headers.get('content-type')?.split(';')[0].trim()!=='application/json') fail(422)
 if(rawBody.length>MAX_BODY) fail(413)
 let body:Row
 try { body = JSON.parse(rawBody) } catch { return fail(422) }
 if(!body || typeof body!=='object' || Array.isArray(body)) fail(422)
 if(Object.keys(body).some(k=>!['callId','turn','action','args','code'].includes(k))) fail(422)
 const {callId,turn,action,code} = body, args = body.args ?? {}
 if(typeof callId!=='string' || !VOICE_CALL_ID.test(callId)) fail(422)
 if(typeof action!=='string' || !(VOICE_ACTIONS as readonly string[]).includes(action)) fail(422)
 if(!args || typeof args!=='object' || Array.isArray(args)) fail(422)
 if(code!==undefined && (typeof code!=='string' || !/^[A-Za-z0-9]{4,32}$/.test(code))) fail(422)
 // Sans tour logique fiable, impossible de distinguer un rejeu d'une répétition : l'appel est refusé.
 const t = typeof turn==='number' && Number.isSafeInteger(turn) && turn>=0 ? String(turn) : typeof turn==='string' && /^\d{1,6}$/.test(turn) ? turn : fail(422)
 const eventId = 'vt-'+createHash('sha256').update(canonical([callId,t,action,args])).digest('hex').slice(0,48)
 return {callId:callId as string,eventId,action:action as VoiceAction,args:args as Row,...(code?{code:code as string}:{})}
}

const text = (args:Row, k:string, max=500) => typeof args[k]==='string' && (args[k] as string).trim() ? (args[k] as string).trim().slice(0,max) : undefined
export function toInput(action:VoiceAction, args:Row):Input {
 switch(action) {
  case 'identify': case 'createCustomer':
   return {kind:'facts',name:text(args,'name',120),city:text(args,'city',80),symptoms:text(args,'symptoms'),address:text(args,'address',200)}
  case 'book': { const n = Number(args.slot); return {kind:'request',what:'book',...(Number.isInteger(n)&&n>0?{slot:n}:{})} }
  case 'order': return {kind:'request',what:'order',...(text(args,'offerId',64)?{offerId:text(args,'offerId',64)}:{})}
  case 'end': return {kind:'request',what:'end'}
  case 'turn': return {kind:'text',text:asSpeech(text(args,'text',2000) ?? '')} // jamais une commande
 }
 return {kind:'facts'} // pair, createJob, diagnose, options, quote, status : l'orchestrateur avance seul
}

export function createVoiceHandlers(deps:Deps={extractor:()=>openaiExtractor()}):Handlers { return {
 // Contexte fourni par C (voiceContext, lié au dossier par code vérifié) ; ctx.key = eventId.
 'POST voice/tool':async(input,ctx)=>{
  const action = String(input.action) as VoiceAction, callId = String(input.callId), args = (input.args ?? {}) as Row
  if(!VOICE_ACTIONS.includes(action) || !VOICE_CALL_ID.test(callId)) fail(422)
  const out = await runTurn(ctx,{callId,channel:'phone',speaker:action==='turn'?'customer':'agent',text:action+' '+canonical(args).slice(0,1000),input:toInput(action,args)},deps)
  const {reply,step,jobId,priority,turnId} = out
  return {result:{reply,step,turnId,...(jobId?{jobId}:{}),...(priority?{priority}:{})}}
 },
 // Tours horodatés {callId, turnId, speaker, text, at}, réservés au personnel interne.
 'GET voice/history':async(input,ctx)=>{
  if(ctx.role!=='dispatcher' && ctx.role!=='director') fail(403)
  const {state} = await loadCall(ctx,String(input.callId))
  return {items:state?.turns ?? []}
 }
}}
export const handlers = createVoiceHandlers()
