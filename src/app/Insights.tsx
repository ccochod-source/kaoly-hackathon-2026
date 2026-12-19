'use client'

import { useState } from 'react'
import { ArrowRight, ChevronRight, RotateCcw, SlidersHorizontal } from 'lucide-react'
import type { Props } from './shared'
import CashQueue from "./CashQueue"
import Business from './Business'

import b from '../business.json'
import s from './Insights.module.css'

const fmt = (n:number) => Math.round(n).toLocaleString('fr-FR')
const euro = (n:number) => fmt(n)+' €'
const pct = (n:number) => (100*n).toLocaleString('fr-FR',{maximumFractionDigits:1})+' %'
const defaults = { margin:25, cost:1000, volume:b.slow, conversion:Math.round(100*b.slowWon/b.slow) }
type Settings = typeof defaults
let scenario: Settings | undefined
const storageKey = 'brevan.insights.v1'
function readSettings(){
  const values = {...defaults}
  if(typeof window !== 'undefined') try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || '{}')
    for(const key of Object.keys(values) as (keyof Settings)[]){
      const max = key==='volume'?2*b.slow:key==='cost'?10000:100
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
  const {volume,conversion,margin,cost} = values
  const sales = volume*conversion/100*b.basket
  const contribution = sales*margin/100
  const net = contribution-cost*12
  const target = margin ? Math.ceil(cost*12/(b.basket*margin/100)) : null
  const jobs = p.rows.filter(j=>j.city===city)
  const days = [...new Set(jobs.map(j=>j.day))].sort()
  const actions = [
    ['Trésorerie','Relancer les impayés',euro(b.unreminded)+' TTC sans relance','Vérifier les règlements récents et les litiges avant de contacter les clients des '+fmt(b.invoiceCount)+' factures concernées.'],
    ['Devis','Accélérer les devis',fmt(b.slow)+' envoyés après 3 jours','Trier les demandes de remplacement par ancienneté. Le taux de signature observé passe de '+pct(b.fastWon/b.fast)+' à '+pct(b.slowWon/b.slow)+' au-delà de trois jours.'],
    ['Appels','Revoir les appels manqués',fmt(b.missed)+' appels SAV manqués','Comparer les appels manqués aux rappels déjà effectués avant de répartir les dossiers entre collaborateurs.']
  ]
  const current = actions[choice]
  function change(next:Settings){
    if(!settings) scenario = next
    setValues(next)
    setMessage('')
  }
  function slider(key:keyof Settings,label:string,max=100,unit=' %'){
    return <label className={s.slider}><span>{label}<strong>{fmt(values[key])}{unit}</strong></span>
      <input type="range" min={0} max={max} step={key==='cost'?50:1} value={values[key]}
        onChange={e=>change({...values,[key]:e.currentTarget.valueAsNumber})}/></label>
  }
  function metrics(...items:[string,string][]){
    return <div className={s.metrics}>{items.map(([value,label])=><div key={label}><strong>{value}</strong>{label}</div>)}</div>
  }
  const assumptions = <>{slider('volume','Devis par an',2*b.slow,'')}{slider('conversion','Taux de signature')}
    {slider('margin','Taux de marge sur le CA')}{slider('cost','Charges fixes mensuelles',10000,' €')}</>
  const simulation = settings || forecast || profit
  return <section className={s.root} data-dark={p.dark}>
    <h1>{tab}</h1>
    {tab==='Recommandations'&&!p.job.demo&&<CashQueue {...p}/>}
    {tab==='Résultats'||tab==='Trésorerie' ? <div className={s.business}><Business view={tab==='Résultats'?'result':'cash'}/></div> :
    simulation ? <>
      <p>{settings?'Personnalisez la carte et les hypothèses de Rentabilité et Prévisions.':'Simulation annuelle · Devis de remplacement · Paris et Lyon'}</p>
      {!settings && (profit ? metrics([euro(contribution),'Marge estimée'],[euro(cost*12),'Charges annuelles'],[euro(net),'Solde simulé']) :
        metrics([fmt(volume),'Devis simulés'],[fmt(volume*conversion/100),'Signatures attendues'],[euro(sales),'CA HT estimé']))}
      <div className={s.grid}>
        <article className={s.panel}>
          {settings ? <><h2>Agence affichée</h2><div className={s.switch}>{['Paris','Lyon'].map(c=><button key={c} aria-pressed={city===c} onClick={()=>p.setCity(c)}>{c}</button>)}</div>
            <p>{jobs.length} interventions au planning de {city}. La sélection s’applique à la carte de la session.</p>
            <button className={s.primary} onClick={()=>go('Carte')}>Voir la carte <ArrowRight size={18}/></button></> :
          <><h2>{profit?'Seuil de rentabilité':'Scénarios de chiffre d’affaires'}</h2>
            <p>{profit ? target===null && cost ? 'Avec une marge nulle, les charges ne sont pas couvertes.' : (target??0)+' signatures nécessaires pour couvrir les charges annuelles.' : 'Effet d’une variation de cinq points du taux de signature, à volume constant.'}</p>
            {profit ? [contribution,cost*12].map((n,i)=><div key={i} className={s.bar}><span>{i?'Charges':'Marge'}<b>{euro(n)}</b></span><progress max={Math.max(contribution,cost*12,1)} value={n}/></div>) :
              [...new Set([Math.max(0,conversion-5),conversion,Math.min(100,conversion+5)])].map(rate=><div className={s.bar} key={rate}><span>{rate} % signés<b>{euro(volume*rate/100*b.basket)}</b></span><progress value={rate} max={100}/></div>)}
            <p>Base historique de novembre 2025 à octobre 2026 · {fmt(b.slowWon)} signatures sur {fmt(b.slow)} devis envoyés après trois jours. Panier moyen signé de {euro(b.basket)} HT.</p>
            <p>{profit?'Solde = CA HT × taux de marge − charges fixes annuelles.':'CA HT = volume × taux de signature × panier moyen, avant arrondi.'}</p></>}
        </article>
        <aside className={s.panel}><h2><SlidersHorizontal size={20}/> Hypothèses {settings?'par défaut':''}</h2>
          {forecast ? <>{slider('volume','Devis par an',2*b.slow,'')}{slider('conversion','Taux de signature')}</>:assumptions}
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
      <p>Paris et Lyon · SAV du 1ᵉʳ décembre 2025 au 30 novembre 2026 · Encours au 30 novembre</p>
      <div className={s.grid}>
        <div className={s.main}>
          {tab==='Performance'?metrics([pct(b.missed/b.calls),'Appels SAV manqués'],[pct(b.returns/b.corrective),'Revisites parmi les interventions correctives'],[fmt(jobs.length),'Interventions · '+city]):
            metrics([fmt(b.waiting),'Missions en attente de pièce au 1ᵉʳ déc.'],[fmt(b.missed),'Appels SAV manqués'],[euro(b.unreminded),'Échus sans relance TTC'])}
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
          return <tr key={day}><td>{day.split('-').reverse().join('/')}</td><td>{list.length}</td><td>{new Set(list.map(j=>j.tech).filter(Boolean)).size}</td><td>{list.filter(j=>j.priority==='P1').length}</td><td>{list.filter(j=>j.part).length}</td></tr>
        })}</tbody></table></div>
      {!days.length && <p>Aucune intervention pour cette agence.</p>}
    </>}
  </section>
}
