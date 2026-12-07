import { isSupabaseConfigured, supabase } from '../lib/supabase'

const LOCAL_STORAGE_PREFIX = 'vijjumusic_playback_state_v1'
const LEGACY_LOCAL_STORAGE_PREFIX = 'svaracloud_playback_state_v1'

function getLocalKey(userId) {
  return `${LOCAL_STORAGE_PREFIX}:${userId || 'guest'}`
}

function getLegacyLocalKey(userId) {
  return `${LEGACY_LOCAL_STORAGE_PREFIX}:${userId || 'guest'}`
}

export function saveLocalPlaybackFallback(userId, state) {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(
      getLocalKey(userId),
      JSON.stringify({
        currentSongId: state.currentSongId || null,
        positionSeconds: Math.max(0, Math.floor(state.positionSeconds || 0)),
        queueSongIds: Array.isArray(state.queueSongIds)
          ? state.queueSongIds
          : [],
        shuffle: Boolean(state.shuffle),
        repeatMode: state.repeatMode || 'all',
        updatedAt: state.updatedAt || new Date().toISOString(),
      }),
    )
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function loadLocalPlaybackFallback(userId) {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(getLocalKey(userId))
    if (raw) return JSON.parse(raw)

    // Safe migration from earlier SvaraCloud localStorage key
    const legacyRaw = window.localStorage.getItem(getLegacyLocalKey(userId))
    if (legacyRaw) {
      window.localStorage.setItem(getLocalKey(userId), legacyRaw)
      return JSON.parse(legacyRaw)
    }
    return null
  } catch {
    return null
  }
}

/**
 * Fetches the authenticated user's persisted playback_state from Supabase.
 */
export async function fetchPlaybackState(userId) {
  if (!isSupabaseConfigured || !supabase || !userId) return null

  const { data, error } = await supabase
    .from('playback_state')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle()

  if (error) {
    throw new Error(error.message || 'Failed to load playback state.')
  }

  if (!data) return null

  return {
    currentSongId: data.current_song_id || null,
    positionSeconds: Math.max(0, Number(data.position_seconds) || 0),
    queueSongIds: Array.isArray(data.queue_song_ids)
      ? data.queue_song_ids
      : [],
    shuffle: Boolean(data.shuffle),
    repeatMode: data.repeat_mode || 'all',
    updatedAt: data.updated_at || null,
  }
}

/**
 * Upserts the user's playback_state row in Supabase.
 */
export async function savePlaybackState(userId, payload) {
  if (!isSupabaseConfigured || !supabase || !userId) return null

  const row = {
    user_id: userId,
    current_song_id: payload.currentSongId || null,
    position_seconds: Math.max(0, Math.floor(payload.positionSeconds || 0)),
    queue_song_ids: Array.isArray(payload.queueSongIds)
      ? payload.queueSongIds
      : [],
    shuffle: Boolean(payload.shuffle),
    repeat_mode: payload.repeatMode || 'all',
  }

  const { data, error } = await supabase
    .from('playback_state')
    .upsert(row, { onConflict: 'user_id' })
    .select('updated_at')
    .single()

  if (error) {
    throw new Error(error.message || 'Failed to save playback state.')
  }

  return data?.updated_at || new Date().toISOString()
}
