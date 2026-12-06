begin;
create schema if not exists fuego_private;
revoke all on schema fuego_private from public, anon, authenticated;
grant usage on schema fuego_private to service_role;
create table fuego_private.narration_memory (
  seq bigint generated always as identity primary key,
  scope text not null check (scope ~ '^[0-9a-f]{64}$'),
  note jsonb not null,
  born timestamptz not null default now()
);
create unique index fuego_narration_memory_dedupe on fuego_private.narration_memory (scope, (note->>'eventId'), (note->>'speaker'));
create index fuego_narration_memory_recent on fuego_private.narration_memory (scope, seq desc);
create index fuego_narration_memory_born on fuego_private.narration_memory (born);
alter table fuego_private.narration_memory enable row level security;
revoke all on fuego_private.narration_memory from public, anon, authenticated;
grant select, insert, delete on fuego_private.narration_memory to service_role;
grant usage, select on sequence fuego_private.narration_memory_seq_seq to service_role;

create function public.fuego_narration_memory_load(p_scope text) returns jsonb
language sql stable security invoker set search_path=pg_catalog as $$
  select coalesce(jsonb_agg(r.note order by r.seq), '[]'::jsonb)
  from (select m.seq,m.note from fuego_private.narration_memory m
        where m.scope=p_scope and m.born>now()-interval '24 hours'
        order by m.seq desc limit 12) r;
$$;
create function public.fuego_narration_memory_remember(p_scope text, p_note jsonb) returns jsonb
language plpgsql security invoker set search_path=pg_catalog as $$
begin
  if p_scope is null or p_scope !~ '^[0-9a-f]{64}$'
     or p_note is null or jsonb_typeof(p_note)<>'object'
     or coalesce(p_note->>'speaker','') not in ('maia','noa')
     or coalesce(p_note->>'eventId','') !~ '^[A-Za-z0-9:_-]{1,96}$'
     or char_length(coalesce(p_note->>'text','')) not between 1 and 240
     or octet_length(p_note::text)>1300
     or p_note - array['speaker','eventId','text','cue','fighter','opponent','hp'] <> '{}'::jsonb then
    return 'false'::jsonb;
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_scope, 0));
  delete from fuego_private.narration_memory where scope=p_scope and born<=now()-interval '24 hours';
  insert into fuego_private.narration_memory(scope,note) values(p_scope,p_note) on conflict do nothing;
  delete from fuego_private.narration_memory where scope=p_scope and seq in (
    select seq from fuego_private.narration_memory where scope=p_scope order by seq desc offset 12
  );
  delete from fuego_private.narration_memory where seq in (
    select seq from fuego_private.narration_memory where born<=now()-interval '24 hours'
    order by born limit 48
  );
  return 'true'::jsonb;
end;
$$;
revoke all on function public.fuego_narration_memory_load(text) from public, anon, authenticated;
revoke all on function public.fuego_narration_memory_remember(text,jsonb) from public, anon, authenticated;
grant execute on function public.fuego_narration_memory_load(text) to service_role;
grant execute on function public.fuego_narration_memory_remember(text,jsonb) to service_role;
commit;
