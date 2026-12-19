begin;
-- Match the JSON filter even for records loaded without the optional customer_id.
create index records_customer_lookup on ref.records(revision,kind,(payload->>'customerId'));
create index records_alias_lookup on ref.records using gin ((payload->'aliases') jsonb_path_ops)
  where kind='customer';

-- Only searchable fields. Keep array ordering and comma joining consistent with JS.
create function bo.crm_text(ident text, p jsonb) returns text
language sql immutable parallel safe as $$
  select lower(regexp_replace(normalize(array_to_string(array[
    ident,p->>'customerId',p->>'name',p->>'city',p->>'address',
    (select string_agg(value,',' order by n) from jsonb_array_elements_text(
      case when jsonb_typeof(p->'aliases')='array' then p->'aliases' end) with ordinality a(value,n)),
    (select string_agg(value,',' order by n) from jsonb_array_elements_text(
      case when jsonb_typeof(p->'aliasNames')='array' then p->'aliasNames' end) with ordinality a(value,n)),
    p->>'siret',p->>'modele',p->>'marque',p->>'numero_serie'
  ],chr(31)),NFD), U&'[\0300-\036f]', '', 'g'))
$$;

-- Supabase may already have pg_trgm installed in extensions.
do $$
declare ns name;
begin
  if exists(select from pg_available_extensions where name='pg_trgm') then
    create extension if not exists pg_trgm;
    select n.nspname into ns from pg_extension e join pg_namespace n on n.oid=e.extnamespace
      where e.extname='pg_trgm';
    execute format('create index records_crm_search on ref.records using gin
      (bo.crm_text(source_id,payload) %I.gin_trgm_ops)
      where kind in (''customer'',''job'',''equipment'',''contract'')',ns);
  end if;
end $$;
commit;
