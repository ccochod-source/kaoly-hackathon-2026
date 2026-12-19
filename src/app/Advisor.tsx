'use client'

import {useEffect, useRef, useState} from 'react'
import {api} from '../lib/bo/client'
import {captureSpeech, newCallId, sendTurn} from '../modules/browser/mic'
import s from './Advisor.module.css'
import VoiceAgent from './VoiceAgent'

type Lang = 'fr'|'en'
type Candidate = {technicianId?:string; start?:string; end?:string; eta?:string; reasons?:unknown}
type Offer = {offerId?:string; kind?:string; totalCents?:number}
type Source = {file?:string; path?:string; id?:string}
type Action = {type:string; label:string; text:string; input?:boolean; hours?:number; quoteId?:string
 candidate?:Candidate; offer?:Offer; evidence?:unknown; revision?:string}
type Turn = {reply:string; step:string; actions:Action[]; priority?:string; jobId?:string; sent:string}
// locale : langue de la session côté API (celle des réponses de l'assistant), fixée à l'ouverture.
type Call = {id:string; history:Turn[]; locale?:Lang; pending?:{key:string; text:string; label:string}}
type Busy = ''|'open'|'send'|'mic'|'transcribe'
const storage = 'brevan.advisor.v1', langKey = 'brevan.advisor.lang'

