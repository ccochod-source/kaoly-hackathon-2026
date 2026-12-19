import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import pg from 'pg'

export class CheckFailure extends Error {}

function check(ok, message) {
  if (!ok) throw new CheckFailure(message)
}

async function inspect(db) {
  const { files } = JSON.parse(readFileSync(new URL('../../data/SCHEMA.json', import.meta.url), 'utf8'))
  const { rows: [latest] } = await db.query('SELECT revision, counts FROM ref.imports ORDER BY id DESC LIMIT 1')
  check(latest?.revision && latest.counts, 'Import absent')
  const { revision, counts } = latest
  const query = async sql => (await db.query(sql, [revision])).rows
  const actual = await query(`
    SELECT source_path, count(*)::int AS n FROM ref.records
    WHERE revision=$1 AND kind NOT IN ('customer','rule') GROUP BY source_path
    UNION ALL
    SELECT a.source, count(*)::int FROM ref.aliases a
    JOIN ref.records c ON c.revision=a.revision AND c.kind='customer'
      AND c.source_id=a.canonical_id AND c.source_path=a.source
    WHERE a.revision=$1 GROUP BY a.source`)
  const volumes = new Map(actual.map(row => [row.source_path, row.n]))
  check(files.length === 20 && actual.length === files.length, 'Sources incomplètes')
  for (const { path, rows } of files) {
    check(counts[path] === rows && volumes.get(path) === rows, 'Volume incorrect pour ' + path)
  }
  const [summary] = await query(`
    SELECT count(*) FILTER (WHERE kind='rule')::int AS rules,
      count(*) FILTER (WHERE kind='customer')::int AS customers,
      (SELECT count(DISTINCT canonical_id)::int FROM ref.aliases WHERE revision=$1) AS canonical,
      count(*) FILTER (WHERE kind='job' AND site='idf')::int AS idf,
      count(*) FILTER (WHERE kind='job' AND site='lyon')::int AS lyon
    FROM ref.records WHERE revision=$1 AND kind IN ('customer','rule','job')`)
  check(summary.rules === 3 && summary.customers === summary.canonical, 'Règles ou clients incomplets')
  check(summary.idf === 143 && summary.lyon === 47, 'Planning incomplet')
  const shifts = await query(`
    SELECT payload->>'date' AS day, count(*)::int AS n
    FROM ref.records WHERE revision=$1 AND kind='shift'
      AND payload->>'date' BETWEEN '2026-12-01' AND '2026-12-05'
    GROUP BY 1 ORDER BY 1`)
  check(shifts.length === 5 && shifts.every(({ day, n }, i) =>
    day === '2026-12-0' + (i + 1) && n === (i === 4 ? 14 : 62)), 'Présences du 1 au 5 décembre incomplètes')
  const cases = await query(`
    SELECT DISTINCT ON (c.site) c.site, c.source_id AS "customerId",
      e.source_id AS "equipmentId", k.source_id AS "contractId"
    FROM ref.records c
    JOIN ref.records e ON e.revision=c.revision AND e.kind='equipment'
      AND e.customer_id=c.source_id AND e.site=c.site
    JOIN ref.records k ON k.revision=c.revision AND k.kind='contract'
      AND k.customer_id=c.source_id AND k.source_id=e.payload->>'contractId'
    WHERE c.revision=$1 AND c.kind='customer' AND c.site IN ('idf','lyon')
      AND k.payload->>'formule'='Confort' AND k.payload->>'statut'='actif'
      AND k.payload->>'date_debut' <= '2026-12-01' AND k.payload->>'date_fin' >= '2026-12-05'
    ORDER BY c.site, c.source_id, e.source_id`)
  check(cases.length === 2, 'Contrat Confort lié manquant en IDF ou à Lyon')
  console.log('OK 20 sources,', summary.customers, 'clients, 3 règles, 143 + 47 missions, Confort IDF et Lyon')
  return { revision, cases }
}

async function snapshot() {
  check(process.env.DATABASE_URL, 'DATABASE_URL requise')
  const db = new pg.Client({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 10000 })
  try {
    await db.connect()
    await db.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY')
    try {
      return await inspect(db)
    } finally {
      await db.query('ROLLBACK')
    }
  } catch (error) {
    if (error instanceof CheckFailure) throw error
    throw new CheckFailure('Connexion ou lecture PostgreSQL impossible')
  } finally {
    await db.end()
  }
}

