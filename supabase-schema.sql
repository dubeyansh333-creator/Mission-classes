-- Mission Classes — database table
-- Supabase Dashboard > SQL Editor > New query > paste this full file > Run

create table if not exists public.mc_state (
  id int primary key,
  data jsonb not null default jsonb_build_object()
);

insert into public.mc_state (id, data) values (1, jsonb_build_object())
on conflict (id) do nothing;

-- The website server uses the Supabase service key, so keep RLS on
-- and do not create public policies. Data stays private.
alter table public.mc_state enable row level security;

grant all on public.mc_state to service_role;
grant usage, select on all sequences in schema public to service_role;
