import {createHash} from 'node:crypto'
import type {Context, Row, Site} from '../../lib/bo'
import {exposureUnknown, extract, hasSymptom, yesNo, type Extractor} from './extract'

// Orchestrateur commun texte, micro et téléphone. Il n'applique aucune règle métier lui-même :
// priorité, contrat, prix et disponibilité viennent des autres domaines via ctx.invoke.
export type Speaker = 'customer'|'dispatcher'|'assistant'
export type Turn = {callId:string; turnId:string; speaker:Speaker; text:string; at:string}
export type Act = {type:string; label:string; text?:string; input?:boolean} & Row
type Cand = {technicianId:string; start:string; end?:string; eta?:string; reasons?:unknown}
type Pick = {id:string; label:string}
export type CallState = {
 callId:string; channel:'browser'|'phone'; nonce:number; hours:number
 city?:string; site?:Site; symptoms?:string; symptomsAi?:boolean; ambiguous?:boolean; unknownCity?:string
 exposure?:'yes'|'no'|'unknown'; exposureTries?:number
 query?:string; matches?:Pick[]; newCustomer?:boolean; address?:string
 customerId?:string; customerLabel?:string; equipment?:Pick[]; equipmentId?:string|null
 jobId?:string; priority?:string; jobVersion?:number; questions?:string[]; answers?:string[]; relayed?:boolean
 quote?:Row; candidates?:Cand[]; rejections?:Row[]
 slot?:Cand; offerId?:string; consent?:{slotAt?:string; quoteAt?:string}
 assignmentId?:string; eta?:string; orderId?:string; refused?:boolean
 turns:Turn[]; replies:{key:string; hash:string; response:Row}[]
}
export type Deps = {extractor?:()=>Extractor|undefined}
export type Reply = {reply:string; actions:Act[]}

const fail = (status:number):never => {throw Object.assign(new Error('HTTP_'+status),{status})}
const statusOf = (e:unknown) => Number((e as {status?:number})?.status) || 503
const hash = (...parts:string[]) => createHash('sha256').update(parts.join('\n')).digest('hex')
const str = (v:unknown) => typeof v==='string' && v ? v : undefined
const DEFAULT_HOURS = 1 // estimation modifiable par le conseiller (/duree), jamais un prix

