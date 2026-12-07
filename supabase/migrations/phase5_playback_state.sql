-- =============================================================================
-- SvaraCloud Phase 5 Migration / Verification Script
-- Verifies authenticated role permissions and ensures playback_state rows exist
-- for any owner accounts created prior to schema trigger setup.
-- =============================================================================

grant select, insert, update, delete on public.playback_state to authenticated;

insert into public.playback_state (user_id)
select id
from auth.users
on conflict (user_id) do nothing;
