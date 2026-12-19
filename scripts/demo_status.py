"""Generate SQL only after matching every anonymized slot against the private schedule."""
import json,sys,collections
jobs=sorted(json.load(open('.terrain.json')),key=lambda x:x['id'])
rows=[line.strip().split('|') for line in sys.stdin]
assert len(jobs)==len(rows)==190
out=[]
for j,(key,site,start,tech) in zip(jobs,rows):
 assert key=='M-'+str(int(j['id'][-4:])+43)
 assert site==('idf' if j['city']=='Paris' else 'lyon')
 assert start[:16]==j['day']+'T'+j['slot'][:5]
 assert tech=='T-'+str(int(j['tech'][1:])-47)
 assert j['priority'] in ('P1','P2','P3') and j['stage'] in ('Prévue','En cours','Pièce attendue')
 out.append("('%s','%s','%s')"%(key,j['priority'],j['stage']))
print("BEGIN; UPDATE ref.records r SET payload=r.payload||jsonb_build_object('priority',s.priority,'status',s.stage) FROM (VALUES "+','.join(out)+") AS s(id,priority,stage) WHERE r.kind='job' AND r.revision='demo-v3' AND r.source_id=s.id; COMMIT;")