const M = {
 fr:{
  askBoth:'Je note votre demande. Dans quelle ville se trouve l’établissement, et que se passe-t-il exactement sur l’équipement ?',
  askCity:'Dans quelle ville se trouve l’établissement ? Brévane intervient en Île-de-France et dans la métropole de Lyon.',
  ambiguous:'J’entends plusieurs villes. L’intervention a-t-elle lieu en Île-de-France ou à Lyon ?',
  unknown:(c:string)=>`« ${c} » n’est pas dans nos zones (Île-de-France, métropole de Lyon). Pouvez-vous préciser la commune ?`,
  askSymptoms:'Que se passe-t-il exactement : quel équipement, quel symptôme, y a-t-il de la marchandise en jeu ?',
  askName:(c:string)=>`Noté (${c}). Quel est le nom de l’établissement ?`,
  exposure:'Perte de froid notée. Des marchandises sont-elles exposées ou le service est-il bloqué ?',
  exposureAgain:'Je n’ai pas compris la réponse. Des marchandises sont-elles exposées ou le service est-il bloqué ? Répondez par oui ou par non.',
  exposureUnknown:'Exposition non confirmée : la mission est qualifiée sans cette information.',
  exposedYes:'marchandises exposées ou service bloqué (réponse du client)',
  exposedNo:'aucune marchandise exposée, service non bloqué (réponse du client)',
  questions:(j:string,p:string,q:string)=>`Mission ${j}, priorité ${p}. Avant les créneaux, à demander au client : ${q} Notez sa réponse, ou continuez.`,
  matches:(n:number,q:string)=>n?`${n} fiche(s) trouvée(s) pour « ${q} ». Le conseiller sélectionne la bonne fiche, ou crée un client de démonstration.`:`Aucune fiche pour « ${q} ». Le conseiller relance la recherche ou crée un client de démonstration.`,
  askAddress:(n:string)=>`Pour créer la fiche de démonstration « ${n} », quelle est l’adresse de l’établissement ?`,
  equipment:(l:string)=>`Fiche ${l}. Quelle machine est concernée ?`,
  slots:(j:string,p:string,n:number)=>`Mission ${j}, priorité ${p}. ${n} créneau(x) possible(s), rien n’est réservé. Le conseiller retient d’abord un créneau.`,
  escalate:(j:string,p:string)=>`Mission ${j}, priorité ${p} : aucun technicien disponible selon le planning. Escalade au responsable d’agence, aucune réservation faite.`,
  quote:(s:string,q:string)=>`Créneau retenu : ${s}. Devis ${q}. Le conseiller recueille l’accord explicite du client sur le devis.`,
  done:(a:string,e:string,o:string)=>`Intervention réservée (${a}, arrivée estimée ${e}) et commande de démonstration ${o} enregistrée.`,
  refused:'Refus enregistré. Aucun créneau réservé, aucune commande créée.',
  waiting:'En attente de la validation du conseiller.',
  stale:'Cette proposition n’est plus valable. Voici les options à jour.',
  conflict:'Le créneau vient d’être pris : nouvelles options et nouveau devis, un nouvel accord est nécessaire.',
  invalid:'Commande non reconnue ou hors étape.',
  hours:(h:number)=>`Durée estimée ${h} h : devis et options recalculés.`,
  locked:'La réservation est faite : cette modification n’est plus possible ici.',
  L:{pick:'Choisir',new:'Créer un client de démonstration',search:'Nouvelle recherche',none:'Machine non précisée',slot:'Retenir ce créneau',accept:'Accord client sur ce devis',refuse:'Refus du client',hours:'Modifier la durée',retry:'Réessayer',yes:'Oui : marchandises exposées ou service bloqué',no:'Non : rien d’exposé, service possible',next:'Continuer vers les créneaux'}
 },
 en:{
  askBoth:'Noted. Which city is the site in, and what exactly is happening with the equipment?',
  askCity:'Which city is the site in? Brévane covers Île-de-France and the Lyon metropolitan area.',
  ambiguous:'I hear several cities. Is the job in Île-de-France or in Lyon?',
  unknown:(c:string)=>`“${c}” is outside our areas (Île-de-France, Lyon area). Which town exactly?`,
  askSymptoms:'What exactly is happening: which unit, which symptom, is any stock at risk?',
  askName:(c:string)=>`Noted (${c}). What is the name of the business?`,
  exposure:'Cooling loss noted. Are any goods exposed, or is service blocked?',
  exposureAgain:'I did not catch the answer. Are any goods exposed, or is service blocked? Please answer yes or no.',
  exposureUnknown:'Exposure not confirmed: the job is qualified without this information.',
  exposedYes:'goods exposed or service stopped (customer answer)',
  exposedNo:'no goods exposed, service not stopped (customer answer)',
  questions:(j:string,p:string,q:string)=>`Job ${j}, priority ${p}. Before the slots, ask the customer: ${q} Note the answer, or continue.`,
  matches:(n:number,q:string)=>n?`${n} record(s) found for “${q}”. The dispatcher picks the right one, or creates a demo customer.`:`No record for “${q}”. The dispatcher searches again or creates a demo customer.`,
  askAddress:(n:string)=>`To create the demo record “${n}”, what is the site address?`,
  equipment:(l:string)=>`Record ${l}. Which unit is affected?`,
  slots:(j:string,p:string,n:number)=>`Job ${j}, priority ${p}. ${n} possible slot(s), nothing is booked. The dispatcher first picks a slot.`,
  escalate:(j:string,p:string)=>`Job ${j}, priority ${p}: no technician available in the schedule. Escalate to the branch manager, nothing booked.`,
  quote:(s:string,q:string)=>`Slot selected: ${s}. Quote ${q}. The dispatcher records the customer’s explicit agreement on the quote.`,
  done:(a:string,e:string,o:string)=>`Visit booked (${a}, estimated arrival ${e}) and demo order ${o} recorded.`,
  refused:'Refusal recorded. No slot booked, no order created.',
  waiting:'Waiting for the dispatcher’s confirmation.',
  stale:'This proposal is no longer valid. Here are the current options.',
  conflict:'The slot was just taken: new options and a new quote, a new agreement is required.',
  invalid:'Unknown command or wrong step.',
  hours:(h:number)=>`Estimated duration ${h} h: quote and options recomputed.`,
  locked:'The booking is done: this change is no longer possible here.',
  L:{pick:'Select',new:'Create demo customer',search:'New search',none:'Unit not specified',slot:'Select this slot',accept:'Customer agrees to this quote',refuse:'Customer refuses',hours:'Change duration',retry:'Retry',yes:'Yes: goods exposed or service blocked',no:'No: nothing exposed, service running',next:'Continue to slots'}
 }
}
type Msg = typeof M.fr

