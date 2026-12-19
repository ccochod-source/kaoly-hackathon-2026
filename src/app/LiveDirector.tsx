'use client'

import {useEffect, useRef, useState} from 'react'
import s from './LiveDirector.module.css'

export type Locale = 'fr' | 'en'
type Row = Record<string, unknown>
type Site = 'idf' | 'lyon'
type Kind = 'job.status_changed' | 'customer.created' | 'job.created' | 'quote.created' | 'assignment.confirmed' | 'order.confirmed'
export type Line = {
  seq: number; kind: Kind; id: string; at: string; site?: Site; jobId?: string
  stage?: string; priority?: string; cents?: number; technicianId?: string; start?: string; end?: string
}
export type Live = {
  epoch: number; cursor: number; feed: Line[]
  jobs: Record<string, {site?: Site; priority?: string}>
  seen: Record<string, true>
  p1: number; slots: number; orders: number; committedCents: number
}
type Saved = {sessionId: string; joinCode: string | null; live: Live}
type Reason = 'network' | 'unavailable' | 'expired' | 'forbidden' | 'refused'

export const PAGE = 100
const POLL_MS = 2500
const MAX_LINES = 80
const STORAGE = 'brevan.live.v1'
const KINDS: readonly string[] = ['customer.created', 'job.created', 'quote.created', 'assignment.confirmed', 'order.confirmed']

export const emptyLive = (epoch = 0): Live =>
  ({epoch, cursor: 0, feed: [], jobs: {}, seen: {}, p1: 0, slots: 0, orders: 0, committedCents: 0})

const text = (v: unknown) => typeof v === 'string' && v ? v : undefined
const money = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.round(v) : 0
const siteOf = (v: unknown): Site | undefined => v === 'idf' || v === 'lyon' ? v : undefined

/**
 * Folds a page of `GET events` items into the live state. Pure: never mutates `state`, and
 * returns the same reference when nothing new was applied. Items are deduplicated by seq within
 * an epoch, a newer epoch (reset) starts from scratch, and `call.turn` only advances the cursor.
 */
export function reduceEvents(state: Live, items: unknown): Live {
  if (!Array.isArray(items)) return state
  const events = items
    .filter((e): e is Row => !!e && typeof e === 'object')
    .map(e => ({e, epoch: Number(e.epoch), seq: Number(e.seq)}))
    .filter(({epoch, seq}) => Number.isSafeInteger(epoch) && Number.isSafeInteger(seq) && seq > 0)
    .sort((a, b) => a.epoch - b.epoch || a.seq - b.seq)
  let next = state
  for (const {e, epoch, seq} of events) {
    if (epoch > next.epoch) next = emptyLive(epoch)
    if (epoch < next.epoch || seq <= next.cursor) continue
    if (next === state) next = {...state, feed: [...state.feed], jobs: {...state.jobs}, seen: {...state.seen}}
    next.cursor = seq
    const kind = String(e.kind)
    const p = (e.payload && typeof e.payload === 'object' ? e.payload : {}) as Row
    const id = text(e.entityId) ?? text(p.jobId)
    if (!id) continue
    if (kind === 'job.status_changed') {
      // The same job can progress through several stages. Only deduplicate by sequence.
      const jobId = text(p.jobId) ?? id
      next.feed.push({kind, seq, id, jobId, at: text(e.at) ?? '',
        site: siteOf(p.site) ?? next.jobs[jobId]?.site,
        stage: text(p.status) ?? text(p.stage)})
      continue
    }
    if (!KINDS.includes(kind) || next.seen[kind + ':' + id]) continue
    next.seen[kind + ':' + id] = true
    const line: Line = {seq, kind: kind as Kind, id, at: text(e.at) ?? '', jobId: kind === 'job.created' ? id : text(p.jobId)}
    line.site = siteOf(p.site)
    if (kind === 'job.created') {
      line.priority = text(p.priority)
      next.jobs[id] = {site: line.site, priority: line.priority}
      if (line.priority === 'P1') next.p1++
    }
    if (kind === 'quote.created') line.cents = money(p.totalCents)
    if (kind === 'assignment.confirmed') {
      line.technicianId = text(p.technicianId)
      line.start = text(p.start)
      line.end = text(p.end)
      next.slots++
    }
    if (kind === 'order.confirmed') {
      line.cents = money(p.totalCents)
      next.orders++
      next.committedCents += line.cents
    }
    if (!line.site && line.jobId) line.site = next.jobs[line.jobId]?.site
    next.feed.push(line)
  }
  if (next !== state && next.feed.length > MAX_LINES) next.feed = next.feed.slice(-MAX_LINES)
  return next
}

