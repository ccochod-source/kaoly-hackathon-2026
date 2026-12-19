begin;
create schema ref;
create schema demo;
create schema bo;
revoke all on schema ref,demo,bo from public;
create table ref.imports(id bigserial primary key, revision text unique not null, imported_at timestamptz default now(),counts jsonb,issues jsonb);
create table ref.records(revision text,kind text,source_id text,site text,customer_id text,equipment_id text,occurred_at timestamptz,payload jsonb not null,source_path text,row_no bigint,primary key(revision,kind,source_id));
create index on ref.records(customer_id);
create index on ref.records(equipment_id);
create index on ref.records(site,occurred_at);
create index on ref.records using gin(to_tsvector('simple',payload::text)) where kind in ('message','email');
create table ref.aliases(revision text,source text,external_id text,canonical_id text,confidence numeric,reason text,primary key(revision,source,external_id));
create table ref.metrics(revision text,key text,site text,period text,value numeric,unit text,provenance jsonb);
create table demo.sessions(id uuid primary key,epoch int default 1,revision text references ref.imports(revision),
 clock_start timestamptz default '2026-12-01 08:00:00+01',started_at timestamptz default now(),
 expires_at timestamptz default now()+interval '24 hours',join_hash text unique,seq bigint default 0);
create table demo.members(token_hash text primary key,session_id uuid references demo.sessions on delete cascade,epoch int,role text,locale text,customer_id text,expires_at timestamptz,attempt text unique,body_hash text,response jsonb);
create table demo.entities(session_id uuid references demo.sessions on delete cascade,epoch int,kind text,id text,version int,payload jsonb,updated_at timestamptz default now(),primary key(session_id,epoch,kind,id));
create index on demo.entities((payload->>'jobId'));
create index on demo.entities((payload->>'customerId'));
create unique index single_order on demo.entities(session_id,epoch,(payload->>'quoteId')) where kind='order';
create table demo.slots(session_id uuid references demo.sessions on delete cascade,epoch int,technician_id text,job_id text,period tstzrange,primary key(session_id,epoch,job_id));
create table demo.events(session_id uuid references demo.sessions on delete cascade,epoch int,seq bigint,kind text,entity_id text,version int,payload jsonb,created_at timestamptz default now(),primary key(session_id,epoch,seq));
create table demo.requests(session_id uuid references demo.sessions on delete cascade,epoch int,operation text,key text,body_hash text,response jsonb,primary key(session_id,epoch,operation,key));
create table demo.pairings(code_hash text primary key,session_id uuid references demo.sessions on delete cascade,epoch int,call_id text,expires_at timestamptz default now()+interval '5 minutes',consumed_at timestamptz);
create table demo.turns(session_id uuid references demo.sessions on delete cascade,epoch int,call_id text,turn_id text,speaker text,text text,created_at timestamptz default now(),primary key(session_id,epoch,call_id,turn_id));
do $$ declare t record;
begin
 for t in select schemaname,tablename from pg_tables where schemaname in ('ref','demo') loop
 execute format('alter table %I.%I enable row level security',t.schemaname,t.tablename);
 end loop;
end $$;
revoke all on all tables in schema ref,demo from public;
create function bo.apply_batch(tok text, ep int, op text, k text, digest text, batch jsonb)
returns jsonb language plpgsql as $$
declare s demo.sessions; m demo.members; prev demo.requests; c jsonb; p jsonb; typ text; ident text;
 v int; available int; used int; slot tstzrange; link text; target text;