const T = {
 fr:{
  brand:'Brévan / Conseil', title:'Assistance intervention', lang:'Langue',
  status:{closed:'Appel terminé', open:'Session ouverte', demo:'Démonstration'},
  busy:{open:'Ouverture…', send:'Envoi…', mic:'Micro · 15 s maximum', transcribe:'Transcription…'},
  guided:'Parcours guidé · Paris ou Lyon', startTitle:'Un restaurant en panne',
  startText:'Accompagnez un nouveau client du premier appel au devis. Choisissez une des deux villes, utilisez les exemples ou dictez vos réponses avec des données fictives.',
  code:'Code de la direction', codeHint:'Code de la direction (facultatif)', join:'Rejoindre la session', start:'Démarrer la session conseiller',
  sessionLang:(l:Lang)=>`Dans cette session, l’assistant répond en ${l==='en'?'anglais':'français'}.`,
  conversation:'Conversation', ask:'Où intervenons-nous et pour quelle panne ?', voiceSaid:'Voix',
  retrySame:'Réessayer le même envoi', insert:'Insérer l’exemple', answer:'Réponse client', review:'Relire avant envoi',
  hoursHint:'0,25 à 12 h · ex. 1,1 pour 1 h 06', textHint:'Écrire ou dicter…',
  dictate:'Dicter', stopDictate:'Terminer la dictée', cancel:'Annuler', apply:'Appliquer', send:'Envoyer',
  closing:'Clôture', next:'Étape suivante', fallback:'Suivez les indications du conseiller',
  mission:'Mission', priority:'Priorité', quote:'Devis HT', gross:'Brut', covered:'Couverture', net:'Net HT',
  sources:'Sources', revision:'Révision des données', slotNote:'Le choix du créneau ne réserve pas encore l’intervention.',
  simulation:'Simulation uniquement · Aucun encaissement.',
  newCall:'Nouvel appel', newCallAsk:'Ouvrir un nouvel appel ? Les opérations déjà effectuées restent enregistrées.',
  leave:'Changer de session', leaveAsk:'Quitter cette vue et oublier la conversation locale ?',
  refuseAsk:'Confirmer le refus et clore le dossier ?', agreeAsk:'Le client a-t-il explicitement donné son accord ?',
  noCommand:'Saisissez une réponse sans commande.', hoursRange:'Durée attendue entre 0,25 et 12 h. Exemple pour 1 h 06, saisissez 1,1.',
  tooLong:'Réponse trop longue. Raccourcissez votre saisie.', resumeKo:'Reprise de l’appel indisponible.',
  storageKo:'Stockage indisponible. Gardez cet onglet ouvert.', network:'Connexion interrompue. Vérifiez le réseau.',
  unavailable:'Service indisponible, réessayez.', ref:'réf.',
  http:{401:'Session expirée ou réinitialisée. Changez de session.', 403:'Action refusée pour ce rôle.', 404:'Service introuvable, réessayez plus tard.',
   409:'Requête refusée : déjà traitée ou plus valable.', 413:'Envoi trop volumineux.', 422:'Requête invalide.', 429:'Trop de tentatives. Patientez une minute.'} as Record<number,string>,
  mic:{unsupported:'Micro indisponible', denied:'Accès au micro refusé', too_long:'Extrait trop long', failed:'Échec de la transcription', keyboard:'Utilisez le clavier.'},
  act:{pick:'Choisir cette fiche', newCustomer:'Créer un client de démonstration', search:'Nouvelle recherche', noUnit:'Machine non précisée',
   slot:'Retenir ce créneau', tech:'Technicien', accept:'Accord client sur ce devis', refuse:'Refus du client', hours:'Modifier la durée', retry:'Réessayer', next:'Continuer vers les créneaux',
   yes:'Oui, marchandises exposées', no:'Non'},
  kind:{repair:'Réparation', replace:'Remplacement', subscription:'Abonnement'} as Record<string,string>,
  steps:{collect:'Précisez la ville et la panne', identify:'Identifiez le restaurant', equipment:'Précisez la machine',
   slot_agreement:'Obtenez l’accord sur un créneau', quote_agreement:'Recueillez un second accord sur le devis',
   exposure:'Demandez si des marchandises sont exposées ou si le service est bloqué',
   questions:'Posez les questions du diagnostic avant les créneaux',
   escalated:'Vérifiez les disponibilités', done:'Commande de démonstration enregistrée', refused:'Refus enregistré'} as Record<string,string>,
  examples:{
   paris:{city:'Paris', call:'À Paris, la chambre froide de mon restaurant est en panne et la marchandise est exposée.', name:'Restaurant L’Orbite Démo', address:'12 rue Oberkampf, 75011 Paris'},
   lyon:{city:'Lyon', call:'À Vénissieux, la chambre froide de mon restaurant ne fait plus de froid et la marchandise est exposée.', name:'Bouchon Les Canuts Démo', address:'3 rue Fictive, 69200 Vénissieux'}
  }
 },
 en:{
  brand:'Brévan / Dispatch', title:'Service call assistant', lang:'Language',
  status:{closed:'Call closed', open:'Session open', demo:'Demo'},
  busy:{open:'Opening…', send:'Sending…', mic:'Microphone · 15 s max', transcribe:'Transcribing…'},
  guided:'Guided scenario · Paris or Lyon', startTitle:'A restaurant breakdown',
  startText:'Take a new customer from the first call to the quote. Pick one of the two cities, use the examples or dictate your answers with fictitious data.',
  code:'Manager code', codeHint:'Manager code (optional)', join:'Join the session', start:'Start the dispatcher session',
  sessionLang:(l:Lang)=>`In this session, the assistant replies in ${l==='en'?'English':'French'}.`,
  conversation:'Conversation', ask:'Where is the job and what is the fault?', voiceSaid:'Voice',
  retrySame:'Retry the same request', insert:'Insert example', answer:'Customer answer', review:'Review before sending',
  hoursHint:'0.25 to 12 h · e.g. 1.1 for 1 h 06', textHint:'Type or dictate…',
  dictate:'Dictate', stopDictate:'Stop dictation', cancel:'Cancel', apply:'Apply', send:'Send',
  closing:'Closing', next:'Next step', fallback:'Follow the assistant’s guidance',
  mission:'Job', priority:'Priority', quote:'Quote excl. VAT', gross:'Gross', covered:'Coverage', net:'Net excl. VAT',
  sources:'Sources', revision:'Data revision', slotNote:'Selecting a slot does not book the visit yet.',
  simulation:'Simulation only · No payment taken.',
  newCall:'New call', newCallAsk:'Open a new call? Operations already done stay recorded.',
  leave:'Change session', leaveAsk:'Leave this view and forget the local conversation?',
  refuseAsk:'Confirm the refusal and close the case?', agreeAsk:'Has the customer explicitly agreed?',
  noCommand:'Type an answer without a command.', hoursRange:'Duration must be between 0.25 and 12 h. For 1 h 06, enter 1.1.',
  tooLong:'Answer too long. Please shorten it.', resumeKo:'Could not resume the call.',
  storageKo:'Storage unavailable. Keep this tab open.', network:'Connection lost. Check the network.',
  unavailable:'Service unavailable, please retry.', ref:'ref.',
  http:{401:'Session expired or reset. Change session.', 403:'Action not allowed for this role.', 404:'Service not found, retry later.',
   409:'Request refused: already processed or no longer valid.', 413:'Upload too large.', 422:'Invalid request.', 429:'Too many attempts. Wait a minute.'} as Record<number,string>,
  mic:{unsupported:'Microphone unavailable', denied:'Microphone access denied', too_long:'Recording too long', failed:'Transcription failed', keyboard:'Use the keyboard.'},
  act:{pick:'Select this record', newCustomer:'Create a demo customer', search:'New search', noUnit:'Unit not specified',
   slot:'Select this slot', tech:'Technician', accept:'Customer agrees to this quote', refuse:'Customer refuses', hours:'Change duration', retry:'Retry', next:'Continue to slots',
   yes:'Yes, goods exposed', no:'No'},
  kind:{repair:'Repair', replace:'Replacement', subscription:'Subscription'} as Record<string,string>,
  steps:{collect:'Get the city and the fault', identify:'Identify the restaurant', equipment:'Specify the unit',
   slot_agreement:'Get agreement on a slot', quote_agreement:'Get a second agreement on the quote',
   exposure:'Ask whether goods are exposed or service is blocked',
   questions:'Ask the diagnosis questions before the slots',
   escalated:'Check availability', done:'Demo order recorded', refused:'Refusal recorded'} as Record<string,string>,
  examples:{
   paris:{city:'Paris', call:'In Paris, the walk-in fridge of my restaurant has stopped cooling and the food is at risk.', name:'L’Orbite Demo Restaurant', address:'12 rue Oberkampf, 75011 Paris'},
   lyon:{city:'Lyon', call:'In Vénissieux, the walk-in fridge of my restaurant has stopped cooling and the food is at risk.', name:'Les Canuts Demo Bistro', address:'3 rue Fictive, 69200 Vénissieux'}
  }
 }
}

