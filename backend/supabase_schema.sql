-- Conference App — Supabase Schema (100% Free Tier)
-- Paste this entire file into Supabase Dashboard -> SQL Editor -> New Query -> Run.
-- After running, insert YOUR admin email at the bottom (replace the example email).

-- 1. Platform Admins (only you / trusted platform admins)
create table if not exists public.platform_admins (
  email text primary key,
  created_at timestamptz not null default now()
);

-- 2. Conferences (1 row per conference; completely isolated by conference_id)
create table if not exists public.conferences (
  id text primary key,
  name text not null,
  organiser_email text not null,
  convener_name text default '',
  convener_affiliation text default '',
  dates text default 'TBD',
  location text default 'TBD',
  attendees integer default 0,
  status text not null default 'Needs review'
    check (status in ('Live', 'Auto-approved (.edu/.in)', 'Needs review', 'Taken down')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Per-Conference Data Collections (sessions, posters, stays, roleInvites, etc.)
create table if not exists public.conference_data (
  conference_id text not null references public.conferences(id) on delete cascade,
  collection text not null,
  items jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (conference_id, collection)
);

-- 4. Per-Conference Settings (e.g., idCardAccess)
create table if not exists public.conference_meta (
  conference_id text not null references public.conferences(id) on delete cascade,
  key text not null,
  value text not null,
  updated_at timestamptz not null default now(),
  primary key (conference_id, key)
);

-- 5. Attendee Registrations (public can register without login; only organiser/admin can view list)
create table if not exists public.registrations (
  id text primary key,
  conference_id text not null references public.conferences(id) on delete cascade,
  pass_id text not null,
  name text not null,
  email text not null,
  college text default 'Independent',
  tier text default 'Delegate',
  checked_in boolean not null default false,
  id_card_issued boolean not null default false,
  created_at timestamptz not null default now(),
  unique (conference_id, email)
);

-- Helper: current signed-in user email (lowercase)
create or replace function public.current_email()
returns text
language sql
stable
as $$
  select lower(coalesce(auth.jwt() ->> 'email', ''));
$$;

-- Helper: is current user a platform admin?
create or replace function public.is_platform_admin()
returns boolean
language sql
stable
security definer
as $$
  select exists (
    select 1 from public.platform_admins
    where lower(email) = public.current_email()
  );
$$;

-- Helper: is current user the organiser of a given conference (or admin)?
create or replace function public.can_manage_conference(conf_id text)
returns boolean
language sql
stable
security definer
as $$
  select public.is_platform_admin()
  or exists (
    select 1 from public.conferences
    where id = conf_id
      and lower(organiser_email) = public.current_email()
  );
$$;

-- Enable Row-Level Security (RLS) on every table
alter table public.platform_admins enable row level security;
alter table public.conferences enable row level security;
alter table public.conference_data enable row level security;
alter table public.conference_meta enable row level security;
alter table public.registrations enable row level security;

-- platform_admins: only admins can view/manage
drop policy if exists "admins read self" on public.platform_admins;
create policy "admins read self" on public.platform_admins
  for select using (lower(email) = public.current_email() or public.is_platform_admin());

-- conferences:
--   Anyone (including testers without login) can see live/approved conferences.
drop policy if exists "public read conferences" on public.conferences;
create policy "public read conferences" on public.conferences
  for select using (
    status in ('Live', 'Auto-approved (.edu/.in)')
    or public.is_platform_admin()
    or lower(organiser_email) = public.current_email()
  );

--   Any signed-in user (or tester during review) can submit a new conference as 'Needs review'.
drop policy if exists "anyone submit conference" on public.conferences;
create policy "anyone submit conference" on public.conferences
  for insert with check (status = 'Needs review');

--   Only admins can approve/takedown or edit any conference; organisers can edit their own.
drop policy if exists "admin or organiser update conference" on public.conferences;
create policy "admin or organiser update conference" on public.conferences
  for update using (
    public.is_platform_admin()
    or lower(organiser_email) = public.current_email()
  )
  with check (
    public.is_platform_admin()
    or (lower(organiser_email) = public.current_email() and status <> 'Taken down')
  );

drop policy if exists "admin delete conference" on public.conferences;
create policy "admin delete conference" on public.conferences
  for delete using (public.is_platform_admin());

-- conference_data:
--   Public read so attendees/testers can view schedule without logging in.
drop policy if exists "public read conference_data" on public.conference_data;
create policy "public read conference_data" on public.conference_data
  for select using (true);

--   ONLY that conference's organiser or platform admin can write.
drop policy if exists "manage conference_data" on public.conference_data;
create policy "manage conference_data" on public.conference_data
  for all using (public.can_manage_conference(conference_id))
  with check (public.can_manage_conference(conference_id));

-- conference_meta:
drop policy if exists "public read conference_meta" on public.conference_meta;
create policy "public read conference_meta" on public.conference_meta
  for select using (true);

drop policy if exists "manage conference_meta" on public.conference_meta;
create policy "manage conference_meta" on public.conference_meta
  for all using (public.can_manage_conference(conference_id))
  with check (public.can_manage_conference(conference_id));

-- registrations:
--   Testers/attendees can register without logging in.
drop policy if exists "public register attendee" on public.registrations;
create policy "public register attendee" on public.registrations
  for insert with check (true);

--   ONLY that conference's organiser or platform admin can view/manage attendee registrations.
drop policy if exists "organiser read registrations" on public.registrations;
create policy "organiser read registrations" on public.registrations
  for select using (public.can_manage_conference(conference_id));

drop policy if exists "organiser update registrations" on public.registrations;
create policy "organiser update registrations" on public.registrations
  for update using (public.can_manage_conference(conference_id))
  with check (public.can_manage_conference(conference_id));

drop policy if exists "organiser delete registrations" on public.registrations;
create policy "organiser delete registrations" on public.registrations
  for delete using (public.can_manage_conference(conference_id));

-- Seed default test conference (replace organiser email after creating your account!)
insert into public.conferences (id, name, organiser_email, convener_name, convener_affiliation, dates, location, attendees, status)
values (
  'photonics-2026',
  'PHOTONICS 2026',
  'your-organiser-email@gmail.com',
  'Organising Committee',
  'IIT Hyderabad',
  '10–14 Dec 2026',
  'Hyderabad, India',
  0,
  'Live'
)
on conflict (id) do nothing;

-- IMPORTANT: Replace with YOUR admin Gmail address before running!
insert into public.platform_admins (email)
values ('your-admin-email@gmail.com')
on conflict (email) do nothing;