function eur(cents:unknown, locale:'fr'|'en') {
 return typeof cents==='number' ? new Intl.NumberFormat(locale==='fr'?'fr-FR':'en-GB',{style:'currency',currency:'EUR'}).format(cents/100) : '?'
}
function when(iso:string, locale:'fr'|'en') {
 const d = new Date(iso)
 return isNaN(+d) ? iso : new Intl.DateTimeFormat(locale==='fr'?'fr-FR':'en-GB',{timeZone:'Europe/Paris',weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}).format(d)
}
const pick = (r:Row, ids:string[], labels:string[]):Pick|undefined => {
 const id = ids.map(k=>str(r[k])).find(Boolean)
 if(!id) return undefined
 return {id,label:[labels.map(k=>str(r[k])).find(Boolean)??id,str(r.city)??str(r.ville)].filter(Boolean).join(' · ')}
}

export function newState(callId:string, channel:'browser'|'phone'):CallState {
 return {callId,channel,nonce:1,hours:DEFAULT_HOURS,turns:[],replies:[]}
}

// Entité 'conversation' (pas 'call' : ce type porte les 93 k appels historiques importés) : {callId, channel, jobId?, state}. Seul jobId est exposé au contrôle de liens du magasin.
// Lecture tolérante : le magasin C1 renvoie payload||{id,version}, d'autres {version,payload}.
export async function loadCall(ctx:Context, callId:string) {
 const row = await ctx.store.get('conversation',callId)
 const version = typeof row?.version==='number' ? row.version : 0
 const body = (row && typeof row.payload==='object' && row.payload ? row.payload : row) as Row|null
 const state = body?.state as CallState|undefined
 return {version, state: state?.callId===callId ? state : null}
}
export const callChange = (s:CallState, version:number) =>
 ({kind:'conversation',id:s.callId,expectedVersion:version,payload:{callId:s.callId,channel:s.channel,...(s.jobId?{jobId:s.jobId}:{}),state:s}})

export type Input =
 | {kind:'text'; text:string}
 | {kind:'cmd'; name:string; args:string[]; text:string}
export function parseInput(text:string):Input {
 const t = text.trim()
 if(!t.startsWith('/')) return {kind:'text',text:t}
 const [name,...args] = t.slice(1).split(/\s+/)
 return {kind:'cmd',name:name.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase(),args,text:t}
}

function resetProposal(s:CallState) {
 delete s.quote; delete s.candidates; delete s.rejections; delete s.slot; delete s.offerId; delete s.consent
 s.nonce += 1
}

// Procédure §2 : la question d'exposition est posée avant POST jobs. La réponse est ajoutée aux symptômes
// en clair ; la priorité reste calculée par jobs. Les questions de POST diagnosis passent avant dispatch/options.
const exposurePending = (s:CallState) => !s.jobId && s.exposure===undefined && !!s.symptoms && exposureUnknown(s.symptoms)
const questionsPending = (s:CallState) => !!s.jobId && !!s.questions?.length && !s.relayed
function answerExposure(s:CallState, answer:'yes'|'no', m:Msg) {
 s.exposure = answer
 s.symptoms = s.symptoms+' / '+(answer==='yes'?m.exposedYes:m.exposedNo)
}