class LiveError extends Error {
  constructor(readonly reason: Reason) { super(reason) }
}
const reasonOf = (e: unknown): Reason => e instanceof LiveError ? e.reason : 'network'

async function request(path: string, body?: Row, signal?: AbortSignal): Promise<Row> {
  const init: RequestInit = body
    ? {method: 'POST', signal, credentials: 'same-origin', body: JSON.stringify(body),
        headers: {'Content-Type': 'application/json', 'Idempotency-Key': crypto.randomUUID()}}
    : {signal, credentials: 'same-origin', cache: 'no-store'}
  let response: Response
  try { response = await fetch('/api/v1/' + path, init) }
  catch (e) { if (signal?.aborted) throw e; throw new LiveError('network') }
  let data: unknown
  // nginx and tunnels answer some failures with HTML: never surface that as a network error.
  try { data = await response.json() } catch { throw new LiveError('unavailable') }
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new LiveError('unavailable')
  if (!response.ok) throw new LiveError(response.status === 401 ? 'expired' : response.status === 403 ? 'forbidden'
    : response.status >= 500 ? 'unavailable' : 'refused')
  return data as Row
}

function restore(raw: string | null): Saved | null {
  try {
    const v = raw ? JSON.parse(raw) : null
    const l = v?.live
    const counts = ['epoch', 'cursor', 'p1', 'slots', 'orders', 'committedCents'].every(k => Number.isSafeInteger(l?.[k]))
    if (!text(v?.sessionId) || !(v.joinCode === null || text(v.joinCode)) || !counts || !Array.isArray(l.feed) ||
        !l.jobs || typeof l.jobs !== 'object' || !l.seen || typeof l.seen !== 'object') return null
    return v as Saved
  } catch { return null }
}

