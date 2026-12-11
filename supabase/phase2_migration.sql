-- 拾光 Phase 2: preserve legacy share flags and add the missing people table.
-- Run this entire script once in Supabase Dashboard > SQL Editor.
-- It is safe to run again (IF NOT EXISTS guards are used).

alter table public.journal_entries
  add column if not exists share boolean not null default false;

alter table public.trips
  add column if not exists share boolean not null default false;

alter table public.important_events
  add column if not exists share boolean not null default false;

create table if not exists public.people (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null,
  relation text,
  description text,
  event_date date,
  share boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.people enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'people' and policyname = 'people_select_own'
  ) then
    create policy people_select_own on public.people
      for select to authenticated using (auth.uid() = user_id);
  end if;
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'people' and policyname = 'people_insert_own'
  ) then
    create policy people_insert_own on public.people
      for insert to authenticated with check (auth.uid() = user_id);
  end if;
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'people' and policyname = 'people_update_own'
  ) then
    create policy people_update_own on public.people
      for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
  end if;
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'people' and policyname = 'people_delete_own'
  ) then
    create policy people_delete_own on public.people
      for delete to authenticated using (auth.uid() = user_id);
  end if;
end $$;
