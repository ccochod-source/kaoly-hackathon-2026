// Aide côté navigateur pour la vue conseiller : un court extrait micro, transcrit, à relire avant envoi.
// Si le micro est absent, refusé ou en échec, l'appelant garde la saisie texte sur le même callId.
import {api} from '../../lib/bo/client'
import {MAX_AUDIO_BYTES} from './limits'

export type MicResult = {ok:true; text:string} | {ok:false; reason:'unsupported'|'denied'|'too_long'|'failed'; status?:number}
export const MIC_MAX_MS = 15000

export function micSupported() {
 return typeof navigator!=='undefined' && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder!=='undefined'
}
export const newCallId = () => crypto.randomUUID() // opaque, une par conversation, jamais le cookie

function toDataUrl(blob:Blob):Promise<string> {
 return new Promise((resolve,reject)=>{const r = new FileReader(); r.onload=()=>resolve(String(r.result)); r.onerror=()=>reject(r.error); r.readAsDataURL(blob)})
}

// Enregistre jusqu'à `stop` (promesse résolue par le bouton « Terminer ») ou MIC_MAX_MS, puis transcrit.
export async function captureSpeech(stop?:Promise<unknown>, maxMs=MIC_MAX_MS):Promise<MicResult> {
 if(!micSupported()) return {ok:false,reason:'unsupported'}
 let stream:MediaStream
 try { stream = await navigator.mediaDevices.getUserMedia({audio:true}) }
 catch(e) { return {ok:false,reason:(e as DOMException)?.name==='NotAllowedError'?'denied':'failed'} }
 try {
  const mimeType = ['audio/webm;codecs=opus','audio/ogg;codecs=opus','audio/mp4'].find(t=>MediaRecorder.isTypeSupported(t))
  const rec = new MediaRecorder(stream,{...(mimeType?{mimeType}:{}),audioBitsPerSecond:24000})
  const chunks:Blob[] = []
  rec.ondataavailable = e => { if(e.data.size) chunks.push(e.data) }
  const done = new Promise<void>(resolve=>{rec.onstop=()=>resolve()})
  rec.start()
  await Promise.race([stop ?? new Promise(()=>{}), new Promise(r=>setTimeout(r,maxMs))])
  if(rec.state!=='inactive') rec.stop()
  await done
  const blob = new Blob(chunks,{type:rec.mimeType||mimeType||'audio/webm'})
  const audioId = await toDataUrl(blob)
  if(audioId.length*3/4 > MAX_AUDIO_BYTES) return {ok:false,reason:'too_long'}
  const {text} = await api<{text:string}>('POST voice/transcribe',{audioId})
  return {ok:true,text}
 } catch(e) {
  return {ok:false,reason:'failed',status:(e as {status?:number})?.status}
 } finally {
  stream.getTracks().forEach(t=>t.stop())
 }
}

// Envoi d'un tour, identique pour le texte tapé et le texte transcrit relu : même callId, donc même dossier.
export const sendTurn = (callId:string, text:string, key?:string) => api('POST voice/browser',{callId,text},key)