// Applique l'entrée au dossier. Renvoie un avertissement éventuel à préfixer à la réponse.
export async function applyInput(s:CallState, input:Input, ctx:Context, deps:Deps):Promise<string|undefined> {
 const m:Msg = M[ctx.locale] ?? M.fr
 if(input.kind==='text') {
  if(!input.text) return
  const ready = s.site && s.symptoms && (s.symptomsAi || hasSymptom(s.symptoms))
  if(!ready) {
   const x = await extract(input.text, deps.extractor?.())
   if(x.sites.length===1 && x.city) { s.site = x.sites[0]; s.city = x.city; delete s.ambiguous; delete s.unknownCity }
   else if(x.sites.length>1) s.ambiguous = true
   else if(x.city && !s.site) s.unknownCity = x.city
   if(x.symptoms && !(s.symptoms??'').includes(x.symptoms)) { s.symptoms = [s.symptoms,x.symptoms].filter(Boolean).join(' / ').slice(0,1000); if(x.source==='openai') s.symptomsAi = true }
   return
  }
  if(exposurePending(s)) {
   const answer = yesNo(input.text)
   if(answer) { answerExposure(s,answer,m); return }
   s.exposureTries = (s.exposureTries??0)+1
   if(s.exposureTries<2) return // la question est reposée une fois
   s.exposure = 'unknown'; return m.exposureUnknown
  }
  if(!s.customerId && !s.jobId) {
   if(!s.query) s.query = input.text.slice(0,120)
   else if(s.newCustomer && !s.address) s.address = input.text.slice(0,200)
   return
  }
  if(questionsPending(s)) { s.answers = [...(s.answers??[]),input.text.slice(0,500)].slice(-5); s.relayed = true; return }
  return m.waiting // une parole libre ne confirme jamais rien
 }
 if(ctx.role!=='dispatcher') fail(403)
 const [a0,a1] = input.args
 const nonceOk = () => a1===('n'+s.nonce)
 switch(input.name) {
  case 'reprendre': return
  case 'exposition': case 'exposure': {
   const v = (a0??'').toLowerCase(), answer = v==='oui'||v==='yes' ? 'yes' : v==='non'||v==='no' ? 'no' : undefined
   if(!answer || !exposurePending(s)) return m.invalid
   answerExposure(s,answer,m); return
  }
  case 'continuer': case 'continue':
   if(!questionsPending(s)) return m.invalid
   s.relayed = true; return
  case 'recherche':
   if(s.jobId || !input.args.length) return m.invalid
   s.query = input.args.join(' ').slice(0,120); delete s.matches; s.newCustomer = false; return
  case 'client': {
   const c = s.matches?.find(x=>x.id===a0)
   if(!c || s.jobId) return m.invalid
   s.customerId = c.id; s.customerLabel = c.label; delete s.equipment; delete s.equipmentId; return
  }
  case 'nouveau-client': case 'nouveau':
   if(s.jobId || !s.query) return m.invalid
   s.newCustomer = true; return
  case 'machine': {
   if(s.jobId || !s.equipment) return m.invalid
   if(a0==='aucune' || a0==='none') { s.equipmentId = null; return }
   if(!s.equipment.some(e=>e.id===a0)) return m.invalid
   s.equipmentId = a0; return
  }
  case 'duree': case 'duration': {
   const h = Number((a0??'').replace(',','.'))
   if(s.assignmentId) return m.locked
   if(!(h>=0.25 && h<=12)) return m.invalid
   s.hours = Math.round(h*100)/100; if(s.jobId) resetProposal(s); return m.hours(s.hours)
  }
  case 'creneau': case 'slot': {
   if(!nonceOk()) return m.stale
   const c = s.candidates?.[Number(a0)-1]
   if(!c || s.assignmentId || s.refused) return m.invalid
   s.slot = c; s.consent = {slotAt:ctx.now}; return
  }
  case 'accepter': case 'accept': {
   if(!nonceOk()) return m.stale
   const offers = (s.quote?.offers as Row[]|undefined) ?? []
   if(!s.consent?.slotAt || s.refused || !offers.some(o=>o.offerId===a0)) return m.invalid
   s.offerId = a0; s.consent.quoteAt = ctx.now; return
  }
  case 'refuser': case 'refuse':
   if(s.assignmentId) return m.locked
   s.refused = true; return
 }
 return m.invalid
}

