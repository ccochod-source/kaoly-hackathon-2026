import { randomUUID } from 'node:crypto'
import type { Candidate, Context, Handlers, Row } from '../../lib/bo'

function fail(status:number, code:string):never {
  throw Object.assign(new Error(code), {status})
}

async function loadJob(ctx:Context, id:unknown) {
  if (ctx.role !== 'dispatcher') fail(403,'DISPATCHER_REQUIRED')
  if (typeof id !== 'string' || !id) fail(422,'JOB_REQUIRED')
  const job = await ctx.store.get('job',id)
  if (!job) fail(404,'JOB_UNKNOWN')
  if (job.assignmentId || job.orderId || ['cancelled','completed'].includes(String(job.status)))
    fail(409,'JOB_CLOSED')
  if (job.site !== 'idf' && job.site !== 'lyon') fail(422,'SITE_REQUIRED')
  return job
}

// Paris is UTC+1 throughout the imported December planning window.
const days = [1,2,3,4,5].map(n => '2026-12-0'+n)
function timestamp(day:string, minutes:number) {
  const hh = String(Math.floor(minutes/60)).padStart(2,'0')
  return day+'T'+hh+':'+String(minutes%60).padStart(2,'0')+':00+01:00'
}

async function availability(ctx:Context, job:Row, selected?:{technicianId:string,start:string}) {
  const duration = job.durationMinutes ?? 60
  if (typeof duration !== 'number' || !Number.isSafeInteger(duration) || duration < 60 || duration%30)
    fail(422,'INVALID_DURATION')
  const now = Date.parse(ctx.now)
  if (!Number.isFinite(now)) fail(503,'CLOCK_UNAVAILABLE')
  const site = job.site
  const employees = await ctx.store.list('employee',{site,poste:'Technicien frigoriste'})
  const dates = days.filter(day => Date.parse(timestamp(day,1050)) > now)
  const shifts = new Map<string,Row>()
  for (const date of dates) {
    for (const shift of await ctx.store.list('shift',{site,date}))
      shifts.set(String(shift.id),shift)
  }
  // Snapshot versions BEFORE reading assignments. A later competing commit
  // must invalidate our write even if its assignment was absent at read time.
  const locks = new Map((await ctx.store.list('dispatch_day',{site})).map(r=>[r.id,r.version]))
  const busy = new Map<unknown,[number,number][]>()
  const planned = await ctx.store.list('job',{source:'export'})
  const assignments = await ctx.store.list('assignment',{})
  for (const row of [...planned,...assignments]) {
    if (!row.technicianId || row.status === 'cancelled') continue
    const a = Date.parse(String(row.start)), b = Date.parse(String(row.end))
    if (!(a < b)) fail(503,'INVALID_SCHEDULE')
    const intervals = busy.get(row.technicianId) ?? []
    intervals.push([a,b])
    busy.set(row.technicianId,intervals)
  }

  const candidates:Candidate[] = []
  const rejections:Row[] = []
  const evidence = new Map<string,{file:string,id:string}>()
  let revision = (ctx as Context & {revision?:string}).revision
  function cite(row:Row) {
    const ref = row.evidence as Row | undefined
    if (typeof ref?.path === 'string' && typeof ref.id === 'string') {
      evidence.set(ref.path+'/'+ref.id,{file:ref.path,id:ref.id})
      if (!revision && typeof ref.revision === 'string') revision = ref.revision
    }
  }
  technician: for (const employee of employees) {
    const technicianId = String(employee.id)
    if (selected && selected.technicianId !== technicianId) continue
    cite(employee)
    for (const day of dates) {
      const shift = shifts.get(technicianId+'-'+day)
      if (!shift) continue
      cite(shift)
      if (shift.status !== 'travail' || (employee.date_sortie && String(employee.date_sortie)<=day)
          || (employee.date_entree && String(employee.date_entree)>day)) continue
      // Contiguous morning and afternoon blocks observed in creneau_prevu.
      for (const [open,close] of [[480,720],[810,1050]]) {
        for (let t=open; t+duration<=close; t+=30) {
          const start = timestamp(day,t), end = timestamp(day,t+duration)
          const a = Date.parse(start), b = Date.parse(end)
          if (a < now || (selected && Date.parse(selected.start)!==a)) continue
          if (busy.get(technicianId)?.some(([x,y])=>a<y && x<b)) continue
          candidates.push({technicianId,start,end,eta:start,mode:'planned',
            reasons:['Technicien frigoriste',site==='idf'?'Gennevilliers':'Vénissieux',
              'En service le '+day, duration+' min disponibles']})
          continue technician
        }
      }
    }
    rejections.push({technicianId,reason:'Aucun créneau compatible avec le planning'})
  }
  candidates.sort((a,b)=>a.start.localeCompare(b.start)||a.technicianId.localeCompare(b.technicianId))
  if (!candidates.length) rejections.push({reason:'Aucun créneau disponible. Contacter le responsable SAV.',escalate:true})
  return {locks,candidates,rejections,revision,evidence:[...evidence.values()]}
}

export const handlers:Handlers = {
  async 'POST dispatch/options'({jobId},ctx) {
    const job = await loadJob(ctx,jobId)
    const {candidates,rejections,revision,evidence} = await availability(ctx,job)
    if (!revision || !evidence.length) fail(503,'PLANNING_SOURCE_UNAVAILABLE')
    return {candidates,rejections,revision,evidence}
  },
  async 'POST dispatch/confirm'({jobId,quoteId,version,confirm,technicianId,start},ctx) {
    if (confirm !== true || typeof quoteId !== 'string' || !quoteId ||
        typeof technicianId !== 'string' || !technicianId || !Number.isInteger(version) ||
        typeof start !== 'string' || !/(Z|[+-]\d\d:\d\d)$/.test(start) || !Number.isFinite(Date.parse(start)))
      fail(422,'INVALID_CONFIRMATION')
    const job = await loadJob(ctx,jobId)
    if (job.version !== version || job.latestQuoteId !== quoteId) fail(409,'STALE_PROPOSAL')
    const quote = await ctx.store.get('quote',quoteId)
    if (!quote || quote.jobId !== jobId || quote.status !== 'open' ||
        !(Number(quote.expiresMs)>Date.parse(ctx.now))) fail(409,'QUOTE_UNAVAILABLE')
    const {locks,candidates} = await availability(ctx,job,{technicianId,start})
    const slot = candidates[0]
    if (!slot) fail(409,'SLOT_UNAVAILABLE')
    const day = slot.start.slice(0,10)
    const id = technicianId+'-'+day
    const assignmentId = randomUUID()
    const response = {assignmentId,eta:slot.eta,status:'assigned'}
    const booking = {...response,technicianId,start:slot.start,end:slot.end}
    return ctx.store.commit({
      changes:[
        {kind:'dispatch_day',id,expectedVersion:locks.get(id)??0,payload:{technicianId,day,site:job.site}},
        {kind:'job',id:jobId,expectedVersion:version,payload:{...job,...booking,confirmedQuoteId:quoteId}},
        {kind:'assignment',id:assignmentId,expectedVersion:0,
          payload:{...booking,jobId,quoteId,site:job.site,source:'demo'}}
      ],
      events:[{kind:'assignment.confirmed',entityId:assignmentId,version:1,payload:{...booking,jobId,quoteId}}],
      response
    })
  }
}
