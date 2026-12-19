'use client'

import { useState } from 'react'
import b from '../business.json'
import s from './Business.module.css'
import LiveDirector from './LiveDirector'

const number = (n: number, digits = 0) =>
  n.toLocaleString('fr-FR', { maximumFractionDigits: digits })
const euro = (n: number) => number(n) + ' €'
const percent = (ratio: number) => number(100 * ratio, 1) + ' %'
const defaults = { share: 30, volume: Math.min(400, b.slow), lift: 3, margin: 25 }
const fee = 990 * 12

function Bar({ ratio, muted = false }: { ratio: number; muted?: boolean }) {
  return (
    <svg className={s.bar} viewBox="0 0 500 12" preserveAspectRatio="none" aria-hidden="true">
      <rect width="500" height="12" fill="#edf0f5" />
      <rect width={500 * Math.min(1, Math.max(0, ratio))} height="12"
        fill={muted ? '#414954' : '#185cf6'} />
      {[125, 250, 375].map(x => <path key={x} d={`M${x} 0v12`} stroke="white" />)}
    </svg>
  )
}

export default function Business({view}: {view: 'cash' | 'result'}) {
  const [params, setParams] = useState(defaults)
  const { share, volume, lift, margin } = params
  const cash = view === 'cash'
  const base = b.slow ? b.slowWon / b.slow : 0
  const maxLift = Math.max(0, Math.min(10, Math.floor((1 - base) * 100 + 1e-8)))
  const gain = Math.min(lift, maxLift)
  const sales = volume * gain / 100 * Math.round(b.basket)
  const unit = Math.round(b.basket) * margin / 100
  const net = sales * margin / 100 - fee
  const potential = b.unreminded * share / 100

  function slider(key: keyof typeof defaults, label: string, max: number, suffix = '') {
    const value = Math.min(params[key], max)
    const display = (key === 'lift' ? '+' : '') + number(value) + suffix
    return <label className={s.control}>
      <span className={s.row}>{label}<strong>{display}</strong></span>
      <input type="range" min={0} max={max} value={value} disabled={!max}
        aria-label={label} aria-valuetext={display}
        onChange={event => setParams({ ...params, [key]: event.currentTarget.valueAsNumber })} />
    </label>
  }

  function cohort(label: string, won: number, total: number, muted = false) {
    const ratio = total ? won / total : 0
    return <div className={s.metric}>
      <div className={s.row}>{label}<strong>{total ? percent(ratio) : '—'}</strong></div>
      <Bar ratio={ratio} muted={muted} />
      <small>{number(won)} signés sur {number(total)} devis</small>
    </div>
  }

  return <section className={s.root} lang="fr">
    <div className={s.kicker}>Paris + Lyon · {cash ? '30 novembre 2026' : 'Nov. 2025 – oct. 2026'}</div>
    <h2>{cash ? 'Accélérer les encaissements' : 'Réduire le délai des devis'}</h2>
    <div className={s.grid}>
      <article>
        {cash ? <>
          <h3>Factures échues et impayées</h3>
          <div className={s.amount}>{euro(b.overdue)} TTC</div>
          <div className={s.metric}>
            <div className={s.row}>{number(b.invoiceCount)} sans relance<strong>{euro(b.unreminded)} TTC</strong></div>
            <Bar ratio={b.overdue ? b.unreminded / b.overdue : 0} />
            <small>{b.overdue ? percent(b.unreminded / b.overdue) + ' des montants échus. ' : ''}
              Seules les factures avec un compteur de relances à zéro sont retenues. Les champs vides sont exclus.</small>
          </div>
          <h3>Exemple de suivi manuel</h3>
          <ol>
            <li>Rapprocher les factures des paiements récents.</li>
            <li>Isoler les litiges et classer les soldes par ancienneté et montant.</li>
            <li>Relancer manuellement puis consigner la date de règlement annoncée.</li>
          </ol>
        </> : <>
          <h3>Devis de remplacement signés</h3>
          <p>Taux de signature selon le délai d’émission du devis</p>
          {cohort('3 jours ou moins', b.fastWon, b.fast)}
          {cohort('Plus de 3 jours', b.slowWon, b.slow, true)}
          <p>Cette association ne prouve pas qu’un délai plus court augmente les signatures.</p>
          <div className={s.row}>Panier moyen signé au-delà de 3 jours<strong>{euro(b.basket)}</strong></div>
        </>}
      </article>
      <article>
        <div className={s.row}><h3>Simulation</h3>
          <button type="button" onClick={() => setParams(defaults)}>Réinitialiser</button>
        </div>
        {cash ? slider('share', 'Part encaissée plus tôt', 100, ' %') : <>
          {slider('volume', 'Devis ciblés sur ' + number(b.slow) + ' au-delà de 3 jours', b.slow)}
          {slider('lift', 'Gain de signature', maxLift, ' pt')}
          {slider('margin', 'Taux de contribution', 100, ' %')}
        </>}
        <div className={s.outcome} aria-live="polite">
          {cash ? 'Encaissement anticipé potentiel TTC' : 'Contribution annuelle nette de l’abonnement'}
          <div className={s.amount}>{euro(cash ? potential : net)}</div>
        </div>
        {cash ? <>
          <Bar ratio={share / 100} />
          <p>La part choisie s’applique au montant sans relance. Le scénario avance la date d’encaissement sans créer de bénéfice supplémentaire. Aucune relance n’est envoyée.</p>
        </> : <>
          <p>{number(volume * gain / 100, 2)} signatures supplémentaires en moyenne × panier moyen ≈ {euro(sales)} de chiffre d’affaires annuel supplémentaire.</p>
          <p>Contribution de {euro(sales * margin / 100)} moins {euro(fee)} d’abonnement (990 €/mois). Autres coûts additionnels exclus.</p>
          <strong>Seuil de rentabilité annuel</strong>
          <p>{unit > 0 ? number(Math.ceil(fee / unit)) + ' signatures supplémentaires au panier moyen pour couvrir l’abonnement.' : 'Abonnement impossible à couvrir avec une contribution nulle.'}</p>
          <small>L’objectif global de +1 M€ de résultat reste distinct de cette simulation sur le volume observé. Aucun gain garanti.</small>
        </>}
      </article>
    </div>
    <LiveDirector locale="fr" />
  </section>
}