// Avance le dossier jusqu'à la prochaine décision humaine. Chaque appel métier passe par ctx.invoke.
export async function advance(s:CallState, ctx:Context, depth=0):Promise<Reply> {
 const m:Msg = M[ctx.locale] ?? M.fr, L = m.L, loc = ctx.locale==='en'?'en':'fr'
 const inv = (route:string, input:Row) => ctx.invoke(route,input)
 const retry:Act = {type:'retry',label:L.retry,text:'/reprendre'}
 const refuse:Act = {type:'refuse',label:L.refuse,text:'/refuser'}
 const hours:Act = {type:'set_hours',label:L.hours,text:'/duree ',input:true,hours:s.hours}
 if(s.refused) return {reply:m.refused,actions:[]}
 if(s.orderId) return {reply:m.done(s.assignmentId??'',s.eta??'?',s.orderId),actions:[]}
 const symptomsOk = s.symptoms && (s.symptomsAi || hasSymptom(s.symptoms))
 if(!s.site) {
  const reply = s.ambiguous ? m.ambiguous : s.unknownCity ? m.unknown(s.unknownCity) : symptomsOk ? m.askCity : m.askBoth
  return {reply,actions:[]}
 }
 if(!symptomsOk) return {reply:m.askSymptoms,actions:[]}
 if(exposurePending(s)) return {reply:s.exposureTries?m.exposureAgain:m.exposure,actions:[
  {type:'answer_exposure',label:L.yes,text:'/exposition oui',answer:'yes'},
  {type:'answer_exposure',label:L.no,text:'/exposition non',answer:'no'}
 ]}
 if(!s.customerId) {
  if(!s.query) return {reply:m.askName(s.city??s.site),actions:[]}
  if(s.newCustomer) {
   if(!s.address) return {reply:m.askAddress(s.query),actions:[]}
   const r = await inv('POST customers',{name:s.query,city:s.city??'',address:s.address,site:s.site})
   s.customerId = String(r.customerId); s.customerLabel = s.query+' · démo'
  } else {
   if(!s.matches) {
    const r = await inv('GET customers',{q:s.query})
    s.matches = ((r.items as Row[])??[]).map(i=>pick(i,['customerId','id'],['name','label','raison_sociale'])).filter((x):x is Pick=>!!x).slice(0,5)
   }
   return {reply:m.matches(s.matches.length,s.query),actions:[
    ...s.matches.map(c=>({type:'choose_customer',label:L.pick+' '+c.label,text:'/client '+c.id,customerId:c.id})),
    {type:'new_customer',label:L.new,text:'/nouveau-client'},
    {type:'search',label:L.search,text:'/recherche ',input:true}
   ]}
  }
 }
 if(!s.equipment) {
  const r = await inv('GET customer',{customerId:s.customerId})
  s.equipment = ((r.equipment as Row[])??[]).flatMap(e=>{
   const id = str(e.equipmentId) ?? str(e.id)
   return id ? [{id,label:[e.label??e.type,e.marque,e.modele,e.localisation].filter(v=>typeof v==='string'&&v).join(' · ')||id}] : []
  }).slice(0,10)
 }
 if(s.equipment.length && s.equipmentId===undefined) return {reply:m.equipment(s.customerLabel??s.customerId),actions:[
  ...s.equipment.map(e=>({type:'choose_equipment',label:e.label,text:'/machine '+e.id,equipmentId:e.id})),
  {type:'choose_equipment',label:L.none,text:'/machine aucune'}
 ]}
 if(!s.jobId) {
  const r = await inv('POST jobs',{customerId:s.customerId,site:s.site,symptoms:s.symptoms,...(s.equipmentId?{equipmentId:s.equipmentId}:{})})
  s.jobId = String(r.jobId); s.priority = str(r.priority); if(typeof r.version==='number') s.jobVersion = r.version
 }
 if(!s.questions) {
  const r = await inv('POST diagnosis',{jobId:s.jobId})
  s.questions = (Array.isArray(r.questions) ? r.questions : []).filter((q):q is string=>typeof q==='string' && !!q.trim()).map(q=>q.trim().slice(0,200)).slice(0,5)
 }
 if(questionsPending(s)) return {reply:m.questions(s.jobId,s.priority??'?',s.questions.join(' ')),actions:[{type:'continue',label:L.next,text:'/continuer'},refuse]}
 if(!s.quote) {
  const r = await inv('POST quotes',{jobId:s.jobId,hours:s.hours,parts:[]})
  s.quote = r; if(typeof r.version==='number') s.jobVersion = r.version
 }
 if(!s.candidates) {
  const r = await inv('POST dispatch/options',{jobId:s.jobId})
  s.candidates = ((r.candidates as Cand[])??[]).filter(c=>c && str(c.technicianId) && str(c.start)); s.rejections = (r.rejections as Row[])??[]
 }
 const job = s.jobId, prio = s.priority??'?'
 if(!s.candidates.length) return {reply:m.escalate(job,prio),actions:[{type:'escalate',label:L.retry,text:'/reprendre'},hours,refuse]}
 const q = s.quote as Row
 if(!s.consent?.slotAt) return {reply:m.slots(job,prio,s.candidates.length),actions:[
  ...s.candidates.map((c,i)=>({type:'confirm_slot',label:L.slot+' · '+c.technicianId+' · '+when(c.start,loc),text:`/creneau ${i+1} n${s.nonce}`,candidate:c})),
  hours,refuse
 ]}
 const slotLabel = (s.slot?.technicianId??'')+' · '+when(s.slot?.start??'',loc)
 if(!s.consent.quoteAt) {
  const offers = (q.offers as Row[])??[]
  const amounts = `${loc==='fr'?'brut':'gross'} ${eur(q.grossCents,loc)}, ${loc==='fr'?'couverture':'coverage'} ${eur(q.coveredCents,loc)}, net ${eur(q.totalCents,loc)} HT`
  return {reply:m.quote(slotLabel,`${q.quoteId} (${amounts})`),actions:[
   ...offers.map(o=>({type:'accept_quote',label:L.accept+' · '+(str(o.kind)??'')+' · '+eur(o.totalCents,loc),text:`/accepter ${o.offerId} n${s.nonce}`,offer:o,quoteId:q.quoteId,revision:q.revision,evidence:q.evidence})),
   hours,refuse
  ]}
 }
 if(!s.assignmentId) {
  try {
   const r = await inv('POST dispatch/confirm',{jobId:s.jobId,technicianId:s.slot!.technicianId,start:s.slot!.start,version:s.jobVersion??0,quoteId:String(q.quoteId),confirm:true})
   s.assignmentId = String(r.assignmentId); s.eta = str(r.eta)
  } catch(e) {
   if(statusOf(e)!==409 || depth>1) throw e
   resetProposal(s)
   const next = await advance(s,ctx,depth+1)
   return {reply:m.conflict+' '+next.reply,actions:next.actions}
  }
 }
 const r = await inv('POST orders',{quoteId:String(q.quoteId),offerId:s.offerId,confirm:true})
 s.orderId = String(r.orderId)
 return {reply:m.done(s.assignmentId,s.eta??'?',s.orderId),actions:[]}
}

