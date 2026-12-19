// Transcription d'un court extrait micro. audioId = data URL audio (contrat figé, sans stockage).
// Aucun audio n'est conservé ; seul le texte revient, et il ne vaut jamais confirmation.
export type Audio = {bytes:Uint8Array; mime:string; ext:string}
export type Transcriber = (audio:Audio, locale:'fr'|'en') => Promise<string>

import {readFileSync} from 'node:fs'
import {MAX_AUDIO_BYTES} from './limits'
export {MAX_AUDIO_BYTES}
const EXT:Record<string,string> = {'audio/webm':'webm','audio/ogg':'ogg','audio/mp4':'mp4','audio/x-m4a':'m4a','audio/m4a':'m4a','audio/mpeg':'mp3','audio/wav':'wav','audio/x-wav':'wav'}
const fail = (status:number):never => {throw Object.assign(new Error('HTTP_'+status),{status})}

function magicOk(b:Uint8Array, ext:string) {
 const ascii = (o:number,s:string) => [...s].every((c,i)=>b[o+i]===c.charCodeAt(0))
 if(ext==='webm') return b[0]===0x1a && b[1]===0x45 && b[2]===0xdf && b[3]===0xa3
 if(ext==='ogg') return ascii(0,'OggS')
 if(ext==='wav') return ascii(0,'RIFF') && ascii(8,'WAVE')
 if(ext==='mp4' || ext==='m4a') return ascii(4,'ftyp')
 if(ext==='mp3') return ascii(0,'ID3') || (b[0]===0xff && (b[1]&0xe0)===0xe0)
 return false
}

export function parseAudio(audioId:string):Audio {
 const m = /^data:(audio\/[a-z0-9.+-]+)(?:;[a-z0-9.+-]+=[^;,]*)*;base64,([A-Za-z0-9+/]+={0,2})$/i.exec(audioId)
 if(!m) fail(422)
 const mime = m![1].toLowerCase(), ext = EXT[mime]
 if(!ext) fail(415)
 if(m![2].length*3/4 > MAX_AUDIO_BYTES) fail(413)
 const bytes = new Uint8Array(Buffer.from(m![2],'base64'))
 if(bytes.length<16 || !magicOk(bytes,ext)) fail(422)
 return {bytes,mime,ext}
}

// Client OpenAI injectable. Clé lue dans TRANSCRIPTION_KEY_FILE (secret d'exécution, comme le repli C) ou OPENAI_API_KEY.
// Sans clé : undefined, donc 503 honnête. Modèle : OPENAI_TRANSCRIBE_MODEL, sinon whisper-1 comme le repli C.
export function openaiTranscriber(env:Record<string,string|undefined>=process.env, fetcher:typeof fetch=fetch):Transcriber|undefined {
 let key:string|undefined
 try { key = (env.TRANSCRIPTION_KEY_FILE ? readFileSync(env.TRANSCRIPTION_KEY_FILE,'utf8') : env.OPENAI_API_KEY)?.trim() } catch { key = undefined }
 const model = env.OPENAI_TRANSCRIBE_MODEL || 'whisper-1'
 if(!key) return undefined
 return async (audio, locale) => {
  const form = new FormData()
  form.append('file',new Blob([new Uint8Array(audio.bytes)],{type:audio.mime}),'clip.'+audio.ext)
  form.append('model',model)
  form.append('language',locale)
  const res = await fetcher('https://api.openai.com/v1/audio/transcriptions',{method:'POST',headers:{'Authorization':'Bearer '+key},body:form,signal:AbortSignal.timeout(20000)})
  if(!res.ok) fail(503)
  const body = await res.json() as {text?:unknown}
  return typeof body.text==='string' ? body.text : ''
 }
}

// Une parole transcrite ne peut jamais devenir une commande de confirmation.
export const asSpeech = (text:string) => text.replace(/^[\s/]+/,'').replace(/\s+/g,' ').trim().slice(0,2000)
