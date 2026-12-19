import { randomUUID, randomBytes, createHash } from 'node:crypto'
import type { Context, Handlers, Offer, Row } from '../../lib/bo'

function fail(status: number, code: string): never {
  throw Object.assign(new Error(code), {status, code})
}

function amount(n: unknown): number {
  if (typeof n !== 'number' || !Number.isSafeInteger(n) || n < 0) fail(422, 'INVALID_AMOUNT')
  return n
}

function digest(value: string) {
  return createHash('sha256').update(value).digest('hex')
}

type Reference = {file:string; id:string}

function revisionOf(ctx: Context) {
  const revision = (ctx as Context & {revision?:string}).revision
  if (!revision?.trim()) fail(503, 'REVISION_REQUIRED')
  return revision
}

async function coverage(ctx: Context, job: Row, evidence: Reference[]) {
  const id = job.equipmentId ?? job.equipment
  if (typeof id !== 'string') return null
  const equipment = await ctx.store.get('equipment', id)
  if (!equipment || equipment.customerId !== job.customerId ||
      (equipment.site && equipment.site !== job.site)) fail(422, 'INVALID_EQUIPMENT')
  evidence.push({file:'parc/parc_equipements.csv',id})
  if (!equipment.contractId) return null
  const contract = await ctx.store.get('contract', String(equipment.contractId))
  if (contract && contract.customerId === job.customerId)
    evidence.push({file:'contrats/contrats_maintenance.csv',id:String(equipment.contractId)})
  const date = new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris'}).format(new Date(String(job.start ?? ctx.now)))
  if (!contract || contract.customerId !== job.customerId || contract.statut !== 'actif' ||
      typeof contract.date_debut !== 'string' || typeof contract.date_fin !== 'string' ||
      !(contract.date_debut <= date && date <= contract.date_fin)) return null
  const plan = String(contract.formule)
  return ['Essentiel','Confort','Premium'].includes(plan) ? plan : null
}

async function repair(ctx: Context, job: Row, {hours, parts}: Row) {
  if (typeof hours !== 'number' || !Number.isFinite(hours) || hours < 0 ||
      !Array.isArray(parts) || parts.length > 100) fail(422, 'INVALID_QUOTE')
  if (job.site !== 'lyon' && job.site !== 'idf') fail(422, 'SITE_REQUIRED')
  const lyon = job.site === 'lyon'
  const evidence: Reference[] = [
    {file:'context-en/documents/grille_tarifaire_2026.md',id:lyon ? 'Lyon' : 'Île-de-France'},
    {file:'context-en/documents/conditions_contrats_2026.md',id:'Scope'}
  ]
  const plan = await coverage(ctx, job, evidence)
  if (plan) evidence.push({file:'context-en/documents/conditions_contrats_2026.md',id:plan})
  const travel = job.revisit === true ? 0 : lyon ? 6900 : 7900
  const units = Math.max(2, Math.ceil(hours * 2))
  const durationMinutes = amount(units * 30)
  const labor = units * (lyon ? 4300 : 4600) * (job.surchargeDocumented === true ? 1.5 : 1)
  const lines = []
  let grossCents = travel + labor
  let coveredCents = plan ? travel + (job.revisit === true || plan !== 'Essentiel' ? labor : 0) : 0
  for (const part of parts) {
    if (!part || typeof part.ref !== 'string' || !amount(part.qty)) fail(422, 'INVALID_PART')
    const row = await ctx.store.get('part', part.ref)
    if (!row || row.ref !== part.ref) fail(422, 'UNKNOWN_PART')
    const unit = amount(row.saleCents)
    lines.push({ref: part.ref, qty: part.qty, unitCents: unit})
    evidence.push({file:'stock/catalogue_pieces.csv',id:part.ref})
    const price = amount(unit * part.qty)
    grossCents += price
    if (plan === 'Premium') coveredCents += price
  }
  switch (job.service) {
    case 'inspection': grossCents = lyon ? 13500 : 14500; break
    case 'prequote': grossCents = 0; break
    case 'absence': grossCents = travel; break
    default:
      return {total:amount(grossCents-coveredCents),grossCents:amount(grossCents),coveredCents,
        plan,lines,service:'repair',durationMinutes,evidence}
  }
  if (lines.length) fail(422,'PARTS_REQUIRE_REPAIR')
  coveredCents = plan ? grossCents : 0
  return {total:grossCents-coveredCents,grossCents,coveredCents,plan,lines,service:job.service,durationMinutes,evidence}
}

