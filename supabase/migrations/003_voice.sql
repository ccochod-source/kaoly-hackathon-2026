begin;
alter table demo.pairings add column locale text not null default 'fr'
 check (locale in ('fr','en'));
create unique index pairing_call on demo.pairings(call_id) where call_id is not null;
-- Keep opaque replay markers across session reset and expiry. No session data.
create table demo.voice_calls(call_hash text primary key);
alter table demo.voice_calls enable row level security;
revoke all on demo.voice_calls from public;
commit;
