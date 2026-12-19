begin;
-- apply_batch holds the session lock throughout slot checks and writes.
-- A second assignment ID must never silently replace a live booking.
create unique index single_live_assignment on demo.entities(session_id,epoch,(payload->>'jobId'))
 where kind='assignment' and coalesce(payload->>'status','') <> 'cancelled';

create function bo.check_booking() returns trigger language plpgsql as $$
declare
 local_start timestamp := lower(new.period) at time zone 'Europe/Paris';
 local_end timestamp := upper(new.period) at time zone 'Europe/Paris';
begin
 if local_start::date <> local_end::date or not exists (
   select 1 from demo.sessions s
   join ref.records shift on shift.revision=s.revision and shift.kind='shift'
    and shift.source_id=new.technician_id||'-'||to_char(local_start,'YYYY-MM-DD')
   where s.id=new.session_id and s.epoch=new.epoch
    and shift.payload->>'status'='travail'
    and shift.payload->>'technicianId'=new.technician_id
    and local_start::date between date '2026-12-01' and date '2026-12-05'
 ) then raise exception using errcode='B0409'; end if;
 return new;
end $$;
revoke all on function bo.check_booking() from public;
create trigger check_booking before insert or update on demo.slots
 for each row execute function bo.check_booking();
commit;