const T = {
  fr: {
    kicker: 'Démo en direct · Paris + Lyon', title: 'Suivi des interventions', reopen: 'Rouvrir la démo',
    intro: 'Ouvrez une session de démonstration, puis transmettez le code à la vue Appels. Chaque client, mission, devis, créneau et commande s’affiche ici dès son enregistrement.',
    open: 'Ouvrir la démo en direct', opening: 'Ouverture…',
    code: 'Code de session', hint: 'Dans une fenêtre privée, ouvrez Appels et saisissez ce code dans « Code de la direction ».',
    copy: 'Copier le code', copied: 'Code copié', copyFail: 'Copie impossible, recopiez le code.',
    status: {ok: 'En direct', pending: 'Synchronisation…', network: 'Hors ligne · nouvel essai', unavailable: 'Service indisponible'},
    p1: 'Missions P1', slots: 'Créneaux réservés', committed: 'Montant engagé',
    orders: (n: number) => n + (n > 1 ? ' commandes HT' : ' commande HT'),
    simulation: 'Simulation de démonstration · aucun encaissement',
    feed: 'Fil d’activité', read: (n: number) => n + ' événement' + (n > 1 ? 's affichés' : ' affiché') + ' · toutes les 2,5 s',
    loading: 'Chargement des événements…', empty: 'En attente de la première activité',
    reset: 'Réinitialiser la démo', resetting: 'Réinitialisation…',
    confirm: 'Réinitialiser la démo ? Les clients, missions, devis, créneaux et commandes de cette session seront effacés, et la vue Appels devra rejoindre à nouveau.',
    notice: {resetCode: 'Démo réinitialisée. Transmettez le nouveau code à la vue Appels.',
      reopen: 'Démo réinitialisée. Rouvrez une démo pour obtenir un nouveau code.'},
    retry: 'Réessayer',
    errors: {
      network: 'Connexion interrompue. Vérifiez le réseau, nouvel essai automatique.',
      unavailable: 'Service indisponible, réessayez',
      expired: 'Session expirée ou fermée. Rouvrez une démo pour obtenir un nouveau code.',
      forbidden: 'Action réservée à la direction. Si la vue Appels est ouverte dans ce navigateur, ouvrez le cockpit dans une fenêtre privée.',
      refused: 'Requête refusée, réessayez',
    },
    cities: {idf: 'Paris', lyon: 'Lyon'}, unknownCity: 'Ville inconnue', mission: 'mission',
    customer: 'Nouveau client enregistré', job: 'Mission créée', quote: 'Devis émis',
    slot: 'Créneau réservé', technician: 'Technicien', order: 'Commande de démonstration', ht: ' HT',
    lang: 'fr-FR',
  },
  en: {
    kicker: 'Live demo · Paris + Lyon', title: 'Job activity', reopen: 'Reopen demo',
    intro: 'Open a demo session, then hand the code to the Calls view. Every customer, job, quote, slot and order shows up here as soon as it is recorded.',
    open: 'Open the live demo', opening: 'Opening…',
    code: 'Session code', hint: 'In a private window, open Calls and enter this code in “Manager code”.',
    copy: 'Copy code', copied: 'Code copied', copyFail: 'Copy failed, type the code instead.',
    status: {ok: 'Live', pending: 'Syncing…', network: 'Offline · retrying', unavailable: 'Service unavailable'},
    p1: 'P1 jobs', slots: 'Booked slots', committed: 'Committed order value',
    orders: (n: number) => n + (n !== 1 ? ' orders excl. VAT' : ' order excl. VAT'),
    simulation: 'Demo simulation · no payment collected',
    feed: 'Activity feed', read: (n: number) => n + ' event' + (n !== 1 ? 's' : '') + ' shown · refreshed every 2.5 s',
    loading: 'Loading events…', empty: 'Waiting for activity',
    reset: 'Reset the demo', resetting: 'Resetting…',
    confirm: 'Reset the demo? Customers, jobs, quotes, slots and orders of this session will be erased, and the Calls view will have to join again.',
    notice: {resetCode: 'Demo reset. Hand the new code to the Calls view.',
      reopen: 'Demo reset. Open a new demo to get a new code.'},
    retry: 'Retry',
    errors: {
      network: 'Connection lost. Check the network, retrying automatically.',
      unavailable: 'Service unavailable, please try again',
      expired: 'Session expired or closed. Open a new demo to get a new code.',
      forbidden: 'Director-only action. If the Calls view is open in this browser, open the cockpit in a private window.',
      refused: 'Request refused, please try again',
    },
    cities: {idf: 'Paris', lyon: 'Lyon'}, unknownCity: 'Unknown city', mission: 'job',
    customer: 'New customer recorded', job: 'Job created', quote: 'Quote issued',
    slot: 'Slot booked', technician: 'Technician', order: 'Demo order', ht: ' excl. VAT',
    lang: 'en-GB',
  },
}
type Copy = typeof T.fr

const ref = (id: string) => '#' + id.replace(/[^a-z0-9]/gi, '').slice(0, 6).toUpperCase()
const euro = (cents: number, t: Copy) =>
  new Intl.NumberFormat(t.lang, {style: 'currency', currency: 'EUR'}).format(cents / 100)