// Mise en forme seulement : aucune valeur n'est créée, les identifiants complets restent en infobulle.
// Les textes du serveur sont formatés dans la langue de la session, les libellés locaux dans celle de l'interface.
const TZ = 'Europe/Paris'
const UUID = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi
const ISO = /\b\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?/g
const DAY = /\b\d{4}-\d{2}-\d{2}\b/g
const tag = (l:Lang) => l==='fr'?'fr-FR':'en-GB'
const ref = (id?:string) => id && /^[0-9a-f]{8}-/i.test(id) ? '#'+id.slice(0,4).toUpperCase() : id??''
const day = (d:Date,l:Lang) => new Intl.DateTimeFormat(tag(l),{timeZone:TZ,weekday:'short',day:'numeric',month:'short'}).format(d)
function clock(d:Date,l:Lang){
 const p = new Intl.DateTimeFormat(tag(l),{timeZone:TZ,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(d)
 const h = p.find(x=>x.type==='hour')?.value, m = p.find(x=>x.type==='minute')?.value
 return l==='fr' ? `${h} h ${m}` : `${h}:${m}`
}
function when(start:string,l:Lang,end?:string){
 const a = new Date(start), b = new Date(end??'')
 return isNaN(+a) ? start : day(a,l)+' · '+clock(a,l)+(isNaN(+b)?'':'–'+clock(b,l))
}
const human = (text:string,l:Lang) => text.replace(UUID,x=>ref(x)).replace(ISO,x=>when(x,l))
 .replace(DAY,x=>{const d = new Date(x+'T12:00:00Z'); return isNaN(+d)?x:day(d,l)})
const eur = (cents:unknown,l:Lang) => typeof cents==='number' ? new Intl.NumberFormat(tag(l),{style:'currency',currency:'EUR'}).format(cents/100) : ''
const num = (n:number,l:Lang) => new Intl.NumberFormat(tag(l),{maximumFractionDigits:2}).format(n)
const sources = (v:unknown) => (Array.isArray(v)?v as Source[]:[]).flatMap(e=>{
 const file = e && (e.file??e.path)
 return typeof file==='string' ? [{file,id:typeof e.id==='string'?e.id:''}] : []
})

export default function Advisor(){
 const [lang,setLang] = useState<Lang>('fr')
 const [call,setCall] = useState<Call>()
 const [draft,write] = useState('')
 const [code,setCode] = useState('')
 const [busy,setBusy] = useState<Busy>('')
 const [error,report] = useState('')
 const [input,select] = useState<Action>()
 const stop = useRef<(()=>void)|null>(null)
 const log = useRef<HTMLDivElement>(null)
 const field = useRef<HTMLTextAreaElement>(null)
 const t = T[lang]
 const history = call?.history ?? []
 const last = history.at(-1)
 const step = last?.step ?? 'collect'
 const closed = step==='done'||step==='refused'
 // Étape « exposure » (orchestrateur 52a7d7d) : réponses rapides envoyées comme parole du client, saisie libre toujours possible.
 const quick:Action[] = step==='exposure' ? [t.act.yes,t.act.no].map(text=>({type:'answer_text',label:text,text})) : []
 const actions = [...quick,...(last?.actions ?? []).filter(a=>!(quick.length&&a.type==='answer_exposure'))]
 const quote = closed ? history.at(-2) : last
 const offer = quote?.actions.find(a=>a.type==='accept_quote')
 const quoteId = offer?.quoteId
 const cited = sources(offer?.evidence)
 // Le détail brut / couverture / net n'est exposé que dans le texte de la réponse (FR ou EN selon la session).
 const amounts = quoteId && quote?.reply.match(/(?:brut|gross) (.+?), (?:couverture|coverage) (.+?), net (.+?) HT\)/)
 const city = /lyon|v[ée]nissieux|villeurbanne|\bbron\b|\b69\d{3}\b/i.test(history.map(h=>h.sent).join(' ')) ? 'lyon' : 'paris'
 const examples = step==='collect' ? [t.examples.paris,t.examples.lyon].map(e=>({city:e.city,text:e.call}))
 : step==='identify' && !actions.length ? [{city:t.examples[city].city,
   text:/adresse de l’établissement|site address/.test(last?.reply??'') ? t.examples[city].address : t.examples[city].name}] : []
 const blocked = !!busy || !!call?.pending

 useEffect(()=>{
  try {
   const saved = sessionStorage.getItem(storage)
   if(saved) setCall(JSON.parse(saved))
  } catch { report(T.fr.resumeKo) }
  try { const l = localStorage.getItem(langKey); if(l==='fr'||l==='en') setLang(l) } catch {}
  return ()=>stop.current?.()
 },[])
 useEffect(()=>{if(log.current) log.current.scrollTop=log.current.scrollHeight},[last])
 function choose(l:Lang){
  setLang(l)
  try {localStorage.setItem(langKey,l)} catch {}
 }
 function save(next:Call){
  setCall(next)
  try {sessionStorage.setItem(storage,JSON.stringify(next))}
  catch {report(t.storageKo)}
 }
 function fail(e:unknown){
  // Une page d'erreur HTML (passerelle, nginx) fait échouer response.json() : le service, pas le réseau, est en cause.
  if(e instanceof SyntaxError) return report(t.unavailable)
  const x = e as {status?:number;message?:string;requestId?:string}
  if(!x?.status) return report(t.network)
  const message = x.status>=500 ? t.unavailable : t.http[x.status] ?? x.message ?? t.unavailable
  report([x.status,message,x.requestId&&t.ref+' '+x.requestId].filter(Boolean).join(' · '))
 }
 function reset(locale:Lang){
  save({id:newCallId(),history:[],locale})
  write(''); select(undefined); report('')
 }
 async function start(){
  setBusy('open'); report('')
  try {
   const joinCode = code.trim()
   if(joinCode) await api('POST sessions/join',{role:'dispatcher',joinCode,locale:lang})
   else await api('POST sessions',{role:'dispatcher',locale:lang})
   setCode(''); reset(lang)
  } catch(e){fail(e)} finally {setBusy('')}
 }
 function labelOf(a:Action){
  const A = t.act
  switch(a.type){
   case 'choose_customer': return A.pick+' · '+a.label.replace(/^(Choisir|Select)\s+/,'')
   case 'new_customer': return A.newCustomer
   case 'search': return A.search
   case 'choose_equipment': return a.text.trim()==='/machine aucune' ? A.noUnit : a.label
   case 'confirm_slot': {
    const c = a.candidate
    return c?.start ? [A.slot,c.technicianId&&A.tech+' '+c.technicianId,when(c.start,lang,c.end)].filter(Boolean).join(' · ') : a.label
   }
   case 'accept_quote': {
    const o = a.offer
    return o ? [A.accept,o.kind&&(t.kind[o.kind]??o.kind),eur(o.totalCents,lang)].filter(Boolean).join(' · ') : a.label
   }
   case 'set_hours': return A.hours
   case 'refuse': return A.refuse
   case 'retry': case 'escalate': return A.retry
   case 'continue': return A.next
  }
  return a.label
 }
 async function send(action?:Action){
  if(!call||busy||closed) return
  const value=draft.trim()
  if(!call.pending){
   if(action?.input || !action){
    if(!value||value.startsWith('/')) return report(t.noCommand)
    if(action?.type==='set_hours' && (!/^\d+(?:[.,]\d{1,2})?$/.test(value)||Number(value.replace(',','.'))<.25||Number(value.replace(',','.'))>12))
     return report(t.hoursRange)
   }
   if(['confirm_slot','accept_quote','refuse'].includes(action?.type??'') &&
    !window.confirm(labelOf(action!)+'\n'+(action!.type==='refuse'?t.refuseAsk:t.agreeAsk))) return
  }
  const pending=call.pending??{
   key:crypto.randomUUID(), text:action ? action.text+(action.input?value:'') : value,
   label:action ? labelOf(action)+(action.input?' · '+value:'') : value
  }
  if(pending.text.length>2000) return report(t.tooLong)
  await deliver(call,pending,true).catch(()=>{})
 }
 // Envoi commun au clavier et à l'agent vocal : même callId, même historique, même gestion d'erreur.
 async function deliver(c:Call,pending:NonNullable<Call['pending']>,typed:boolean):Promise<Turn>{
  report(''); setBusy('send'); save({...c,pending})
  try {
   const result=await sendTurn(c.id,pending.text,pending.key) as Turn
   save({id:c.id,locale:c.locale,history:[...c.history,{...result,sent:pending.label}]})
   if(typed) write('')
   select(undefined)
   return result
  } catch(e){
   const status=(e as {status?:number}).status
   if(status && status<500 && status!==408) save({...c,pending:undefined})
   fail(e)
   throw e
  } finally {setBusy('')}
 }
 // Tour de l'agent vocal : uniquement du texte libre de l'appelant, jamais une action de confirmation.
 async function say(text:string,key:string){
  if(!call||closed) throw Object.assign(new Error('closed'),{code:'closed'})
  if(busy||call.pending) throw Object.assign(new Error('busy'),{code:'busy'})
  if(!text||text.startsWith('/')||text.length>2000) throw Object.assign(new Error('invalid'),{code:'invalid'})
  const result=await deliver(call,{key,text,label:t.voiceSaid+' · '+text},false)
  return {reply:human(result.reply,call.locale??'fr')}
 }
 async function record(){
  if(stop.current){stop.current();stop.current=null;setBusy('transcribe');return}
  report(''); setBusy('mic')
  try {
   const result=await captureSpeech(new Promise<void>(resolve=>{stop.current=()=>resolve()}))
   if(result.ok) write(old=>[old,result.text].filter(Boolean).join(' '))
   else report(t.mic[result.reason]+' '+(result.status??'')+' · '+t.mic.keyboard)
  } catch {report(t.mic.unsupported+' · '+t.mic.keyboard)}
  finally {stop.current=null;setBusy('');field.current?.focus()}
 }
 const session = call?.locale ?? 'fr'
 return <section className={s.root} lang={lang}>
  <header><div><small>{t.brand}</small><h1>{t.title}</h1></div>
   <div className={s.tools}>
    <div className={s.lang} role="group" aria-label={t.lang}>
     {(['fr','en'] as const).map(l=><button key={l} type="button" lang={l} aria-pressed={lang===l} onClick={()=>choose(l)}>{l.toUpperCase()}</button>)}
    </div>
    <span className={s.status} role="status">{busy?t.busy[busy]:closed?t.status.closed:call?t.status.open:t.status.demo}</span>
   </div>
  </header>
  {error&&<p role="alert">{error}</p>}
  {!call?<form className={s.start} onSubmit={e=>{e.preventDefault();void start()}}>
   <small>{t.guided}</small>
   <h2>{t.startTitle}</h2>
   <p>{t.startText}</p>
   <ul className={s.cities}>
    {[t.examples.paris,t.examples.lyon].map(e=><li key={e.city}><strong>{e.city}</strong>« {e.call} »</li>)}
   </ul>
   <input aria-label={t.code} placeholder={t.codeHint} value={code} onChange={e=>setCode(e.target.value)}/>
   <button className={s.primary} disabled={!!busy}>{code.trim()?t.join:t.start}</button>
  </form>:<div className={s.grid}>
   <article>
    <small>{t.conversation}</small>
    <VoiceAgent lang={lang} speech={session} deliver={say} disabled={closed}/>
    {session!==lang&&<p className={s.note}>{t.sessionLang(session)}</p>}
    <div className={s.log} ref={log} role="log">
     {!last&&<h2>{t.ask}</h2>}
     {history.map((h,i)=><div key={i}><p>{h.sent}</p><div>{human(h.reply,session)}</div></div>)}
    </div>
    {call.pending?<button disabled={!!busy} onClick={()=>send()}>{t.retrySame} · {call.pending.label}</button>:!closed&&<form onSubmit={e=>{e.preventDefault();void send(input)}}>
     {examples.map(x=><button key={x.text} type="button" className={s.example} disabled={blocked} onClick={()=>{write(x.text);field.current?.focus()}}>{t.insert} · {x.city} · {x.text}</button>)}
     <label>{input?labelOf(input):t.answer} · {t.review}
      <textarea ref={field} disabled={busy==='send'} value={draft} onChange={e=>write(e.target.value)} maxLength={2000-(input?.text.length??0)} placeholder={input?.type==='set_hours'?t.hoursHint:t.textHint}/>
     </label>
     <footer><button type="button" disabled={!!busy&&!stop.current} onClick={record}>{stop.current?t.stopDictate:t.dictate}</button>
      {input&&<button type="button" disabled={blocked} onClick={()=>{select(undefined);write('')}}>{t.cancel}</button>}
      <button className={s.primary} disabled={blocked||!draft.trim()}>{input?t.apply:t.send}</button></footer>
    </form>}
   </article>
   <aside>
    <small>{closed?t.closing:t.next}</small>
    <h2>{t.steps[step]??t.fallback}</h2>
    {last?.jobId&&<p><span title={last.jobId}>{t.mission} {ref(last.jobId)}</span>{last.priority&&' · '+t.priority+' '+last.priority}</p>}
    {quoteId&&<div className={s.bill}>
     <small title={quoteId}>{t.quote} · {ref(quoteId)}</small>
     {amounts?[t.gross,t.covered,t.net].map((name,i)=><div key={name} className={i===2?s.net:s.line}>{name}<strong>{amounts[i+1]}</strong></div>):<p>{human(quote?.reply??'',session)}</p>}
     {cited.length>0&&<details className={s.sources}>
      <summary>{t.sources} ({cited.length})</summary>
      <ul>{cited.map(e=><li key={e.file+'#'+e.id} title={e.file}>{e.file.split('/').pop()}{e.id&&'#'+e.id}</li>)}</ul>
      {offer?.revision&&<p>{t.revision} · {offer.revision}</p>}
     </details>}
    </div>}
    {step==='slot_agreement'&&<p>{t.slotNote}</p>}
    {actions.map(a=>{
     const button=<button key={a.text} disabled={blocked} className={['accept_quote','new_customer','continue'].includes(a.type)?s.primary:undefined} onClick={()=>{
      if(!a.input) return void send(a)
      select(a);write(a.hours==null?'':lang==='fr'?String(a.hours).replace('.',','):String(a.hours));field.current?.focus()
     }}>{labelOf(a)}{a.hours!=null?' · '+num(a.hours,lang)+' h':''}</button>
     const reasons=a.type==='confirm_slot'?a.candidate?.reasons:undefined
     const why=Array.isArray(reasons)?reasons.filter((r):r is string=>typeof r==='string'):[]
     return why.length?<div key={a.text} className={s.slot}>{button}<p>{why.map(r=>human(r,session)).join(' · ')}</p></div>:button
    })}
    <p>{t.simulation}</p>
    <button disabled={!!busy} onClick={()=>{if(closed||window.confirm(t.newCallAsk)) reset(session)}}>{t.newCall}</button>
    <button disabled={!!busy} onClick={()=>{if(window.confirm(t.leaveAsk)){try{sessionStorage.removeItem(storage)}catch{} setCall(undefined);write('');select(undefined);report('')}}}>{t.leave}</button>
   </aside>
  </div>}
 </section>
}
