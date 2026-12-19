'use client'

// Conversation vocale en direct dans la page conseiller, sans téléphone ni modification du serveur.
// L'agent ElevenLabs appelle le client tool `brevan_turn` : la page envoie les mots de l'appelant à
// POST /api/v1/voice/browser (même origine, cookie conseiller), puis renvoie à l'agent la réponse affichée.
// La parole ne confirme jamais rien : créneau, devis et refus restent sur les boutons du conseiller.
import {useEffect, useRef, useState} from 'react'
import s from './VoiceAgent.module.css'

type Lang = 'fr'|'en'
// Identifiant public de l'agent « Brévan OS · navigateur » (pas un secret).
export const VOICE_AGENT_ID = 'agent_8201ma7b7d76e1jr40rwsx14tzvd'
// SDK officiel @elevenlabs/client (build IIFE), version figée et intégrité vérifiée, chargé au premier clic.
export const CLIENT_SDK = 'https://unpkg.com/@elevenlabs/client@1.38.0/dist/lib.iife.js'
const SDK_INTEGRITY = 'sha384-+PQxWysyJwneDTIqR+wkVLvA0z/AwkUQBlyFB7oPv/MU4d9L+U68XU5W/+dFCu5s'
const CONNECT_MS = 20000

export type Deliver = (text:string, key:string) => Promise<{reply:string}>

// Le serveur lit un texte commençant par « / » comme une commande du conseiller (créneau, devis, refus).
// On retire donc tout « / » ou « \ » initial : la voix ne transmet que du texte libre de l'appelant.
export const callerText = (raw:unknown) =>
 String(raw ?? '').replace(/^[\s/\\]+/, '').replace(/\s+/g, ' ').trim().slice(0, 2000)

export const TOOL_TEXT = {
 fr:{empty:'Aucun mot reçu. Demandez à l’appelant de répéter.',
  busy:'Un envoi est déjà en cours. Demandez à l’appelant de patienter un instant.',
  failed:'Le système ne répond pas. Le conseiller prend le relais à l’écran.'},
 en:{empty:'No words received. Ask the caller to repeat.',
  busy:'A message is already being sent. Ask the caller to wait a moment.',
  failed:'The system is not responding. The dispatcher takes over on screen.'}
}

// Handler du client tool : une clé d'idempotence neuve par tour, la réponse du serveur renvoyée telle quelle.
export function brevanTurn(deliver:Deliver, lang:()=>Lang, onError?:(e:unknown)=>void) {
 return async (params:{text?:unknown}|undefined):Promise<string> => {
  const m = TOOL_TEXT[lang()]
  const text = callerText(params?.text)
  if(!text) return m.empty
  try { return (await deliver(text, crypto.randomUUID())).reply }
  catch(e) {
   onError?.(e)
   return (e as {code?:string})?.code==='busy' ? m.busy : m.failed
  }
 }
}

type Session = {endSession:()=>Promise<void>}
type Sdk = {Conversation:{startSession:(o:Record<string,unknown>)=>Promise<Session>}}
let loading:Promise<Sdk>|undefined
function loadSdk():Promise<Sdk> {
 const w = window as unknown as {ElevenLabsClient?:Sdk}
 if(w.ElevenLabsClient) return Promise.resolve(w.ElevenLabsClient)
 return loading ??= new Promise<Sdk>((resolve,reject)=>{
  const el = document.createElement('script')
  el.src = CLIENT_SDK; el.async = true; el.crossOrigin = 'anonymous'; el.integrity = SDK_INTEGRITY
  el.onload = () => w.ElevenLabsClient ? resolve(w.ElevenLabsClient) : reject(new Error('sdk'))
  el.onerror = () => {el.remove(); reject(new Error('sdk'))}
  document.head.appendChild(el)
 }).catch(e=>{loading = undefined; throw e})
}
const within = <T,>(p:Promise<T>, ms:number) =>
 Promise.race([p, new Promise<never>((_,reject)=>setTimeout(()=>reject(new Error('timeout')),ms))])