function offersFor(price: number, options: Row): Offer[] {
  const months = amount(options.months ?? 36)
  if (!months || months > 120) fail(422, 'INVALID_HORIZON')
  const offers: Offer[] = []
  function add(kind: Offer['kind'], label: string, upfrontCents: number, monthlyCents: number) {
    const totalCents = amount(upfrontCents + monthlyCents * months)
    offers.push({offerId: randomUUID(), kind, upfrontCents, monthlyCents, months, totalCents,
      assumptions: [label, 'HT, sans actualisation, hors coûts futurs non documentés'],
      source: kind === 'repair' ? 'export' : 'simulated'})
  }
  add('repair', 'Réparation au tarif 2026', price, 0)
  if (options.purchaseCents !== undefined) add('replace', 'Achat simulé', amount(options.purchaseCents), 0)
  if (options.rentCents !== undefined) add('replace', 'Location simulée', amount(options.depositCents ?? 0), amount(options.rentCents))
  if (options.subscriptionCents !== undefined) add('subscription', 'Abonnement simulé', 0, amount(options.subscriptionCents))
  return offers
}

async function getJob(ctx: Context, id: unknown) {
  if (typeof id !== 'string' || !id) fail(422, 'JOB_REQUIRED')
  const job = await ctx.store.get('job', id)
  if (!job) fail(404, 'JOB_NOT_FOUND')
  return job
}

function authorize(ctx: Context, job: Row, quote: Row | null, input: Row) {
  if (ctx.role !== 'customer') return
  const token = input.token
  if (!quote || typeof token !== 'string' || digest(token) !== quote.tokenHash ||
      quote.customerId !== job.customerId || quote.quoteId !== job.latestQuoteId ||
      !(Date.parse(ctx.now) < Number(quote.expiresMs))) fail(403, 'LINK_REQUIRED')
}