function clock(iso: string | undefined, t: Copy, options: Intl.DateTimeFormatOptions) {
  const date = new Date(iso ?? '')
  return Number.isNaN(date.getTime()) ? '' : new Intl.DateTimeFormat(t.lang, {timeZone: 'Europe/Paris', ...options}).format(date)
}
const hour = (iso: string | undefined, t: Copy) => clock(iso, t, {hour: '2-digit', minute: '2-digit'})
function slot(line: Line, t: Copy) {
  const day = clock(line.start, t, {weekday: 'short', day: 'numeric', month: 'short'})
  const from = hour(line.start, t), to = hour(line.end, t)
  return day && from ? day + ', ' + from + (to ? '–' + to : '') : ''
}
const updates: Record<string, [string, string]> = {
  created: ['À affecter', 'Awaiting assignment'],
  assigned: ['Intervention prévue', 'Job scheduled'],
  en_route: ['Technicien en route', 'Technician on the way'],
  on_site: ['Technicien sur place', 'Technician on site'],
  waiting_parts: ['Pièce attendue', 'Waiting for a part'],
  in_progress: ['Intervention en cours', 'Job in progress'],
  completed: ['Intervention terminée', 'Job completed'],
}
function describe(line: Line, t: Copy) {
  switch (line.kind) {
    case 'job.status_changed': {
      const language = t === T.fr ? 0 : 1
      return updates[line.stage ?? '']?.[language] ?? (language ? 'Job status changed' : 'Statut de la mission modifié')
    }
    case 'customer.created': return t.customer
    case 'job.created': return t.job
    case 'quote.created': return t.quote + ' · ' + euro(line.cents ?? 0, t) + t.ht
    case 'assignment.confirmed':
      return [t.slot, line.technicianId && t.technician + ' ' + line.technicianId, slot(line, t)].filter(Boolean).join(' · ')
    case 'order.confirmed': return t.order + ' · ' + euro(line.cents ?? 0, t) + t.ht
  }
}

