-- =============================================================================
-- SvaraCloud Phase 6 Migration: Table Privileges, RLS Verification & Play RPC
-- Safe & idempotent: never drops tables, never deletes songs, never disables RLS,
-- and keeps all private Storage buckets private.
-- Execute in Supabase Dashboard -> SQL Editor.
-- =============================================================================

-- 1. Ensure authenticated role can access public schema
grant usage on schema public to authenticated;

-- 2. Grant only required table privileges to authenticated role
grant select, insert, update on table public.profiles to authenticated;
grant select, insert, update, delete on table public.songs to authenticated;
grant select, insert, delete on table public.favourites to authenticated;
grant select, insert, update, delete on table public.playlists to authenticated;
grant select, insert, update, delete on table public.playlist_songs to authenticated;
grant select, insert, delete on table public.listening_history to authenticated;
grant select, insert, update, delete on table public.playback_state to authenticated;

-- 3. Ensure RLS remains enabled on all user-owned tables
alter table public.profiles enable row level security;
alter table public.songs enable row level security;
alter table public.favourites enable row level security;
alter table public.playlists enable row level security;
alter table public.playlist_songs enable row level security;
alter table public.listening_history enable row level security;
alter table public.playback_state enable row level security;

-- 4. Atomic play_count increment helper (SECURITY INVOKER respects songs RLS)
create or replace function public.increment_song_play_count(target_song_id uuid)
returns void
language plpgsql
security invoker
set search_path = public
as $$
begin
  update public.songs
  set play_count = play_count + 1
  where id = target_song_id
    and user_id = (select auth.uid());
end;
$$;

grant execute on function public.increment_song_play_count(uuid) to authenticated;

-- 5. Verify helpful indexes exist for history & playlist ordering
create index if not exists idx_listening_history_user_played_at
  on public.listening_history (user_id, played_at desc);

create index if not exists idx_playlist_songs_order
  on public.playlist_songs (playlist_id, position asc);

create index if not exists idx_favourites_user_created_at
  on public.favourites (user_id, created_at desc);
