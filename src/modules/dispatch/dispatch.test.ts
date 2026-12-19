import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { Context, Row, Candidate } from '../../lib/bo'
import { handlers } from './index'

const options = handlers['POST dispatch/options']
const confirm = handlers['POST dispatch/confirm']
const date = '2026-12-01'
const at = (time:string)=>date+'T'+time+':00+01:00'

function fixture(site='lyon', race=false) {
  const technicianId = site==='lyon'?'E092':'E059'
  const rows = new Map<string,Row>()
  const events:Row[] = []
  function put(kind:string,id:string,payload:Row) {
    rows.set(kind+'/'+id,{site,id,version:0,...payload})
  }
  put('employee',technicianId,{poste:'Technicien frigoriste',
    evidence:{path:'rh/salaries.csv',id:technicianId,revision:'r1'}})
  const shift = technicianId+'-'+date
  put('shift',shift,{date,status:'travail',technicianId,
    evidence:{path:'rh/planning_techniciens.csv',id:shift,revision:'r1'}})
  put('job','planned',{source:'export',technicianId,start:at('08:00'),end:at('10:00')})
  for (const jobId of ['a','b']) {
    put('job',jobId,{jobId,version:2,latestQuoteId:'q'+jobId})
    put('quote','q'+jobId,{jobId,status:'open',expiresMs:Date.parse(at('18:00'))})
  }
  let release!:()=>void
  const barrier = new Promise<void>(resolve=>{release=resolve})
  let arrivals = 0
  const ctx:Context = {
    sessionId:'session',epoch:1,role:'dispatcher',locale:'fr',now:at('08:00'),
    requestId:'req',key:'key',invoke:async()=>({}),
    store:{
      async get(kind,id){return rows.get(kind+'/'+id)??null},
      async list(kind,filter){
        return [...rows].filter(([key,row])=>key.startsWith(kind+'/') &&
          Object.entries(filter).every(([k,v])=>row[k]===v)).map(([,row])=>row)
      },
      async commit({changes,events:batch,response}){
        if (race) {
          if (++arrivals===2) release()
          await barrier
        }
        for (const c of changes) {
          if ((rows.get(c.kind+'/'+c.id)?.version??0)!==c.expectedVersion)
            throw Object.assign(new Error('conflict'),{status:409})
        }
        for (const c of changes) put(String(c.kind),String(c.id),
          {...c.payload as Row,version:Number(c.expectedVersion)+1})
        events.push(...batch)
        return response
      }
    }
  }
  const input = {jobId:'a',quoteId:'qa',technicianId,start:at('10:00'),version:2,confirm:true}
  return {ctx,input,events,rows,shift}
}

for (const site of ['idf','lyon']) test(site+' uses planned intervals, duration and shift status',async()=>{
  const {ctx,input,rows,shift} = fixture(site)
  const result = await options({jobId:'a'},ctx)
  assert.equal(result.revision,'r1')
  assert.ok((result.evidence as Row[]).some(e=>e.file==='rh/planning_techniciens.csv' && e.id===shift))
  const [slot] = result.candidates as Candidate[]
  assert.equal(slot.start,input.start)
  assert.equal(slot.end,at('11:00'))
  rows.get('job/a')!.durationMinutes=150
  const later = await options({jobId:'a'},ctx)
  assert.equal((later.candidates as Candidate[])[0].start,at('13:30'))
  rows.get('shift/'+shift)!.status='conge'
  const none = await options({jobId:'a'},ctx)
  assert.deepEqual(none.candidates,[])
  assert.ok((none.rejections as Row[]).some(r=>r.escalate))
  await assert.rejects(confirm(input,ctx),{status:409})
})

test('rejects refusal, stale proposal and unavailable slots without writes',async()=>{
  const {input,ctx,events,rows} = fixture()
  await assert.rejects(confirm({...input,confirm:false},ctx),{status:422})
  for (const patch of [{version:1},{quoteId:'qb'},{start:at('09:30')},{start:at('11:30')}])
    await assert.rejects(confirm({...input,...patch},ctx),{status:409})
  rows.get('quote/qa')!.expiresMs=Date.parse(ctx.now)
  await assert.rejects(confirm(input,ctx),{status:409})
  assert.equal(events.length,0)
  assert.equal(rows.get('job/a')!.version,2)
})

test('different jobs race on one day version, then adjacent booking succeeds',{timeout:3000},async()=>{
  const {ctx,input,events,rows} = fixture('lyon',true)
  const requests = [input,{...input,jobId:'b',quoteId:'qb'}]
  const results = await Promise.allSettled(requests.map(r=>confirm(r,{...ctx,key:r.jobId})))
  const winner = results.findIndex(r=>r.status==='fulfilled')
  assert.notEqual(winner,-1)
  const loser = results[1-winner]
  assert.ok(loser.status==='rejected' && loser.reason.status===409)
  assert.equal(events.length,1)
  assert.equal(events[0].kind,'assignment.confirmed')
  const job = rows.get('job/'+requests[winner].jobId)!
  assert.equal(job.confirmedQuoteId,requests[winner].quoteId)
  assert.equal(job.start,requests[winner].start)
  assert.equal(rows.get('assignment/'+job.assignmentId)?.jobId,job.jobId)
  const retry = requests[1-winner]
  await assert.rejects(confirm(retry,ctx),{status:409})
  await confirm({...retry,start:job.end},ctx)
  assert.equal(rows.get('dispatch_day/'+input.technicianId+'-'+date)?.version,2)
})