type Phase = 'idle'|'connecting'|'listening'|'speaking'|'ended'|'error'
const V = {
 fr:{start:'Parler à l’agent', stop:'Raccrocher', again:'Reparler à l’agent',
  phase:{idle:'Agent vocal', connecting:'Connexion…', listening:'En écoute', speaking:'L’agent parle',
   ended:'Conversation terminée', error:'Voix indisponible · utilisez le micro ou le clavier'},
  note:'La voix ne confirme rien : le créneau et le devis se valident avec les boutons à l’écran.'},
 en:{start:'Talk to the agent', stop:'Hang up', again:'Talk to the agent again',
  phase:{idle:'Voice agent', connecting:'Connecting…', listening:'Listening', speaking:'Agent speaking',
   ended:'Conversation ended', error:'Voice unavailable · use the microphone or the keyboard'},
  note:'Voice never confirms anything: the slot and the quote are validated with the on-screen buttons.'}
}

// lang : langue de l'interface ; speech : langue de la session côté API, donc des réponses lues par l'agent.
export default function VoiceAgent({lang, speech=lang, deliver, disabled}:{lang:Lang; speech?:Lang; deliver:Deliver; disabled?:boolean}) {
 const [phase,setPhase] = useState<Phase>('idle')
 const session = useRef<Session|null>(null)
 const alive = useRef(true)
 const failed = useRef(false)
 const open = useRef(false) // session ouverte : ignore les événements tardifs après « Raccrocher »
 const latest = useRef({deliver, speech})
 const t = V[lang]
 useEffect(()=>{latest.current = {deliver, speech}})
 useEffect(()=>{
  alive.current = true
  return ()=>{alive.current = false; open.current = false; const c = session.current; session.current = null; void c?.endSession().catch(()=>{})}
 },[])
 const live = phase==='connecting'||phase==='listening'||phase==='speaking'

 async function start() {
  if(session.current || live) return
  let starting:Promise<Session>|undefined
  setPhase('connecting'); open.current = true
  try {
   if(!navigator.mediaDevices?.getUserMedia) throw new Error('mic')
   // Autorisation micro demandée d'abord : un refus donne un message clair, sans ouvrir de session.
   const probe = await navigator.mediaDevices.getUserMedia({audio:true})
   probe.getTracks().forEach(track=>track.stop())
   const sdk = await within(loadSdk(), CONNECT_MS)
   failed.current = false
   starting = sdk.Conversation.startSession({
    agentId:VOICE_AGENT_ID,
    connectionType:'websocket',
    overrides:{agent:{language:speech}},
    clientTools:{brevan_turn:brevanTurn((text,key)=>latest.current.deliver(text,key), ()=>latest.current.speech)},
    onModeChange:({mode}:{mode:string})=>{if(alive.current && open.current) setPhase(mode==='speaking'?'speaking':'listening')},
    onDisconnect:()=>{open.current = false; session.current = null; if(alive.current) setPhase(failed.current?'error':'ended')},
    // Une erreur en cours d'appel ne coupe pas l'affichage : la déconnexion qui suit affiche « Voix indisponible ».
    onError:()=>{failed.current = true}
   })
   const conv = await within(starting, CONNECT_MS)
   if(!alive.current || !open.current) return void conv.endSession().catch(()=>{})
   session.current = conv
   setPhase(p=>p==='connecting'?'listening':p)
  } catch {
   open.current = false; session.current = null
   // Délai dépassé : si la session finit par s'ouvrir, on la referme aussitôt.
   starting?.then(c=>c.endSession()).catch(()=>{})
   if(alive.current) setPhase('error')
  }
 }
 async function stop() {
  const c = session.current
  open.current = false; session.current = null
  setPhase('ended')
  await c?.endSession().catch(()=>{})
 }

 return <div className={s.voice} data-phase={phase}>
  <div className={s.row}>
   {live
    ? <button type="button" className={s.stop} onClick={()=>void stop()} disabled={phase==='connecting'}>{t.stop}</button>
    : <button type="button" className={s.start} onClick={()=>void start()} disabled={disabled}>{phase==='idle'?t.start:t.again}</button>}
   <span className={s.state} role="status" aria-live="polite">
    <i className={s.dot} aria-hidden="true"/>{t.phase[phase]}
   </span>
  </div>
  {live && <p className={s.note}>{t.note}</p>}
 </div>
}
