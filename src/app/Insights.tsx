'use client'

import { useState } from 'react'
import { ArrowRight, ChevronRight, RotateCcw, SlidersHorizontal } from 'lucide-react'
import type { Props } from './shared'
import CashQueue from "./CashQueue"
import Business, { defaults as initial, fee, maxLift, simulate, lyonMissing } from './Business'

import b from '../business.json'
import s from './Insights.module.css'

const fmt = (n:number) => Math.round(n).toLocaleString('fr-FR')
const euro = (n:number) => fmt(n)+' €'
const pct = (n:number) => (100*n).toLocaleString('fr-FR',{maximumFractionDigits:1})+' %'
const defaults = { margin:initial.margin, volume:initial.volume, lift:initial.lift }
const limits = { margin:100, volume:b.slow, lift:maxLift }
type Settings = typeof defaults
let scenario: Settings | undefined
const storageKey = 'brevan.insights.v2'
function readSettings(){
  const values = {...defaults}
  if(typeof window !== 'undefined') try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || '{}')
    for(const key of Object.keys(values) as (keyof Settings)[]){
      const max = limits[key]
      if(Number.isInteger(saved[key]) && saved[key]>=0 && saved[key]<=max) values[key]=saved[key]
    }
  } catch { return values }
  return values
}