export default function LiveDirector({locale: initialLocale = 'fr'}: {locale?: Locale}) {
  const [locale, setLocale] = useState<Locale>(initialLocale)
  const t = T[locale] ?? T.fr
  const [saved, setSaved] = useState<Saved | null>(null)
  const [booted, setBooted] = useState(false)
  const [busy, setBusy] = useState<'' | 'open' | 'reset'>('')
  const [sync, setSync] = useState<'pending' | 'ok' | 'network' | 'unavailable'>('pending')
  const [pollError, setPollError] = useState<Reason | ''>('')
  const [actionError, setActionError] = useState<Reason | ''>('')
  const [notice, setNotice] = useState<'' | 'resetCode' | 'reopen'>('')
  const [copied, setCopied] = useState<'' | 'ok' | 'fail'>('')
  const [nonce, setNonce] = useState(0)
  const live = useRef<Live>(emptyLive())
  const paused = useRef(false)
  const freshAfter = useRef(0)
  const sessionId = saved?.sessionId

  function begin(next: Saved, fresh = 0) {
    live.current = next.live
    freshAfter.current = fresh
    setSync('pending')
    setPollError('')
    setSaved(next)
  }
  function end() {
    live.current = emptyLive()
    setSaved(null)
    setPollError('')
  }

  useEffect(() => {
    let raw: string | null = null
    try { raw = sessionStorage.getItem(STORAGE) } catch {}
    try {
      const preference = sessionStorage.getItem(STORAGE + '.locale')
      if (preference === 'en' || preference === 'fr') setLocale(preference)
    } catch {}
    const prior = restore(raw)
    if (prior) begin(prior, prior.live.cursor)
    setBooted(true)
  }, [])

  useEffect(() => {
    if (!booted) return
    try {
      if (saved) sessionStorage.setItem(STORAGE, JSON.stringify(saved))
      else sessionStorage.removeItem(STORAGE)
    } catch {}
  }, [saved, booted])

  useEffect(() => {
    if (!sessionId) return
    let stopped = false
    let timer: number | undefined
    const abort = new AbortController()
    // Reads every page after the cursor, 100 events at a time, then waits for the next tick.
    async function drain() {
      for (let page = 0; page < 20; page++) {
        const before = live.current
        const data = await request('events?after=' + before.cursor, undefined, abort.signal)
        if (stopped || paused.current) return
        const items = Array.isArray(data.items) ? data.items : []
        const next = reduceEvents(live.current, items)
        if (next !== live.current) {
          live.current = next
          setSaved(prev => prev && {...prev, live: next})
        }
        if (items.length < PAGE || next.cursor === before.cursor) return
      }
    }
    async function tick() {
      if (!paused.current) {
        try {
          await drain()
          if (stopped) return
          setSync('ok')
          setPollError('')
        } catch (e) {
          if (stopped) return
          const reason = reasonOf(e)
          if (reason === 'expired') {
            end()
            setActionError('expired')
            return
          }
          setSync(reason === 'network' ? 'network' : 'unavailable')
          setPollError(reason)
        }
      }
      if (!stopped) timer = window.setTimeout(tick, POLL_MS)
    }
    tick()
    return () => {
      stopped = true
      abort.abort()
      window.clearTimeout(timer)
    }
  }, [sessionId, nonce])

  async function open() {
    if (busy) return
    setBusy('open')
    setActionError('')
    setNotice('')
    try {
      const data = await request('sessions', {role: 'director', locale})
      const id = text(data.sessionId), joinCode = text(data.joinCode)
      if (!id || !joinCode) throw new LiveError('unavailable')
      begin({sessionId: id, joinCode, live: emptyLive(Number.isSafeInteger(data.epoch) ? Number(data.epoch) : 1)})
    } catch (e) {
      setActionError(reasonOf(e))
    } finally {
      setBusy('')
    }
  }

  async function reset() {
    if (!saved || busy || !window.confirm(t.confirm)) return
    setBusy('reset')
    setCopied('')
    setActionError('')
    setNotice('')
    paused.current = true
    try {
      const data = await request('sessions/reset', {confirm: true})
      const epoch = Number.isSafeInteger(data.epoch) ? Number(data.epoch) : live.current.epoch + 1
      // Until the API returns a fresh code after a reset, the old one can no longer be joined.
      const joinCode = text(data.joinCode)
      if (joinCode) {
        begin({sessionId: saved.sessionId, joinCode, live: emptyLive(epoch)})
        setNonce(n => n + 1)
        setNotice('resetCode')
      } else {
        end()
        setNotice('reopen')
      }
    } catch (e) {
      const reason = reasonOf(e)
      if (reason === 'expired') end()
      setActionError(reason)
    } finally {
      paused.current = false
      setBusy('')
    }
  }

  async function copy() {
    if (!saved?.joinCode) return
    try {
      await navigator.clipboard.writeText(saved.joinCode)
      setCopied('ok')
    } catch {
      setCopied('fail')
    }
    window.setTimeout(() => setCopied(''), 2500)
  }

  function retry() {
    setSync('pending')
    setPollError('')
    setNonce(n => n + 1)
  }

  const state = saved?.live
  const lines = state ? [...state.feed].reverse() : []
  const error = actionError || pollError
  const groups = saved?.joinCode?.match(/.{1,4}/g) ?? []

  return <section className={s.live} lang={locale} aria-labelledby="bo-live-title">
    <div className={s.head}>
      <div>
        <p className={s.kicker}>{t.kicker}</p>
        <h2 className={s.title} id="bo-live-title">{t.title}</h2>
      </div>
      <div className={s.languages} role="group" aria-label={locale === 'fr' ? 'Langue' : 'Language'}>
        {(['fr', 'en'] as const).map(lang => <button key={lang} type="button" lang={lang}
          aria-label={lang === 'fr' ? 'Français' : 'English'} aria-pressed={lang === locale}
          onClick={() => {
            setLocale(lang)
            try { sessionStorage.setItem(STORAGE + '.locale', lang) } catch {}
          }}>{lang.toUpperCase()}</button>)}
      </div>
      {saved && <span role="status" className={[s.status, sync === 'ok' ? s.on : sync === 'pending' ? '' : s.warn].join(' ')}>
        <i className={s.dot} aria-hidden="true"/>{t.status[sync]}
      </span>}
    </div>

    {notice && <p className={s.notice} role="status">{t.notice[notice]}</p>}
    {error && <div className={s.alert} role="alert">
      <span>{t.errors[error]}</span>
      {!actionError && pollError && <button type="button" className={s.link} onClick={retry}>{t.retry}</button>}
    </div>}

    {!saved ? <div>
      <p className={s.intro}>{t.intro}</p>
      <button type="button" className={s.primary} disabled={!booted || !!busy} onClick={open}>
        {busy === 'open' ? t.opening : notice === 'reopen' ? t.reopen : t.open}
      </button>
    </div> : <>
      <div className={s.grid}>
        <article className={s.card}>
          <h3 className={s.label}>{t.code}</h3>
          {saved.joinCode && <p className={[s.code, s.fresh].join(' ')} key={saved.joinCode}>
            {groups.map((g, i) => <span key={i}>{g}</span>)}
          </p>}
          <p className={s.hint}>{t.hint}</p>
          <button type="button" className={s.link} disabled={!!busy || !saved.joinCode} onClick={copy} aria-live="polite">
            {copied === 'ok' ? t.copied : copied === 'fail' ? t.copyFail : t.copy}
          </button>
        </article>
        <article className={s.card}>
          <div className={s.stats}>
            <div className={s.stat}>
              <h3 className={s.label}>{t.p1}</h3>
              <strong className={s.value}><span className={s.bump} key={state?.p1}>{state?.p1 ?? 0}</span></strong>
            </div>
            <div className={s.stat}>
              <h3 className={s.label}>{t.slots}</h3>
              <strong className={s.value}><span className={s.bump} key={state?.slots}>{state?.slots ?? 0}</span></strong>
            </div>
            <div className={s.stat}>
              <h3 className={s.label}>{t.committed}</h3>
              <strong className={s.value}><span className={s.bump} key={state?.committedCents}>{euro(state?.committedCents ?? 0, t)}</span></strong>
              <small className={s.note}>{t.orders(state?.orders ?? 0)}</small>
            </div>
          </div>
          <p className={s.simulation}>{t.simulation}</p>
        </article>
      </div>

      <div className={s.foot}>
        <button type="button" className={s.link} disabled={!!busy} onClick={reset}>
          {busy === 'reset' ? t.resetting : t.reset}
        </button>
      </div>
      <article className={s.feedBox}>
        <div className={s.head}>
          <h3 className={s.subtitle}>{t.feed}</h3>
          <small className={s.note}>{t.read(lines.length)}</small>
        </div>
        {lines.length ? <ol className={s.feed} aria-live="polite" aria-relevant="additions">
          {lines.map(line => {
            const city = line.site ? t.cities[line.site] : t.unknownCity
            const related = line.jobId !== line.id && line.jobId
            return <li key={line.seq} className={[s.line, line.seq > freshAfter.current ? s.fresh : ''].join(' ')}>
              <time className={s.time} dateTime={line.at}>{hour(line.at, t)}</time>
              <div>
                <div className={s.what}>
                  {describe(line, t)}
                  {line.priority && <span className={[s.badge, line.priority === 'P1' ? s.p1 : ''].join(' ')}>{line.priority}</span>}
                </div>
                <div className={s.meta}>
                  {[ref(line.id), city, related && t.mission + ' ' + ref(related)].filter(Boolean).join(' · ')}
                </div>
              </div>
            </li>
          })}
        </ol> : <p className={s.empty}>{sync === 'pending' ? t.loading : t.empty}</p>}
      </article>

    </>}
  </section>
}
