-- ClarityOS Supabase schema
-- Run this in the Supabase SQL Editor (Dashboard → SQL → New query)

-- Profiles (1:1 with auth.users)
create table if not exists public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default 'Friend',
  primary_habit text not null default '',
  category text not null default 'other',
  goal_statement text not null default '',
  high_risk_hours integer[] not null default '{20,21,22}',
  current_tier smallint not null default 1 check (current_tier between 1 and 5),
  started_at timestamptz not null default now(),
  preferred_support text not null default 'CBT',
  last_friction jsonb,
  last_excuse_analysis jsonb,
  last_contract_audit jsonb,
  updated_at timestamptz not null default now()
);

-- Urge / check-in logs
create table if not exists public.urge_logs (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  timestamp timestamptz not null default now(),
  intensity smallint not null check (intensity between 1 and 10),
  trigger text,
  notes text,
  risk_level text,
  has_audio boolean not null default false,
  cbt_exercise jsonb,
  resisted boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists urge_logs_user_id_timestamp_idx
  on public.urge_logs (user_id, timestamp desc);

-- RLS
alter table public.profiles enable row level security;
alter table public.urge_logs enable row level security;

-- Profiles policies
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles for select
  using (auth.uid() = user_id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles for insert
  with check (auth.uid() = user_id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "profiles_delete_own" on public.profiles;
create policy "profiles_delete_own"
  on public.profiles for delete
  using (auth.uid() = user_id);

-- Urge logs policies
drop policy if exists "urge_logs_select_own" on public.urge_logs;
create policy "urge_logs_select_own"
  on public.urge_logs for select
  using (auth.uid() = user_id);

drop policy if exists "urge_logs_insert_own" on public.urge_logs;
create policy "urge_logs_insert_own"
  on public.urge_logs for insert
  with check (auth.uid() = user_id);

drop policy if exists "urge_logs_update_own" on public.urge_logs;
create policy "urge_logs_update_own"
  on public.urge_logs for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "urge_logs_delete_own" on public.urge_logs;
create policy "urge_logs_delete_own"
  on public.urge_logs for delete
  using (auth.uid() = user_id);

-- Optional: auto-create empty profile on signup / anonymous sign-in
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (user_id)
  values (new.id)
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
