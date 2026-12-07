-- =============================================================================
-- SvaraCloud: Personal Ad-Free Cloud Music Player
-- Complete Supabase PostgreSQL Schema, Indexes, RLS Policies & Private Buckets
-- Execute this entire script in the Supabase Dashboard -> SQL Editor.
-- =============================================================================

-- 1. Extensions
create extension if not exists pgcrypto;
create extension if not exists pg_trgm;

-- 2. Updated-at trigger helper
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- =============================================================================
-- 3. Tables
-- =============================================================================

-- 3.1 Profiles (1:1 with auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Owner',
  accent_color text not null default 'emerald',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3.2 Songs (Private user-owned tracks)
create table if not exists public.songs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  artist text not null default 'Unknown Artist',
  album text not null default 'Singles',
  release_year integer check (release_year is null or (release_year >= 1900 and release_year <= 2100)),
  duration_seconds integer not null default 0 check (duration_seconds >= 0),
  storage_path text not null unique,
  artwork_path text,
  file_size bigint not null default 0 check (file_size >= 0),
  file_hash text not null,
  mime_type text not null default 'audio/mpeg',
  lyrics_lrc text,
  play_count integer not null default 0 check (play_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint songs_user_file_hash_unique unique (user_id, file_hash)
);

-- 3.3 Playlists
create table if not exists public.playlists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  description text not null default '',
  artwork_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3.4 Playlist Songs (Ordered join table)
create table if not exists public.playlist_songs (
  id uuid primary key default gen_random_uuid(),
  playlist_id uuid not null references public.playlists(id) on delete cascade,
  song_id uuid not null references public.songs(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  position integer not null default 0 check (position >= 0),
  added_at timestamptz not null default now(),
  constraint playlist_songs_unique_entry unique (playlist_id, song_id)
);

-- 3.5 Favourites (Liked Songs)
create table if not exists public.favourites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  song_id uuid not null references public.songs(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint favourites_user_song_unique unique (user_id, song_id)
);

-- 3.6 Listening History
create table if not exists public.listening_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  song_id uuid not null references public.songs(id) on delete cascade,
  played_at timestamptz not null default now()
);

-- 3.7 Playback State (Resume position & queue across devices)
create table if not exists public.playback_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  current_song_id uuid references public.songs(id) on delete set null,
  position_seconds integer not null default 0 check (position_seconds >= 0),
  queue_song_ids uuid[] not null default '{}',
  shuffle boolean not null default false,
  repeat_mode text not null default 'all' check (repeat_mode in ('off', 'all', 'one')),
  updated_at timestamptz not null default now()
);

-- =============================================================================
-- 4. Indexes (Optimized for Unicode/Telugu search & sorting)
-- =============================================================================

create index if not exists idx_songs_user_created_at
  on public.songs (user_id, created_at desc);

create index if not exists idx_songs_title_trgm
  on public.songs using gin (title gin_trgm_ops);

create index if not exists idx_songs_artist_trgm
  on public.songs using gin (artist gin_trgm_ops);

create index if not exists idx_songs_album_trgm
  on public.songs using gin (album gin_trgm_ops);

create index if not exists idx_playlists_user_created_at
  on public.playlists (user_id, created_at desc);

create index if not exists idx_playlist_songs_order
  on public.playlist_songs (playlist_id, position asc);

create index if not exists idx_favourites_user_created_at
  on public.favourites (user_id, created_at desc);

create index if not exists idx_listening_history_user_played_at
  on public.listening_history (user_id, played_at desc);

-- =============================================================================
-- 5. Triggers
-- =============================================================================

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_songs_updated_at on public.songs;
create trigger trg_songs_updated_at
  before update on public.songs
  for each row execute function public.set_updated_at();

drop trigger if exists trg_playlists_updated_at on public.playlists;
create trigger trg_playlists_updated_at
  before update on public.playlists
  for each row execute function public.set_updated_at();

drop trigger if exists trg_playback_state_updated_at on public.playback_state;
create trigger trg_playback_state_updated_at
  before update on public.playback_state
  for each row execute function public.set_updated_at();

-- Automatically provision profile & playback_state when owner user is created
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;

  insert into public.playback_state (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- =============================================================================
-- 6. Row Level Security (RLS) Policies
-- =============================================================================

alter table public.profiles enable row level security;
alter table public.songs enable row level security;
alter table public.playlists enable row level security;
alter table public.playlist_songs enable row level security;
alter table public.favourites enable row level security;
alter table public.listening_history enable row level security;
alter table public.playback_state enable row level security;

-- Profiles
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select using ((select auth.uid()) = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
  for insert with check ((select auth.uid()) = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- Songs
drop policy if exists "songs_all_own" on public.songs;
create policy "songs_all_own" on public.songs
  for all
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Playlists
drop policy if exists "playlists_all_own" on public.playlists;
create policy "playlists_all_own" on public.playlists
  for all
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Playlist Songs (verify ownership of row, playlist, and song)
drop policy if exists "playlist_songs_all_own" on public.playlist_songs;
create policy "playlist_songs_all_own" on public.playlist_songs
  for all
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.playlists p
      where p.id = playlist_id and p.user_id = (select auth.uid())
    )
    and exists (
      select 1 from public.songs s
      where s.id = song_id and s.user_id = (select auth.uid())
    )
  );

-- Favourites
drop policy if exists "favourites_all_own" on public.favourites;
create policy "favourites_all_own" on public.favourites
  for all
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.songs s
      where s.id = song_id and s.user_id = (select auth.uid())
    )
  );

-- Listening History
drop policy if exists "listening_history_all_own" on public.listening_history;
create policy "listening_history_all_own" on public.listening_history
  for all
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.songs s
      where s.id = song_id and s.user_id = (select auth.uid())
    )
  );

-- Playback State
drop policy if exists "playback_state_all_own" on public.playback_state;
create policy "playback_state_all_own" on public.playback_state
  for all
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- =============================================================================
-- 7. Private Storage Buckets & Storage Object RLS
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'songs',
  'songs',
  false,
  52428800, -- 50 MB max (Supabase Free Plan cap)
  array['audio/mpeg', 'audio/mp3']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'artwork',
  'artwork',
  false,
  5242880, -- 5 MB max for compressed album/playlist covers
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Storage RLS: users can only access paths prefixed with their own user UUID:
-- e.g. "<auth.uid()>/<filename>.mp3"
drop policy if exists "storage_read_own" on storage.objects;
create policy "storage_read_own" on storage.objects
  for select
  using (
    bucket_id in ('songs', 'artwork')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "storage_insert_own" on storage.objects;
create policy "storage_insert_own" on storage.objects
  for insert
  with check (
    bucket_id in ('songs', 'artwork')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "storage_update_own" on storage.objects;
create policy "storage_update_own" on storage.objects
  for update
  using (
    bucket_id in ('songs', 'artwork')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id in ('songs', 'artwork')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "storage_delete_own" on storage.objects;
create policy "storage_delete_own" on storage.objects
  for delete
  using (
    bucket_id in ('songs', 'artwork')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
