import {test} from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'

// LiveDirector.tsx imports a CSS module that only Next can bundle: give Node an empty one.
registerHooks({
  load: (url, context, next) => url.endsWith('.css')
    ? {format: 'commonjs', source: 'module.exports={}', shortCircuit: true}
    : next(url, context),
})
const load = () => import('./LiveDirector')

const ev = (seq: number, kind: string, entityId: string, payload: Record<string, unknown> = {}, epoch = 1) =>
  ({epoch, seq, kind, entityId, version: 1, payload, at: '2026-12-19T12:4' + (seq % 10) + ':00.000Z'})

const journey = [
  ev(1, 'call.turn', 'call-1', {speaker: 'customer'}),
  ev(2, 'customer.created', 'c-1', {site: 'lyon'}),
  ev(3, 'job.created', 'j-1', {site: 'lyon', priority: 'P1', status: 'qualified'}),
  ev(4, 'call.turn', 'call-1', {speaker: 'agent'}),
  ev(5, 'quote.created', 'q-1', {jobId: 'j-1', totalCents: 15500}),
  ev(6, 'quote.created', 'q-2', {jobId: 'j-1', totalCents: 19800}),
  ev(7, 'assignment.confirmed', 'a-1', {jobId: 'j-1', quoteId: 'q-2', technicianId: 'T-45',
    start: '2026-12-01T08:30:00+01:00', end: '2026-12-01T09:36:00+01:00'}),
  ev(8, 'order.confirmed', 'o-1', {jobId: 'j-1', quoteId: 'q-2', totalCents: 19800, source: 'demo'}),
  ev(9, 'job.created', 'j-2', {site: 'idf', priority: 'P2', status: 'created'}),
]

test('folds business events into counters and a feed without call turns', async () => {
  const {reduceEvents, emptyLive} = await load()
  const live = reduceEvents(emptyLive(1), journey)
  assert.equal(live.cursor, 9)
  assert.deepEqual(live.feed.map(l => l.kind), ['customer.created', 'job.created', 'quote.created', 'quote.created',
    'assignment.confirmed', 'order.confirmed', 'job.created'])
  assert.ok(!live.feed.some(l => (l.kind as string) === 'call.turn'))
  assert.equal(live.p1, 1)
  assert.equal(live.slots, 1)
  assert.equal(live.orders, 1)
  assert.equal(live.committedCents, 19800)
  const order = live.feed.find(l => l.kind === 'order.confirmed')
  assert.equal(order?.site, 'lyon', 'city resolved through the job')
  assert.equal(order?.cents, 19800)
  assert.equal(live.feed.find(l => l.kind === 'assignment.confirmed')?.technicianId, 'T-45')
})

test('deduplicates by seq across overlapping pages, replays and shuffled items', async () => {
  const {reduceEvents, emptyLive} = await load()
  const once = reduceEvents(emptyLive(1), journey)
  const paged = reduceEvents(reduceEvents(emptyLive(1), journey.slice(0, 6)), journey.slice(4))
  const shuffled = reduceEvents(emptyLive(1), [...journey].reverse().concat(journey))
  for (const live of [paged, shuffled]) {
    assert.equal(live.feed.length, once.feed.length)
    assert.equal(live.committedCents, 19800)
    assert.equal(live.slots, 1)
    assert.equal(live.cursor, 9)
  }
  assert.equal(reduceEvents(once, journey), once, 'a replayed page changes nothing')
  assert.equal(reduceEvents(once, 'not an array'), once)
  const again = reduceEvents(once, [ev(10, 'order.confirmed', 'o-1', {jobId: 'j-1', totalCents: 19800})])
  assert.equal(again.committedCents, 19800, 'the same order is never counted twice')
  assert.equal(again.cursor, 10)
})

test('sums committed amounts per order and ignores invalid amounts', async () => {
  const {reduceEvents, emptyLive} = await load()
  const live = reduceEvents(emptyLive(1), [
    ev(1, 'order.confirmed', 'o-1', {jobId: 'j-1', totalCents: 19800}),
    ev(2, 'order.confirmed', 'o-2', {jobId: 'j-2', totalCents: 21700}),
    ev(3, 'order.confirmed', 'o-3', {jobId: 'j-3', totalCents: '999'}),
    ev(4, 'order.confirmed', 'o-4', {jobId: 'j-4', totalCents: -500}),
  ])
  assert.equal(live.committedCents, 41500)
  assert.equal(live.orders, 4)
})

test('a newer epoch starts from scratch and an older one is ignored', async () => {
  const {reduceEvents, emptyLive} = await load()
  const before = reduceEvents(emptyLive(1), journey)
  const after = reduceEvents(before, [ev(1, 'job.created', 'j-9', {site: 'idf', priority: 'P1'}, 2)])
  assert.equal(after.epoch, 2)
  assert.equal(after.cursor, 1)
  assert.equal(after.committedCents, 0)
  assert.deepEqual(after.feed.map(l => l.id), ['j-9'])
  assert.equal(reduceEvents(after, journey), after)
  assert.equal(before.committedCents, 19800, 'the previous state is not mutated')
})