function session(origin) {
  let cookie
  return async (method, route, input) => {
    const url = new URL('/api/v1/' + route, origin)
    const headers = { origin }
    if (cookie) headers.cookie = cookie
    const post = method === 'POST'
    if (post) Object.assign(headers, { 'content-type': 'application/json', 'idempotency-key': randomUUID() })
    else url.search = new URLSearchParams(input)
    const response = await fetch(url, {
      method, headers, redirect: 'error', signal: AbortSignal.timeout(20000),
      body: post ? JSON.stringify(input) : undefined
    }).catch(() => { throw new CheckFailure(route + ' inaccessible') })
    check(response.status === 200, route + ' HTTP ' + response.status)
    const updated = response.headers.getSetCookie().find(value => value.startsWith('bo_session='))
    if (updated) cookie = updated.split(';')[0]
    check(cookie, 'Cookie de session absent')
    return response.json().catch(() => { throw new CheckFailure(route + ' JSON invalide') })
  }
}

function trace(result, revision, label) {
  check(result.revision === revision && Array.isArray(result.evidence) && result.evidence.length &&
    result.evidence.every(ref => typeof ref?.file === 'string' && ref.file.trim() &&
      typeof ref.id === 'string' && ref.id.trim()), label + ' sans références valides')
}

async function covered(origin, revision, { site, customerId, equipmentId, contractId }) {
  const request = session(origin)
  await request('POST', 'sessions', { role: 'dispatcher', locale: 'fr' })
  const { items } = await request('GET', 'customers', { q: customerId, site })
  check(items.some(row => row.customerId === customerId && row.site === site && row.source === 'export'),
    'Client importé introuvable')
  const { customer, equipment, contracts } = await request('GET', 'customer', { customerId })
  check(customer.customerId === customerId && customer.site === site &&
    equipment.some(e => e.equipmentId === equipmentId && e.contractId === contractId) &&
    contracts.some(k => k.contractId === contractId && k.formule === 'Confort' &&
      k.equipmentIds.includes(equipmentId)), 'Rattachement CRM incorrect')
  const job = await request('POST', 'jobs', {
    site, customerId, equipmentId, symptoms: 'Arrêt du froid avec marchandises exposées'
  })
  check(job.jobId && job.priority === 'P1' && Number.isInteger(job.version), 'Mission P1 attendue')
  const { jobId } = job
  const quote = await request('POST', 'quotes', { jobId, hours: 1.1, parts: [] })
  trace(quote, revision, 'Devis')
  const gross = site === 'lyon' ? 19800 : 21700
  check(quote.quoteId && quote.version === job.version + 1 && quote.grossCents === gross &&
    quote.coveredCents === gross && quote.totalCents === 0, 'Couverture Confort incorrecte')
  check(quote.evidence.some(ref => ref.id === contractId && ref.file.endsWith('contrats_maintenance.csv')) &&
    quote.evidence.some(ref => ref.id === equipmentId && ref.file.endsWith('parc_equipements.csv')),
    'Justificatifs de couverture absents')
  const options = await request('POST', 'dispatch/options', { jobId })
  trace(options, revision, 'Planning')
  check(options.candidates.length > 0 && options.candidates.every(slot =>
    Date.parse(slot.end) - Date.parse(slot.start) === 90 * 60000), 'Créneaux de 90 minutes attendus')
  const { job: saved } = await request('GET', 'job', { jobId })
  check(saved.version === quote.version && saved.latestQuoteId === quote.quoteId &&
    saved.durationMinutes === 90 && saved.equipmentId === equipmentId && !saved.assignmentId &&
    !saved.orderId, 'État de la mission après proposition incorrect')
  console.log('OK', site, 'Confort, 90 minutes, net nul, sans réservation')
}

export async function run(origin) {
  const { revision, cases } = await snapshot()
  if (!origin) {
    console.log('HTTP non testé (URL absente)')
    return
  }
  for (const fixture of cases) await covered(origin, revision, fixture)
}
