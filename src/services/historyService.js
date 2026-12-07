import { isSupabaseConfigured, supabase } from '../lib/supabase'

/**
 * Fetches recent listening history events ordered newest first.
 */
export async function fetchListeningHistory(userId, { limit = 500 } = {}) {
  if (!isSupabaseConfigured || !supabase || !userId) return []

  const { data, error } = await supabase
    .from('listening_history')
    .select('id, song_id, played_at')
    .eq('user_id', userId)
    .order('played_at', { ascending: false })
    .limit(limit)

  if (error) {
    throw new Error(error.message || 'Failed to load listening history.')
  }

  return (data || []).map((row) => ({
    id: row.id,
    songId: row.song_id,
    playedAt: row.played_at,
  }))
}

/**
 * Records a meaningful play event in listening_history and increments play_count.
 */
export async function recordListeningEvent(userId, songId) {
  if (!isSupabaseConfigured || !supabase || !userId || !songId) return null

  const { data, error } = await supabase
    .from('listening_history')
    .insert({ user_id: userId, song_id: songId })
    .select('id, song_id, played_at')
    .single()

  if (error) {
    throw new Error(error.message || 'Failed to record listening activity.')
  }

  // Increment songs.play_count atomically via RPC, falling back safely if unavailable
  const { error: rpcError } = await supabase.rpc('increment_song_play_count', {
    target_song_id: songId,
  })

  if (rpcError) {
    const { data: songRow } = await supabase
      .from('songs')
      .select('play_count')
      .eq('id', songId)
      .eq('user_id', userId)
      .maybeSingle()

    if (songRow) {
      await supabase
        .from('songs')
        .update({ play_count: (songRow.play_count || 0) + 1 })
        .eq('id', songId)
        .eq('user_id', userId)
    }
  }

  return {
    id: data.id,
    songId: data.song_id,
    playedAt: data.played_at,
  }
}

/**
 * Clears all listening_history records owned by the user.
 */
export async function clearCloudListeningHistory(userId) {
  if (!isSupabaseConfigured || !supabase || !userId) return

  const { error } = await supabase
    .from('listening_history')
    .delete()
    .eq('user_id', userId)

  if (error) {
    throw new Error(error.message || 'Failed to clear listening history.')
  }
}
