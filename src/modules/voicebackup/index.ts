import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import type {Context, Handlers, Row, Site} from '../../lib/bo'

function fail(status:number):never {
  throw Object.assign(new Error('Voice intake failed'), {status})
}

function field(value:unknown, max:number) {
  if(typeof value !== 'string' || !value.trim() || value.includes('\0') || value.length > max) fail(422)
  return value.trim()
}

type Intake = {
  site?:Site
  name?:string
  address?:string
  symptoms?:string
  english?:boolean
  pending?:string
  proposal?:Row
  version?:number
}

const fault = /\b(?:panne|arr[eê]t(?:ée?|e)?|perte|plus de froid|pas de froid|ne (?:fait|fonctionne|refroidit|marche) (?:plus|pas)|fuite|chaud|monte|hs|en rade|cassée?|refroidit plus|fonctionne plus|broken|down|stopped|failed|failure|warm|leaking|no cooling|not (?:working|cooling)|won['’]t cool|isn['’]t cooling|maintenance|entretien)\b/i
const street = /\b\d{1,5}(?:\s*(?:bis|ter))?\s*,?\s+(?:(?:rue|avenue|av\.?|boulevard|bd|place|quai|chemin|cours|allée|impasse|route|passage)\s+[^,;.!?]+?|[\p{L} '-]+?\s+(?:street|road|lane|st|rd))(?=\s+(?:(?:à|in)\s+)?(?:paris|lyon|\d{5}|mon|ma|le frigo|la chambre|our|the|my)\b|[,;.!?]|$)/iu
const restaurant = /\b(?:restaurant|resto|brasserie|bistrot?|café|cafe|pizzeria|nom de l['’]établissement)\s*(?:(?:is called|is|called|s['’]appelle|named)\s+|[:=-]\s*)?["«]?([^,;.!?"»]+?)(?=\s+(?:à|in|au|at|situé|located|paris|lyon|\d+|mon|ma|our|my|the|le frigo|la chambre)\b|[,;.!?"»]|$)/i

function collect(state:Intake, text:string, ctx:Context) {
  const paris = /\b(?:paris|idf|75\d{3}|[îi]le[- ]de[- ]france)\b/i.test(text)
  const lyon = /\b(?:lyon|69\d{3})\b/i.test(text)
  if(paris || lyon) state.site = paris && lyon ? undefined : paris ? 'idf' : 'lyon'
  const address = text.match(street)?.[0]
  if(address) state.address = field(address,256)
  const leadingName = text.match(/^([\p{Lu}][\p{L} '&’–-]{1,79}?)(?:,| (?:à|in) (?:Paris|Lyon)\b)/u)?.[1]
  const name = text.match(restaurant)?.[1]?.trim() ??
    (leadingName && !/^(?:bonjour|hello|hi|restaurant|mon restaurant|my restaurant|paris|lyon)$/i.test(leadingName) ? leadingName : undefined)
  if(name && !/^\d/.test(name) && /\p{L}/u.test(name) && !/^(?:à|in|at|au|paris|lyon|is|situé|located)(?:\s|$)/iu.test(name) && !fault.test(name))
    state.name = field(name,256)
  else if(!state.name && state.site && state.version && !paris && !lyon && !address && !fault.test(text)
    && /^[\p{L}][\p{L} '&’–-]{1,79}$/u.test(text) && !/^(?:oui|non|yes|no|bonjour|hello|restaurant)$/i.test(text))
    state.name = text
  if(fault.test(text) || /\b(?:marchandises?|denrées?|goods|food|stock)\b/i.test(text) && state.symptoms)
    state.symptoms = field([state.symptoms,text].filter(Boolean).join(' '),4000)
  if(/\b(?:hello|our|my|the|fridge|freezer|broken|cooling|food|street|called)\b/i.test(text)) state.english = true
  else if(/\b(?:bonjour|nous|mon|ma|frigo|froid|panne|marchandises?)\b/i.test(text)) state.english = false
  state.english ??= ctx.locale === 'en'
}

const questions = {
  site:['Paris ou Lyon ?', 'Paris or Lyon?'],
  name:['Quel est le nom du restaurant ?', 'What is the restaurant name?'],
  address:['Quel est le numéro et le nom de la rue ?', 'What is the street number and name?'],
  symptoms:['Quelle est la panne ? Des marchandises sont-elles exposées ?', 'What is wrong? Is any food at risk?']
}

async function browser(input:Row, ctx:Context) {
  if(ctx.role !== 'dispatcher') fail(403)
  const id = field(input.callId,128)
  const text = field(input.text,4000).replace(/\s+/g,' ')
  const kind = 'voiceIntake'
  const state:Intake = {...await ctx.store.get(kind,id)}
  let version = state.version ?? 0
  function batch(response:Row) {
    return {
      changes:[{kind,id,expectedVersion:version,payload:{...state,version:version+1}}],
      events:[{kind:'voice.turn',entityId:id,version:version+1,payload:{ready:!!state.proposal}}],
      response
    }
  }

  if(!state.proposal) {
    const owner = createHash('sha256').update(JSON.stringify([ctx.key,id,text])).digest('hex')
    if(state.pending && state.pending !== owner) fail(409)
    if(!state.pending) collect(state,text,ctx)
    const missing = (Object.keys(questions) as (keyof typeof questions)[]).filter(key=>!state[key])
    if(missing.length) return ctx.store.commit(batch({
      reply:questions[missing[0]][state.english ? 1 : 0],
      actions:[{type:'clarify',missing}]
    }))

    // Claim this call before side effects. Retries with the original key replay nested mutations.
    if(!state.pending && ctx.store.forInvocation) {
      state.pending = owner
      const claim = ctx.store.forInvocation('POST voice/browser/claim',owner,{id})
      await claim.commit(batch({claimed:true}))
      version++
    }
    const {site,name,address,symptoms} = state
    const {customerId} = await ctx.invoke('POST customers',{site,name,address,city:site==='idf'?'Paris':'Lyon'},'customer')
    const job = await ctx.invoke('POST jobs',{site,customerId,symptoms},'job')
    const jobId = job.jobId
    const quote = await ctx.invoke('POST quotes',{jobId,hours:1,parts:[]},'quote')
    const options = await ctx.invoke('POST dispatch/options',{jobId},'options')
    if(!Array.isArray(options.candidates)) fail(502)
    state.proposal = {type:'proposal',customerId,jobId,priority:job.priority,version:quote.version,
      quoteId:quote.quoteId,quote,slots:options.candidates,options}
    delete state.pending
  }
  const available = (state.proposal.slots as unknown[]).length > 0
  const reply = available
    ? ['Devis et créneaux à vérifier avec le conseiller. Aucune réservation.', 'Review the quote and slots with the advisor. Nothing booked.']
    : ['Aucun créneau disponible. Transmettre au responsable planning.', 'No slots available. Escalate to dispatch.']
  return ctx.store.commit(batch({reply:reply[state.english?1:0],actions:[state.proposal]}))
}

async function transcribe(input:Row, ctx:Context) {
  if(ctx.role !== 'dispatcher') fail(403)
  const url = field(input.audioId,250000)
  const match = /^data:audio\/(webm|mp4)(?:;codecs=(?:opus|mp4a\.40\.2))?;base64,([A-Za-z0-9+/]+={0,2})$/.exec(url)
  if(!match) fail(422)
  const bytes = Buffer.from(match[2],'base64')
  if(!bytes.length || bytes.toString('base64') !== match[2]) fail(422)
  const key = process.env.TRANSCRIPTION_KEY_FILE ? readFileSync(process.env.TRANSCRIPTION_KEY_FILE,'utf8').trim() : process.env.OPENAI_API_KEY?.trim()
  if(!key) fail(503)
  const form = new FormData()
  form.set('model','whisper-1')
  form.set('file',new Blob([new Uint8Array(bytes)],{type:'audio/'+match[1]}),'voice.'+match[1])
  try {
    const response = await fetch('https://api.openai.com/v1/audio/transcriptions',{
      method:'POST',headers:{Authorization:'Bearer '+key},body:form,redirect:'error',signal:AbortSignal.timeout(20000)
    })
    if(!response.ok) fail(502)
    const {text} = await response.json()
    return {text:field(text,4000)}
  } catch { fail(502) }
}

export const fallbackHandlers:Handlers = {
  'POST voice/browser':browser,
  'POST voice/transcribe':transcribe
}