begin
 select * into m from demo.members where token_hash=tok and expires_at>now() and epoch=ep;
 select * into s from demo.sessions where id=m.session_id and epoch=ep and expires_at>now() for update;
 if not found or m.role not in ('director','dispatcher','technician') then raise exception using errcode='B0401'; end if;
 if nullif(k,'') is null then raise exception using errcode='B0422'; end if;
 select * into prev from demo.requests where session_id=s.id and epoch=ep and operation=op and key=k;
 if found then
   if prev.body_hash<>digest then raise exception using errcode='B0409'; end if;
   return prev.response;
 end if;
 for c in select jsonb_array_elements(batch->'changes') loop
   typ:=c->>'kind'; ident:=c->>'id'; p:=c->'payload';
   if m.role='technician' and typ not in ('report','job','reservation','inspection') then raise exception using errcode='B0403'; end if;
   if typ in ('correction','scenario') and m.role<>'director' then raise exception using errcode='B0403'; end if;
   select version into v from demo.entities where session_id=s.id and epoch=ep and kind=typ and id=ident;
   v:=coalesce(v,0);
   if v is distinct from (c->>'expectedVersion')::int then raise exception using errcode='B0409'; end if;
   if typ='order' and p->>'quoteId' is null then raise exception using errcode='B0422'; end if;
   foreach target in array array['customer','equipment','job','quote'] loop
     link:=p->>(target||'Id');
     if target<>typ and link is not null and not exists(
       select 1 from demo.entities where session_id=s.id and epoch=ep and kind=target and id=link
       union all select 1 from ref.records where revision=s.revision and kind=target and source_id=link
     ) then raise exception using errcode='B0409'; end if;
   end loop;
   if typ='assignment' then
     delete from demo.slots where session_id=s.id and epoch=ep and job_id=p->>'jobId';
     if coalesce(p->>'status','')<>'cancelled' then
       slot:=tstzrange((p->>'start')::timestamptz,(p->>'end')::timestamptz,'[)');
       if isempty(slot) or lower_inf(slot) or upper_inf(slot) or p->>'technicianId' is null or exists(
        select 1 from demo.slots where session_id=s.id and epoch=ep and technician_id=p->>'technicianId' and period && slot
        union all select 1 from ref.records r where revision=s.revision and kind='job' and source_id<>p->>'jobId'
          and payload->>'technicianId'=p->>'technicianId' and payload->>'start' is not null and payload->>'end' is not null
          and not exists(select 1 from demo.slots where session_id=s.id and epoch=ep and job_id=r.source_id)
          and tstzrange((payload->>'start')::timestamptz,(payload->>'end')::timestamptz,'[)') && slot
       ) then raise exception using errcode='B0409'; end if;
       insert into demo.slots values(s.id,ep,p->>'technicianId',p->>'jobId',slot);
     end if;
   elsif typ='reservation' and coalesce(p->>'status','')<>'cancelled' then
     select (payload->>case p->>'site' when 'idf' then 'stock_gennevilliers' when 'lyon' then 'stock_venissieux' end)::int
       into available from ref.records where revision=s.revision and kind='depot' and source_id=p->>'ref';
     select coalesce(sum((payload->>'qty')::int),0) into used from demo.entities
       where session_id=s.id and epoch=ep and kind=typ and id<>ident and payload->>'ref'=p->>'ref'
       and payload->>'site'=p->>'site' and coalesce(payload->>'status','')<>'cancelled';
     if coalesce((p->>'qty')::int,0)<=0 or coalesce(available,0)<used+(p->>'qty')::int then raise exception using errcode='B0409'; end if;
   end if;
   insert into demo.entities values(s.id,ep,typ,ident,v+1,p,now()) on conflict(session_id,epoch,kind,id)
     do update set version=v+1,payload=p,updated_at=now();
 end loop;
 for c in select jsonb_array_elements(batch->'events') loop
   s.seq:=s.seq+1;
   insert into demo.events values(s.id,ep,s.seq,c->>'kind',c->>'entityId',(c->>'version')::int,c->'payload',now());
 end loop;
 update demo.sessions set seq=s.seq where id=s.id;
 insert into demo.requests values(s.id,ep,op,k,digest,batch->'response');
 return batch->'response';
end $$;
revoke all on all functions in schema bo from public;
commit;
