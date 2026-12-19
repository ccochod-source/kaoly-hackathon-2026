import {test} from 'node:test'
import assert from 'node:assert/strict'
import type {Row} from '../../lib/bo'
import {createHandlers} from './index'
import {captureSpeech, micSupported} from './mic'
import {MAX_AUDIO_BYTES, openaiTranscriber, parseAudio} from './transcribe'
import {context, memoryStore} from './testkit'

const webm = (n=64) => { const b = Buffer.alloc(n); b.set([0x1a,0x45,0xdf,0xa3]); return b }
const url = (mime:string, b:Buffer) => `data:${mime};base64,${b.toString('base64')}`
const noInvoke = async () => { throw Object.assign(new Error(),{status:503}) }

test('audio data URL: whitelist, magic bytes and size', () => {
 assert.equal(parseAudio(url('audio/webm;codecs=opus',webm())).ext,'webm')
 const wav = Buffer.alloc(32); wav.write('RIFF',0); wav.write('WAVE',8)
 assert.equal(parseAudio(url('audio/wav',wav)).mime,'audio/wav')
 assert.throws(()=>parseAudio('audio-123'),{status:422})
 assert.throws(()=>parseAudio(url('image/png',webm())),{status:422})
 assert.throws(()=>parseAudio(url('audio/flac',webm())),{status:415})
 assert.throws(()=>parseAudio(url('audio/ogg',webm())),{status:422}) // contenu non conforme au type annoncé
 assert.throws(()=>parseAudio(url('audio/webm',webm(MAX_AUDIO_BYTES+1024))),{status:413})
})

test('transcribe: substitute client, speech never becomes a command, honest 503 when not configured', async () => {
 const mem = memoryStore()
 let seen:Row = {}
 const h = createHandlers({transcriber:()=>async(a,locale)=>{seen={mime:a.mime,locale}; return '  /creneau 1 n2 oui'}})
 const out = await h['POST voice/transcribe']({audioId:url('audio/webm',webm())},context(mem.store,noInvoke))
 assert.deepEqual(out,{text:'creneau 1 n2 oui'})
 assert.deepEqual(seen,{mime:'audio/webm',locale:'fr'})
 await assert.rejects(createHandlers({transcriber:()=>undefined})['POST voice/transcribe']({audioId:url('audio/webm',webm())},context(mem.store,noInvoke)),{status:503})
 await assert.rejects(h['POST voice/transcribe']({audioId:url('audio/webm',webm())},context(mem.store,noInvoke,{role:'director'})),{status:403})
})

test('OpenAI transcription request shape without network; missing config disables it', async () => {
 let form:FormData|undefined, auth = ''
 const fetcher = (async (_u:string,init:RequestInit) => { form = init.body as FormData; auth = String((init.headers as Row).Authorization); return Response.json({text:'la chambre froide est en panne'}) }) as typeof fetch
 const t = openaiTranscriber({OPENAI_API_KEY:'test-key',OPENAI_TRANSCRIBE_MODEL:'test-transcribe'},fetcher)!
 assert.equal(await t(parseAudio(url('audio/webm',webm())),'fr'),'la chambre froide est en panne')
 assert.equal(form!.get('model'),'test-transcribe')
 assert.equal(form!.get('language'),'fr')
 assert.equal((form!.get('file') as File).name,'clip.webm')
 assert.equal(auth,'Bearer test-key')
 assert.equal(openaiTranscriber({OPENAI_TRANSCRIBE_MODEL:'m'}),undefined)
 assert.equal(openaiTranscriber({TRANSCRIPTION_KEY_FILE:'/nonexistent/key'}),undefined)
 const {mkdtempSync,writeFileSync} = await import('node:fs'), {join} = await import('node:path'), {tmpdir} = await import('node:os')
 const file = join(mkdtempSync(join(tmpdir(),'bo-')),'key'); writeFileSync(file,'file-key\n')
 await openaiTranscriber({TRANSCRIPTION_KEY_FILE:file,OPENAI_API_KEY:'other'},fetcher)!(parseAudio(url('audio/webm',webm())),'en')
 assert.equal(auth,'Bearer file-key')
 assert.equal(form!.get('model'),'whisper-1')
})

test('mic unavailable: the caller keeps typing on the same conversation', async () => {
 assert.equal(micSupported(),false)
 assert.deepEqual(await captureSpeech(),{ok:false,reason:'unsupported'})
})