export const handlers: Handlers = {
  async 'POST quotes'(input, ctx) {
    if (ctx.role !== 'dispatcher') fail(403, 'STAFF_REQUIRED')
    const jobId = input.jobId
    const job = await getJob(ctx, jobId)
    if (job.assignmentId || job.orderId || job.status === 'cancelled') fail(409, 'JOB_CLOSED')
    const details = await repair(ctx, job, input)
    const offers = offersFor(details.total, (input.options ?? {}) as Row)
    const quoteId = randomUUID()
    const token = randomBytes(32).toString('hex')
    const trackingLink = '/api/v1/tracking?jobId=' + encodeURIComponent(String(jobId)) + '~' + token
    const {grossCents,coveredCents,evidence,durationMinutes} = details
    const pricing = {grossCents,coveredCents,totalCents:details.total,revision:revisionOf(ctx),evidence}
    const version = amount(job.version)+1
    const response = {quoteId, offers, ...pricing, version, trackingLink}
    const payload = {quoteId, jobId, customerId: job.customerId, offers, details, ...pricing, jobVersion:version, status:'open',
      tokenHash: digest(token), expiresMs: Date.parse(ctx.now) + 86400000}
    return ctx.store.commit({
      changes: [
        {kind:'job', id:jobId, expectedVersion:job.version, payload:{...job,latestQuoteId:quoteId,durationMinutes}},
        {kind:'quote', id:quoteId, expectedVersion:0, payload}
      ],
      events:[{kind:'quote.created', entityId:quoteId, version:1, payload:{jobId,totalCents:details.total}}],
      response
    })
  },

  async 'POST orders'({quoteId, offerId, confirm}, ctx) {
    if (ctx.role !== 'dispatcher') fail(403, 'STAFF_REQUIRED')
    if (confirm !== true || typeof quoteId !== 'string') fail(422, 'CONFIRM_REQUIRED')
    const quote = await ctx.store.get('quote',quoteId)
    if (!quote || !Array.isArray(quote.offers)) fail(404, 'QUOTE_NOT_FOUND')
    const jobId = quote.jobId
    const job = await getJob(ctx,jobId)
    const acceptanceKey = digest(ctx.key)
    if (quote.status === 'accepted' && quote.acceptanceKey === acceptanceKey &&
        quote.offerId === offerId && job.orderId && quote.orderId === job.orderId) {
      return ctx.store.commit({changes:[],events:[],response:{orderId:job.orderId,status:'confirmed',jobId}})
    }
    if (quote.status !== 'open' || job.latestQuoteId !== quoteId || job.orderId ||
        job.status === 'cancelled' || job.customerId !== quote.customerId ||
        !(Date.parse(ctx.now) < Number(quote.expiresMs))) fail(409, 'QUOTE_STALE')
    const assignmentId = job.assignmentId
    if (typeof assignmentId !== 'string' || !assignmentId || job.confirmedQuoteId !== quoteId)
      fail(409,'ASSIGNMENT_REQUIRED')
    const slot = await ctx.store.get('assignment',assignmentId)
    if (!slot || slot.jobId !== jobId || !slot.technicianId || slot.status === 'cancelled' ||
        (slot.quoteId != null && slot.quoteId !== quoteId) || typeof slot.start !== 'string' ||
        slot.start !== job.start || typeof slot.end !== 'string' ||
        Date.parse(slot.end)-Date.parse(slot.start) !== amount(job.durationMinutes)*60000)
      fail(409,'INVALID_ASSIGNMENT')
    const details = quote.details as Row
    if (quote.revision !== revisionOf(ctx) || job.version !== Number(quote.jobVersion)+1 ||
        details.durationMinutes !== job.durationMinutes || details.plan !== await coverage(ctx,job,[]))
      fail(409,'QUOTE_STALE')
    const offer = quote.offers.find(o => o.offerId === offerId)
    if (!offer) fail(422, 'UNKNOWN_OFFER')
    if (offer.source === 'simulated' || amount(offer.totalCents) > 2000000) fail(409, 'REVIEW_REQUIRED')
    const orderId = randomUUID()
    const sale = {quoteId,jobId,offerId,assignmentId,totalCents:offer.totalCents,source:'demo'}
    const response = {orderId, status:'confirmed', jobId}
    return ctx.store.commit({
      changes:[
        {kind:'job', id:jobId, expectedVersion:job.version, payload:{...job,orderId}},
        {kind:'quote', id:quoteId, expectedVersion:quote.version, payload:{...quote,status:'accepted',offerId,orderId,acceptanceKey}},
        {kind:'order', id:orderId, expectedVersion:0, payload:{...response,...sale}}
      ],
      events:[{kind:'order.confirmed',entityId:orderId,version:1,payload:sale}],
      response
    })
  },

  async 'GET tracking'(input,ctx) {
    const [jobId,token] = String(input.jobId).split('~')
    const job = await getJob(ctx,jobId)
    const quote = job.latestQuoteId ? await ctx.store.get('quote',String(job.latestQuoteId)) : null
    authorize(ctx,job,quote,{token})
    const result: Row = {status:job.status}
    if (typeof job.eta === 'string') result.eta = job.eta
    if (quote && Date.parse(ctx.now) < Number(quote.expiresMs) && Array.isArray(quote.offers))
      result.offer = quote.offers[0]
    return result
  }
}
