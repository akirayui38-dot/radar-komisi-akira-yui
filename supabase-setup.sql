-- Radar Komisi Akira Yui: tabel untuk dashboard online.
-- Jalankan sekali di Supabase: menu SQL Editor, New query, tempel semua isi file ini, lalu Run.
-- Setiap baris hanya bisa dibaca dan diubah oleh akun yang memilikinya (Row Level Security).

create table if not exists public.radar_leads (
  owner uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null,
  data jsonb not null,
  label text,
  created_at timestamptz,
  found_at timestamptz not null default now(),
  replied_at timestamptz,
  ignored_at timestamptz,
  updated_at timestamptz not null default now(),
  updated_by text,
  primary key (owner, id)
);
create index if not exists radar_leads_updated on public.radar_leads (owner, updated_at);

create table if not exists public.radar_replies (
  owner uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null,
  at timestamptz not null,
  lead_id text,
  handle text,
  with_link boolean,
  files jsonb,
  text text,
  source text,
  primary key (owner, id)
);
create index if not exists radar_replies_at on public.radar_replies (owner, at);

create table if not exists public.radar_state (
  owner uuid primary key default auth.uid() references auth.users on delete cascade,
  cfg jsonb,
  scan jsonb,
  updated_at timestamptz not null default now()
);

-- Hanya user yang login yang boleh memakai tabel lewat API. Pengunjung tanpa login tidak diberi akses.
revoke all on public.radar_leads, public.radar_replies, public.radar_state from anon;
grant select, insert, update, delete on public.radar_leads, public.radar_replies, public.radar_state to authenticated;

alter table public.radar_leads enable row level security;
alter table public.radar_replies enable row level security;
alter table public.radar_state enable row level security;

drop policy if exists "pemilik saja" on public.radar_leads;
drop policy if exists "pemilik saja" on public.radar_replies;
drop policy if exists "pemilik saja" on public.radar_state;
create policy "pemilik saja" on public.radar_leads for all to authenticated using (owner = auth.uid()) with check (owner = auth.uid());
create policy "pemilik saja" on public.radar_replies for all to authenticated using (owner = auth.uid()) with check (owner = auth.uid());
create policy "pemilik saja" on public.radar_state for all to authenticated using (owner = auth.uid()) with check (owner = auth.uid());

-- Notifikasi push di HP (versi 3.11). Aman dijalankan ulang.
create table if not exists public.radar_push (
  owner uuid not null default auth.uid() references auth.users on delete cascade,
  endpoint text not null,
  sub jsonb not null,
  device text,
  created_at timestamptz not null default now(),
  primary key (owner, endpoint)
);
revoke all on public.radar_push from anon;
grant select, insert, update, delete on public.radar_push to authenticated;
alter table public.radar_push enable row level security;
drop policy if exists "pemilik saja" on public.radar_push;
create policy "pemilik saja" on public.radar_push for all to authenticated using (owner = auth.uid()) with check (owner = auth.uid());