export default function Insights(p:Props){
  const [values,setValues] = useState(()=>p.tab==='Paramètres' ? readSettings() : scenario ?? readSettings())
  const [message,setMessage] = useState('')
  const [choice,setChoice] = useState(0)
  const {tab,city,go} = p
  const settings = tab==='Paramètres'
  const forecast = tab==='Prévisions'
  const profit = tab==='Rentabilité'
  const {volume,lift,margin} = values
  const {sales,unit,net} = simulate(values)
  const contribution = sales*margin/100
  const target = unit > 0 ? Math.ceil(fee/unit) : null
  const jobs = p.rows.filter(j=>j.city===city)
  const days = [...new Set(jobs.map(j=>j.day))].sort()
  const actions = [
    ['Trésorerie','Vérifier les impayés en Île-de-France',euro(b.unreminded)+' TTC · compteur de relances à zéro',fmt(b.invoiceCount)+' factures en Île-de-France au 30 novembre 2026. À Lyon, les '+fmt(lyonMissing)+' factures échues avec un compteur vide sont exclues de ce montant. Vérifier les paiements récents et les litiges avant toute relance.'],
    [p.job.demo?'Résultats':'Devis','Accélérer les devis de remplacement',fmt(b.slow)+' envoyés après plus de 3 jours','De novembre 2025 à octobre 2026, le taux de signature observé est de '+pct(b.fastWon/b.fast)+' sous trois jours et de '+pct(b.slowWon/b.slow)+' au-delà. Cet écart ne garantit aucun gain.'],
    ['Appels','Revoir les appels manqués',fmt(b.missed)+' appels SAV manqués','Comparer les appels manqués aux rappels déjà effectués avant de répartir les dossiers entre collaborateurs.']
  ]
  const current = actions[choice]
  function change(next:Settings){
    if(!settings) scenario = next
    setValues(next)
    setMessage('')
  }
  function slider(key:keyof Settings,label:string,unit=' %'){
    return <label className={s.slider}><span>{label}<strong>{fmt(values[key])}{unit}</strong></span>
      <input type="range" min={0} max={limits[key]} step={1} aria-valuetext={fmt(values[key])+unit} value={values[key]}
        onChange={e=>change({...values,[key]:e.currentTarget.valueAsNumber})}/></label>
  }
  function metrics(...items:[string,string][]){
    return <div className={s.metrics}>{items.map(([value,label])=><div key={label}><strong>{value}</strong>{label}</div>)}</div>
  }
  const assumptions = <>
    {slider('volume','Devis ciblés par an sur '+fmt(b.slow),'')}
    {slider('lift','Hausse du taux de signature',lift>1?' points':' point')}
    {!forecast && slider('margin','Taux de contribution')}
    {!forecast && <p>Abonnement fixe de {euro(fee/12)} par mois.</p>}
  </>
  const simulation = settings || forecast || profit
  return <section className={s.root} data-dark={p.dark}>
    <h1>{tab}</h1>
    {tab==='Recommandations'&&!p.job.demo&&<CashQueue {...p}/>}
    {tab==='Résultats'||tab==='Trésorerie' ? <div className={s.business}><Business view={tab==='Résultats'?'result':'cash'}/></div> :
    simulation ? <>
      <p>{settings?'Personnalisez la carte et les hypothèses de Rentabilité et Prévisions.':'Simulation annuelle · Devis de remplacement · Paris et Lyon'}</p>
      {!settings && (profit ? metrics([euro(contribution),'Contribution supplémentaire'],[euro(fee),'Abonnement annuel'],[euro(net),'Contribution nette après abonnement']) :
        metrics([fmt(volume),'Devis ciblés'],[(volume*lift/100).toLocaleString('fr-FR'),'Signatures supplémentaires en moyenne'],[euro(sales),'CA HT supplémentaire']))}
      <div className={s.grid}>
        <article className={s.panel}>
          {settings ? <><h2>Agence affichée</h2><div className={s.switch}>{['Paris','Lyon'].map(c=><button key={c} aria-pressed={city===c} onClick={()=>p.setCity(c)}>{c}</button>)}</div>
            <p>{jobs.length} interventions au planning de {city}. La sélection s’applique à la carte de la session.</p>
            <button className={s.primary} onClick={()=>go('Carte')}>Voir la carte <ArrowRight size={18}/></button></> :
          <><h2>{profit?'Seuil de rentabilité':'Scénarios de chiffre d’affaires'}</h2>
            {profit ? <>
              <p>{target===null ? 'Avec une contribution nulle, l’abonnement ne peut pas être couvert.' : fmt(target)+' signatures supplémentaires au panier moyen sont nécessaires pour couvrir l’abonnement annuel.'}</p>
              {[contribution,fee].map((n,i)=><div key={i} className={s.bar}><span>{i?'Abonnement':'Contribution supplémentaire'}<b>{euro(n)}</b></span><progress max={Math.max(contribution,fee,1)} value={n}/></div>)}
              <p>Contribution nette = CA HT supplémentaire × taux de contribution − abonnement annuel. Les autres coûts éventuels sont exclus.</p>
            </> : <>
              <p>CA HT supplémentaire = devis ciblés × hausse du taux de signature en points / 100 × panier moyen.</p>
              {Array.from({length:maxLift+1},(_,lift)=>{
                const amount = simulate({...values,lift}).sales
                return <div className={s.bar} key={lift}><span>+{lift} {lift>1?'points':'point'}{lift===values.lift?' (choix)':''}<b>{euro(amount)}</b></span><progress value={amount} max={Math.max(1,simulate({...values,lift:maxLift}).sales)}/></div>
              })}
            </>}
            <p>De novembre 2025 à octobre 2026, {fmt(b.slowWon)} des {fmt(b.slow)} devis envoyés plus de trois jours après la demande ont été signés ({pct(b.slowWon/b.slow)}). Panier moyen signé de {b.basket.toLocaleString('fr-FR')} € HT.</p>
            <p>Seules les signatures supplémentaires sont simulées. La hausse de taux est une hypothèse.</p></>}
        </article>
        <aside className={s.panel}><h2><SlidersHorizontal size={20}/> Hypothèses {settings?'par défaut':''}</h2>
          {assumptions}
          <button className={s.reset} onClick={()=>change(settings?defaults:readSettings())}><RotateCcw size={15}/> Réinitialiser</button>
          <button className={s.primary} onClick={()=>{
            if(!settings) return go(forecast?'Rentabilité':'Prévisions')
            try {localStorage.setItem(storageKey,JSON.stringify(values));scenario=values;setMessage('Hypothèses enregistrées sur ce navigateur.')}
            catch {setMessage('Stockage local indisponible.')}
          }}>{settings?'Enregistrer les hypothèses':forecast?'Voir la rentabilité':'Voir les prévisions'} <ArrowRight size={18}/></button>
          <small role="status">{message}</small>
        </aside>
      </div>
    </> : <>
      <p>SAV Paris et Lyon du 1ᵉʳ décembre 2025 au 30 novembre 2026 · Encours au 30 novembre 2026</p>
      <div className={s.grid}>
        <div className={s.main}>
          {tab==='Performance'?metrics([pct(b.missed/b.calls),'Appels SAV manqués'],[pct(b.returns/b.corrective),'Revisites parmi les interventions correctives'],[fmt(jobs.length),'Missions au planning · '+city]):
            metrics([fmt(b.waiting),'Missions en attente de pièce au 1ᵉʳ déc. 2026 · Paris et Lyon'],[fmt(b.missed),'Appels SAV manqués'],[euro(b.unreminded),'Île-de-France · TTC échu, compteur de relances à zéro'])}
          <div>
            <div className={s.switch}>{['Paris','Lyon'].map(c=><button key={c} aria-pressed={city===c} onClick={()=>p.setCity(c)}>{c}</button>)}</div></div>
        </div>
        <aside className={s.panel}><h2>À traiter <small>{actions.length}</small></h2>
          {actions.map(([key,title,detail],i)=><button className={s.action} key={key} aria-pressed={choice===i} onClick={()=>setChoice(i)}>
            <small>{key}</small><strong>{title}</strong>{detail}<ChevronRight size={18}/></button>)}
          <h3>{current[1]}</h3><p>{current[3]}</p>
          <button className={s.primary} onClick={()=>go(current[0])}>Ouvrir · {current[0]} <ArrowRight size={18}/></button>
        </aside>
      </div>
      <h2>Planning de {city} <small>{jobs.length}</small></h2>
      <div className={s.table}><table><thead><tr>{['Date','Missions','Techniciens affectés','Priorité P1','Pièce renseignée'].map(x=><th key={x}>{x}</th>)}</tr></thead>
        <tbody>{days.map(day=>{
          const list=jobs.filter(j=>j.day===day)
          return <tr key={day}><td>{day.split('-').reverse().join('/')}</td><td>{list.length}</td><td>{new Set(list.map(j=>j.tech).filter(Boolean)).size}</td><td>{list.some(j=>!j.priority || j.priority==='—')?'—':list.filter(j=>j.priority==='P1').length}</td><td>{list.filter(j=>j.part).length}</td></tr>
        })}</tbody></table></div>
      {!days.length && <p>Aucune intervention pour cette agence.</p>}
    </>}
  </section>
}
