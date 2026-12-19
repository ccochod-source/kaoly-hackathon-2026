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

async function coverage(ctx: Context, job: Row) {
  const id = job.equipmentId ?? job.equipment
  if (typeof id !== 'string') return null
  const equipment = await ctx.store.get('equipment', id)
  if (!equipment || equipment.customerId !== job.customerId || !equipment.contractId) return null
  const contract = await ctx.store.get('contract', String(equipment.contractId))
  const date = String(job.start ?? ctx.now).slice(0,10)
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
  const plan = await coverage(ctx, job)
  const travel = plan || job.revisit === true ? 0 : lyon ? 6900 : 7900
  const units = Math.max(2, Math.ceil(hours * 2))
  const covered = plan && (job.revisit === true || plan !== 'Essentiel')
  const labor = covered ? 0 : units * (lyon ? 4300 : 4600) * (job.surchargeDocumented === true ? 1.5 : 1)
  const lines = []
  let total = travel + labor
  for (const part of parts) {
    if (!part || typeof part.ref !== 'string' || !amount(part.qty)) fail(422, 'INVALID_PART')
    const row = await ctx.store.get('part', part.ref)
    if (!row || row.ref !== part.ref) fail(422, 'UNKNOWN_PART')
    const unit = amount(row.saleCents)
    lines.push({ref: part.ref, qty: part.qty, unitCents: unit})
    if (plan !== 'Premium') total += unit * part.qty
  }
  switch (job.service) {
    case 'inspection': total = lyon ? 13500 : 14500; break
    case 'prequote': total = 0; break
    case 'absence': total = travel
  }
  return {total: amount(total), plan, lines, service: job.service ?? 'repair', units}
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
    if (ctx.role === 'customer') fail(403, 'STAFF_REQUIRED')
    const jobId = input.jobId
    const job = await getJob(ctx, jobId)
    if (job.orderId || job.status === 'cancelled') fail(409, 'JOB_CLOSED')
    const details = await repair(ctx, job, input)
    const offers = offersFor(details.total, (input.options ?? {}) as Row)
    const quoteId = randomUUID()
    const token = randomBytes(32).toString('hex')
    const trackingLink = '/api/v1/tracking?jobId=' + encodeURIComponent(String(jobId)) + '~' + token
    const response = {quoteId, offers, totalCents: details.total, trackingLink}
    const payload = {quoteId, jobId, customerId: job.customerId, offers, details, status:'open',
      tokenHash: digest(token), expiresMs: Date.parse(ctx.now) + 86400000}
    return ctx.store.commit({
      changes: [
        {kind:'job', id:jobId, expectedVersion:job.version, payload:{...job,latestQuoteId:quoteId}},
        {kind:'quote', id:quoteId, expectedVersion:0, payload}
      ],
      events:[{kind:'quote.created', entityId:quoteId, version:1, payload:{jobId,totalCents:details.total}}],
      response
    })
  },

  async 'POST orders'({quoteId, offerId, confirm}, ctx) {
    if (ctx.role === 'customer') fail(403, 'STAFF_REQUIRED')
    if (confirm !== true || typeof quoteId !== 'string') fail(422, 'CONFIRM_REQUIRED')
    const quote = await ctx.store.get('quote',quoteId)
    if (!quote || !Array.isArray(quote.offers)) fail(404, 'QUOTE_NOT_FOUND')
    const jobId = quote.jobId
    const job = await getJob(ctx,jobId)
    if (quote.status !== 'open' || job.latestQuoteId !== quoteId || job.orderId ||
        job.status === 'cancelled' || job.customerId !== quote.customerId ||
        !(Date.parse(ctx.now) < Number(quote.expiresMs))) fail(409, 'QUOTE_STALE')
    const offer = quote.offers.find(o => o.offerId === offerId)
    if (!offer) fail(422, 'UNKNOWN_OFFER')
    if (offer.source === 'simulated' || amount(offer.totalCents) > 2000000) fail(409, 'REVIEW_REQUIRED')
    const orderId = randomUUID()
    const response = {orderId, status:'confirmed', jobId}
    return ctx.store.commit({
      changes:[
        {kind:'job', id:jobId, expectedVersion:job.version, payload:{...job,orderId}},
        {kind:'quote', id:quoteId, expectedVersion:quote.version, payload:{...quote,status:'accepted',offerId}},
        {kind:'order', id:orderId, expectedVersion:0, payload:{...response,quoteId,offerId,source:'demo'}}
      ],
      events:[{kind:'order.confirmed',entityId:orderId,version:1,payload:{quoteId,jobId,offerId}}],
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
