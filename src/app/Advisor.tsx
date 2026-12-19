'use client'

import {useEffect, useRef, useState} from 'react'
import {api} from '../lib/bo/client'
import {captureSpeech, newCallId, sendTurn} from '../modules/browser/mic'
import s from './Advisor.module.css'

type Action = {type:string; label:string; text:string; input?:boolean; hours?:number; quoteId?:string}
type Turn = {reply:string; step:string; actions:Action[]; priority?:string; jobId?:string; sent:string}
type Call = {id:string; history:Turn[]; pending?:{key:string; text:string; label:string}}
const storage = 'brevan.advisor.v1'
const steps:Record<string,string> = {
 collect:'Précisez la ville et la panne', identify:'Identifiez le restaurant',
 equipment:'Précisez la machine', slot_agreement:'Obtenez l’accord sur un créneau',
 quote_agreement:'Recueillez un second accord sur le devis', escalated:'Vérifiez les disponibilités',
 done:'Commande de démonstration enregistrée', refused:'Refus enregistré'
}

export default function Advisor(){
 const [call,setCall] = useState<Call>()
 const [draft,write] = useState('')
 const [code,setCode] = useState('')
 const [busy,setBusy] = useState('')
 const [error,report] = useState('')
 const [input,select] = useState<Action>()
 const stop = useRef<(()=>void)|null>(null)
 const log = useRef<HTMLDivElement>(null)
 const field = useRef<HTMLTextAreaElement>(null)
 const history = call?.history ?? []
 const last = history.at(-1)
 const step = last?.step ?? 'collect'
 const closed = step==='done'||step==='refused'
 const actions = last?.actions.filter(a=>a.type!=='choose_customer') ?? []
 const quote = closed ? history.at(-2) : last
 const quoteId = quote?.actions.find(a=>a.type==='accept_quote')?.quoteId
 // The browser endpoint exposes the breakdown only in its French reply.
 const amounts = quoteId && quote?.reply.match(/brut (.+?), couverture (.+?), net (.+?) HT\)/)
 const example = step==='collect' ? 'À Paris, la chambre froide de mon restaurant est en panne et la marchandise est exposée.'
 : step==='identify' && !actions.length ? (last?.reply.includes('adresse de l’établissement')?'12 rue Oberkampf, 75011 Paris':'Restaurant L’Orbite Démo') : ''
 const blocked = !!busy || !!call?.pending

 useEffect(()=>{
  try {
   const saved = sessionStorage.getItem(storage)
   if(saved) setCall(JSON.parse(saved))
  } catch { report('Reprise de l’appel indisponible.') }
  return ()=>stop.current?.()
 },[])
 useEffect(()=>{if(log.current) log.current.scrollTop=log.current.scrollHeight},[last])
 function save(next:Call){
  setCall(next)
  try {sessionStorage.setItem(storage,JSON.stringify(next))}
  catch {report('Stockage indisponible. Gardez cet onglet ouvert.')}
 }
 function fail(e:unknown){
  const x=e as {status?:number;message?:string;requestId?:string}
  report([x.status,x.status?x.message:'Connexion interrompue. Vérifiez le réseau.',x.requestId].filter(Boolean).join(' · '))
 }
 function reset(){
  save({id:newCallId(),history:[]})
  write(''); select(undefined); report('')
 }
 async function start(){
  setBusy('Ouverture…'); report('')
  try {
   if(code.trim()) await api('POST sessions/join',{role:'dispatcher',joinCode:code.trim()})
   else await api('POST sessions',{role:'dispatcher',locale:'fr'})
   setCode(''); reset()
  } catch(e){fail(e)} finally {setBusy('')}
 }
 async function send(action?:Action){
  if(!call||busy||closed) return
  const value=draft.trim()
  if(!call.pending){
   if(action?.input || !action){
    if(!value||value.startsWith('/')) return report('Saisissez une réponse sans commande.')
    if(action?.type==='set_hours' && (!/^\d+(?:[.,]\d{1,2})?$/.test(value)||Number(value.replace(',','.'))<.25||Number(value.replace(',','.'))>12))
     return report('Durée attendue entre 0,25 et 12 h. Exemple pour 1 h 06, saisissez 1,1.')
   }
   if(['confirm_slot','accept_quote','refuse'].includes(action?.type??'') &&
    !window.confirm(action!.label+'\n'+(action!.type==='refuse'?'Confirmer le refus et clore le dossier ?':'Le client a-t-il explicitement donné son accord ?'))) return
  }
  const pending=call.pending??{
   key:crypto.randomUUID(), text:action ? action.text+(action.input?value:'') : value,
   label:action ? action.label+(action.input?' · '+value:'') : value
  }
  if(pending.text.length>2000) return report('Réponse trop longue. Raccourcissez votre saisie.')
  report(''); setBusy('Envoi…'); save({...call,pending})
  try {
   const result=await sendTurn(call.id,pending.text,pending.key) as Turn
   save({id:call.id,history:[...history,{...result,actions:result.actions.filter(a=>a.type!=='choose_customer'),sent:pending.label}]})
   write(''); select(undefined)
  } catch(e){
   const status=(e as {status?:number}).status
   if(status && status<500 && status!==408) save({...call,pending:undefined})
   fail(e)
  } finally {setBusy('')}
 }
 async function record(){
  if(stop.current){stop.current();stop.current=null;setBusy('Transcription…');return}
  report(''); setBusy('Micro · 15 s maximum')
  try {
   const result=await captureSpeech(new Promise<void>(resolve=>{stop.current=()=>resolve()}))
   if(result.ok) write(old=>[old,result.text].filter(Boolean).join(' '))
   else report(({unsupported:'Micro indisponible',denied:'Accès au micro refusé',too_long:'Extrait trop long',failed:'Échec de la transcription'}[result.reason])+' '+(result.status??'')+' · Utilisez le clavier.')
  } catch {report('Micro indisponible. Utilisez le clavier.')}
  finally {stop.current=null;setBusy('');field.current?.focus()}
 }
 return <section className={s.root} lang="fr">
  <header><div><small>Brévan / Conseil</small><h1>Assistance intervention</h1></div>
   <span role="status">{busy||(closed?'Appel terminé':call?'Session ouverte':'Démonstration')}</span>
  </header>
  {error&&<p role="alert">{error}</p>}
  {!call?<form className={s.start} onSubmit={e=>{e.preventDefault();void start()}}>
   <small>Parcours guidé · Paris</small>
   <h2>Un restaurant en panne</h2>
   <p>Accompagnez un nouveau client du premier appel au devis. Utilisez les exemples ou dictez vos réponses avec des données fictives.</p>
   <input aria-label="Code de la direction" placeholder="Code de la direction (facultatif)" value={code} onChange={e=>setCode(e.target.value)}/>
   <button className={s.primary} disabled={!!busy}>{code.trim()?'Rejoindre la session':'Démarrer la session conseiller'}</button>
  </form>:<div className={s.grid}>
   <article>
    <small>Conversation</small>
    <div className={s.log} ref={log} role="log">
     {!last&&<h2>Où intervenons-nous et pour quelle panne ?</h2>}
     {history.map((t,i)=><div key={i}><p>{t.sent}</p><div>{t.reply}</div></div>)}
    </div>
    {call.pending?<button disabled={!!busy} onClick={()=>send()}>Réessayer le même envoi · {call.pending.label}</button>:!closed&&<form onSubmit={e=>{e.preventDefault();void send(input)}}>
     {example&&<button type="button" className={s.example} disabled={blocked} onClick={()=>{write(example);field.current?.focus()}}>Insérer l’exemple · {example}</button>}
     <label>{input?.label??'Réponse client'} · Relire avant envoi
      <textarea ref={field} disabled={busy==='Envoi…'} value={draft} onChange={e=>write(e.target.value)} maxLength={2000-(input?.text.length??0)} placeholder={input?.type==='set_hours'?'0,25 à 12 h · ex. 1,1 pour 1 h 06':'Écrire ou dicter…'}/>
     </label>
     <footer><button type="button" disabled={!!busy&&!stop.current} onClick={record}>{stop.current?'Terminer la dictée':'Dicter'}</button>
      {input&&<button type="button" disabled={blocked} onClick={()=>{select(undefined);write('')}}>Annuler</button>}
      <button className={s.primary} disabled={blocked||!draft.trim()}>{input?'Appliquer':'Envoyer'}</button></footer>
    </form>}
   </article>
   <aside>
    <small>{closed?'Clôture':'Étape suivante'}</small>
    <h2>{steps[step]??'Suivez les indications du conseiller'}</h2>
    {last?.jobId&&<p>{last.jobId} · Priorité {last.priority}</p>}
    {quoteId&&<div className={s.bill}>
     <small>Devis HT · {quoteId}</small>
     {amounts?['Brut','Couverture','Net HT'].map((name,i)=><div key={name}>{name}<strong>{amounts[i+1]}</strong></div>):<p>{quote?.reply}</p>}
    </div>}
    {step==='slot_agreement'&&<p>Le choix du créneau ne réserve pas encore l’intervention.</p>}
    {actions.map(a=><button key={a.text} disabled={blocked} className={['accept_quote','new_customer'].includes(a.type)?s.primary:undefined} onClick={()=>{
     if(!a.input) return void send(a)
     select(a);write(String(a.hours??'').replace('.',','));field.current?.focus()
    }}>{a.label}{a.hours!=null?' · '+a.hours+' h':''}</button>)}
    <p>Simulation uniquement · Aucun encaissement.</p>
    <button disabled={!!busy} onClick={()=>{if(closed||window.confirm('Ouvrir un nouvel appel ? Les opérations déjà effectuées restent enregistrées.')) reset()}}>Nouvel appel</button>
    <button disabled={!!busy} onClick={()=>{if(window.confirm('Quitter cette vue et oublier la conversation locale ?')){try{sessionStorage.removeItem(storage)}catch{} setCall(undefined);write('');select(undefined);report('')}}}>Changer de session</button>
   </aside>
  </div>}
 </section>
}
