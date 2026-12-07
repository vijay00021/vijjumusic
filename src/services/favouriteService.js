import { isSupabaseConfigured, supabase } from '../lib/supabase'

/**
 * Fetches liked song IDs ordered from newest to oldest.
 */
export async function fetchFavourites(userId) {
  if (!isSupabaseConfigured || !supabase || !userId) return []

  const { data, error } = await supabase
    .from('favourites')
    .select('song_id, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })

  if (error) {
    throw new Error(error.message || 'Failed to load liked songs.')
  }

  return (data || []).map((row) => row.song_id)
}

/**
 * Adds a song to favourites idempotently (unique constraint prevents duplicates).
 */
export async function addFavourite(userId, songId) {
  if (!isSupabaseConfigured || !supabase || !userId || !songId) return

  const { error } = await supabase
    .from('favourites')
    .upsert(
      { user_id: userId, song_id: songId },
      { onConflict: 'user_id,song_id', ignoreDuplicates: true },
    )

  if (error) {
    throw new Error(error.message || 'Failed to like song.')
  }
}

/**
 * Removes a song from favourites.
 */
export async function removeFavourite(userId, songId) {
  if (!isSupabaseConfigured || !supabase || !userId || !songId) return

  const { error } = await supabase
    .from('favourites')
    .delete()
    .eq('user_id', userId)
    .eq('song_id', songId)

  if (error) {
    throw new Error(error.message || 'Failed to remove liked song.')
  }
}
