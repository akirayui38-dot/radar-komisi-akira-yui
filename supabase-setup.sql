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

-- Form review klien (review/index.html). Aman dijalankan ulang.
-- Pengunjung tanpa login hanya boleh MENGIRIM review (status selalu 'pending'), tidak bisa membaca.
-- Pemilik yang login bisa membaca, menyetujui (approved) atau menyembunyikan (hidden).
create table if not exists public.client_reviews (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  name text not null check (char_length(name) between 1 and 60),
  country text check (country is null or char_length(country) <= 60),
  order_type text not null check (char_length(order_type) between 1 and 60),
  order_ref text check (order_ref is null or char_length(order_ref) <= 120),
  rating smallint not null check (rating between 1 and 5),
  comment text not null check (char_length(comment) between 5 and 1500),
  status text not null default 'pending' check (status in ('pending', 'approved', 'hidden'))
);
revoke all on public.client_reviews from anon;
grant insert (name, country, order_type, order_ref, rating, comment) on public.client_reviews to anon;
grant select, update, delete on public.client_reviews to authenticated;
alter table public.client_reviews enable row level security;
drop policy if exists "kirim review" on public.client_reviews;
drop policy if exists "pemilik kelola review" on public.client_reviews;
create policy "kirim review" on public.client_reviews for insert to anon with check (status = 'pending');
create policy "pemilik kelola review" on public.client_reviews for all to authenticated using (true) with check (true);

-- Upload folder WIP dari dashboard (versi 3.31). Aman dijalankan ulang.
-- File disimpan di bucket privat: hanya akun pemilik yang bisa mengunggah, melihat, dan menghapus.
create table if not exists public.wip_files (
  id bigint generated always as identity primary key,
  owner uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  name text not null check (char_length(name) between 1 and 60),
  step text not null check (char_length(step) between 1 and 40),
  kind text not null check (kind in ('image', 'video')),
  path text not null unique,
  cover text
);
revoke all on public.wip_files from anon;
grant select, insert, update, delete on public.wip_files to authenticated;
-- Versi 3.32: file bisa masuk folder WIP atau folder jasa (vtuber, pngtuber, pfp, chibi, anime, stream).
alter table public.wip_files add column if not exists folder text not null default 'wip' check (char_length(folder) between 1 and 20);
alter table public.wip_files add column if not exists client_order boolean not null default false;
alter table public.wip_files enable row level security;
drop policy if exists "pemilik saja" on public.wip_files;
create policy "pemilik saja" on public.wip_files for all to authenticated using (owner = auth.uid()) with check (owner = auth.uid());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('wip', 'wip', false, 52428800, array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/webm', 'video/quicktime'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "wip pemilik saja" on storage.objects;
create policy "wip pemilik saja" on storage.objects for all to authenticated
  using (bucket_id = 'wip' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'wip' and (storage.foldername(name))[1] = auth.uid()::text);

-- Link konten planning di halaman Planning (versi 3.34). Aman dijalankan ulang. Hanya akun pemilik yang bisa melihat dan mengubah.
create table if not exists public.content_links (
  id bigint generated always as identity primary key,
  owner uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  person text not null check (char_length(person) between 1 and 30),
  platform text not null check (char_length(platform) between 1 and 30),
  title text check (title is null or char_length(title) <= 80),
  url text not null check (url ~* '^https?://' and char_length(url) <= 2100)
);
revoke all on public.content_links from anon;
grant select, insert, update, delete on public.content_links to authenticated;
alter table public.content_links enable row level security;
drop policy if exists "pemilik saja" on public.content_links;
create policy "pemilik saja" on public.content_links for all to authenticated using (owner = auth.uid()) with check (owner = auth.uid());