export function step(s:CallState) {
 return s.refused?'refused':s.orderId?'done':s.assignmentId?'ordering':s.consent?.slotAt?'quote_agreement':s.candidates?(s.candidates.length?'slot_agreement':'escalated'):questionsPending(s)?'questions':s.jobId?'job':s.customerId?'equipment':s.site&&s.symptoms?(exposurePending(s)?'exposure':'identify'):'collect'
}

// Un tour : rejeu par clé, application, avancement, persistance du dossier puis réponse.
export async function runTurn(ctx:Context, o:{callId:string; channel:'browser'|'phone'; speaker:Speaker; text:string; input?:Input}, deps:Deps):Promise<Row> {
 const {version,state} = await loadCall(ctx,o.callId)
 if(state && state.channel!==o.channel) fail(409)
 const s = state ?? newState(o.callId,o.channel)
 const bodyHash = hash(o.callId,o.text)
 const seen = s.replies.find(r=>r.key===ctx.key)
 if(seen) { if(seen.hash!==bodyHash) fail(409); return seen.response }
 const turnId = 't-'+hash(o.callId,ctx.key).slice(0,16)
 const fresh = !s.turns.some(t=>t.turnId===turnId)
 const events:Row[] = []
 const ev = (kind:string, payload:Row) => events.push({kind,entityId:o.callId,version:version+1,payload:{callId:o.callId,at:ctx.now,...payload}})
 if(!state) ev('call.started',{channel:o.channel})
 let notice:string|undefined, out:Reply
 try {
  if(fresh) {
   s.turns.push({callId:o.callId,turnId,speaker:o.speaker,text:o.text,at:ctx.now}); ev('call.turn',{turnId,speaker:o.speaker})
   notice = await applyInput(s,o.input ?? parseInput(o.text),ctx,deps)
  }
  out = await advance(s,ctx)
 } catch(e) {
  // Les étapes validées restent acquises ; l'erreur honnête du socle remonte telle quelle.
  // La progression est enregistrée sous une clé distincte pour que la clé du client reste rejouable.
  s.turns = s.turns.slice(-100)
  const progress = ctx.store.forInvocation?.('POST voice/progress','progress-'+hash(ctx.key,String(version)).slice(0,32),{callId:o.callId,version}) ?? ctx.store
  await progress.commit({changes:[callChange(s,version)],events,response:{progress:true}})
  throw e
 }
 const reply = [notice,out.reply].filter(Boolean).join(' ')
 const aid = turnId+'-a'
 s.turns.push({callId:o.callId,turnId:aid,speaker:'assistant',text:reply,at:ctx.now}); ev('call.turn',{turnId:aid,speaker:'assistant'})
 const response:Row = {reply,actions:out.actions,callId:o.callId,turnId,step:step(s),...(s.jobId?{jobId:s.jobId}:{}),...(s.priority?{priority:s.priority}:{})}
 s.turns = s.turns.slice(-100)
 s.replies = [...s.replies,{key:ctx.key,hash:bodyHash,response}].slice(-20)
 await ctx.store.commit({changes:[callChange(s,version)],events,response})
 return response
}
