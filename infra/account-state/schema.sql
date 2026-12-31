-- Additive; existing Firebase and Supabase users, rows, roles and auth flows unchanged.
create table public.ajn_account_state (
  user_id text not null check (char_length(user_id) between 1 and 128),
  module text not null,
  slot text not null,
  revision integer not null default 1 check (revision > 0),
  progress jsonb not null check (jsonb_typeof(progress) = 'object' and octet_length(progress::text) <= 65536),
  updated_at timestamptz not null default now(),
  primary key (user_id,module,slot),
  check ((module = 'game' and slot in ('aria','nayla','joziel')) or
         (module = 'music' and slot = 'player') or (module = 'settings' and slot = 'profile'))
);
alter table public.ajn_account_state enable row level security;
alter table public.ajn_account_state force row level security;
revoke all on table public.ajn_account_state from public,anon,authenticated;
grant select,insert,update on table public.ajn_account_state to service_role;
-- No client policies: Firebase identity is verified server-side by the existing gateway.
-- SECURITY INVOKER: the database will not grant privileges to a caller.
create function public.ajn_account_state_read(p_uid text,p_module text,p_slot text)
returns table(revision integer,progress jsonb)
language sql security invoker stable set search_path = ''
as $$
 select s.revision,s.progress from public.ajn_account_state as s
 where s.user_id=p_uid and s.module=p_module and s.slot=p_slot
$$;
create function public.ajn_account_state_write(p_uid text,p_module text,p_slot text,p_expected integer,p_progress jsonb)
returns table(revision integer,progress jsonb)
language plpgsql security invoker set search_path = ''
as $$
begin
 if p_expected=0 then
   return query insert into public.ajn_account_state as s (user_id,module,slot,revision,progress)
     values(p_uid,p_module,p_slot,1,p_progress)
     on conflict(user_id,module,slot) do nothing
     returning s.revision,s.progress;
 elsif p_expected>0 and p_expected<2147483647 then
   return query update public.ajn_account_state as s
     set revision=s.revision+1,progress=p_progress,updated_at=now()
     where s.user_id=p_uid and s.module=p_module and s.slot=p_slot and s.revision=p_expected
     returning s.revision,s.progress;
 end if;
end
$$;
revoke all on function public.ajn_account_state_read(text,text,text), public.ajn_account_state_write(text,text,text,integer,jsonb) from public,anon,authenticated;
grant execute on function public.ajn_account_state_read(text,text,text), public.ajn_account_state_write(text,text,text,integer,jsonb) to service_role;
comment on table public.ajn_account_state is 'Private Firebase UID keyed account state, service gateway only. Not a payment or entitlement ledger.';
