import { isSupabaseConfigured, supabase } from '../lib/supabase'
import { compressImageBlob } from './metadataService'
import {
  getSignedStorageUrl,
  getSignedStorageUrlsBatch,
  removeStorageFiles,
  uploadFileWithProgress,
} from './storageService'

const MAX_ARTWORK_BYTES = 5 * 1024 * 1024 // 5 MB artwork bucket limit
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']

function mapPlaylistRow(row, songIds = [], artworkUrl = null) {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    description: row.description || '',
    artworkPath: row.artwork_path || null,
    artworkUrl,
    songIds,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

/**
 * Fetches all owner playlists and their ordered song IDs, batch-signing artwork URLs.
 */
export async function fetchPlaylistsWithSongs(userId) {
  if (!isSupabaseConfigured || !supabase || !userId) return []

  const [playlistsRes, entriesRes] = await Promise.all([
    supabase
      .from('playlists')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false }),
    supabase
      .from('playlist_songs')
      .select('playlist_id, song_id, position')
      .eq('user_id', userId)
      .order('position', { ascending: true }),
  ])

  if (playlistsRes.error) {
    throw new Error(playlistsRes.error.message || 'Failed to load playlists.')
  }
  if (entriesRes.error) {
    throw new Error(
      entriesRes.error.message || 'Failed to load playlist tracks.',
    )
  }

  const rows = playlistsRes.data || []
  const songsByPlaylist = new Map()
  for (const entry of entriesRes.data || []) {
    if (!songsByPlaylist.has(entry.playlist_id)) {
      songsByPlaylist.set(entry.playlist_id, [])
    }
    songsByPlaylist.get(entry.playlist_id).push(entry.song_id)
  }

  const artworkPaths = rows.map((r) => r.artwork_path).filter(Boolean)
  const artworkUrls = await getSignedStorageUrlsBatch('artwork', artworkPaths)

  return rows.map((row) =>
    mapPlaylistRow(
      row,
      songsByPlaylist.get(row.id) || [],
      row.artwork_path ? artworkUrls.get(row.artwork_path) || null : null,
    ),
  )
}

export async function createCloudPlaylist({ userId, name, description = '' }) {
  if (!isSupabaseConfigured || !supabase || !userId) {
    throw new Error('Authentication required.')
  }

  const trimmedName = name.trim()
  if (!trimmedName) throw new Error('Playlist name is required.')

  const { data, error } = await supabase
    .from('playlists')
    .insert({
      user_id: userId,
      name: trimmedName,
      description: description.trim(),
    })
    .select()
    .single()

  if (error) {
    throw new Error(error.message || 'Failed to create playlist.')
  }

  return mapPlaylistRow(data, [], null)
}

export async function updateCloudPlaylist({
  userId,
  playlistId,
  name,
  description,
}) {
  if (!isSupabaseConfigured || !supabase || !userId) {
    throw new Error('Authentication required.')
  }

  const updates = {}
  if (typeof name === 'string' && name.trim()) updates.name = name.trim()
  if (typeof description === 'string') updates.description = description.trim()

  const { data, error } = await supabase
    .from('playlists')
    .update(updates)
    .eq('id', playlistId)
    .eq('user_id', userId)
    .select()
    .single()

  if (error) {
    throw new Error(error.message || 'Failed to update playlist.')
  }

  return data
}

/**
 * Compresses and uploads custom playlist cover artwork to the private artwork bucket.
 */
export async function uploadPlaylistArtwork({
  userId,
  playlistId,
  file,
  previousArtworkPath,
}) {
  if (!isSupabaseConfigured || !supabase || !userId) {
    throw new Error('Authentication required.')
  }
  if (!file) throw new Error('Please choose an image file.')
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    throw new Error('Only JPEG, PNG, or WebP images are supported.')
  }
  if (file.size > MAX_ARTWORK_BYTES) {
    throw new Error('Playlist artwork must be under 5 MB.')
  }

  const compressed = await compressImageBlob(file, 600)
  const artworkPath = `${userId}/playlists/${playlistId}-${crypto.randomUUID()}.jpg`
  let uploaded = false

  try {
    await uploadFileWithProgress('artwork', artworkPath, compressed, {
      contentType: 'image/jpeg',
    })
    uploaded = true

    const { error } = await supabase
      .from('playlists')
      .update({ artwork_path: artworkPath })
      .eq('id', playlistId)
      .eq('user_id', userId)

    if (error) {
      throw new Error(error.message || 'Failed to save playlist artwork.')
    }

    if (previousArtworkPath && previousArtworkPath !== artworkPath) {
      await removeStorageFiles('artwork', [previousArtworkPath]).catch(() => {})
    }

    const artworkUrl = await getSignedStorageUrl('artwork', artworkPath)
    return { artworkPath, artworkUrl }
  } catch (err) {
    if (uploaded) {
      await removeStorageFiles('artwork', [artworkPath]).catch(() => {})
    }
    throw err
  }
}

export async function deleteCloudPlaylist({ userId, playlist }) {
  if (!isSupabaseConfigured || !supabase || !userId || !playlist?.id) return

  const { error } = await supabase
    .from('playlists')
    .delete()
    .eq('id', playlist.id)
    .eq('user_id', userId)

  if (error) {
    throw new Error(error.message || 'Failed to delete playlist.')
  }

  if (playlist.artworkPath) {
    await removeStorageFiles('artwork', [playlist.artworkPath]).catch(() => {})
  }
}

export async function addSongsToCloudPlaylist({
  userId,
  playlistId,
  songIdsToAdd,
  existingSongIds,
}) {
  if (!isSupabaseConfigured || !supabase || !userId) return []

  const existingSet = new Set(existingSongIds || [])
  const uniqueNew = Array.from(new Set(songIdsToAdd || [])).filter(
    (id) => id && !existingSet.has(id),
  )
  if (uniqueNew.length === 0) return []

  const startPos = (existingSongIds || []).length
  const rows = uniqueNew.map((songId, idx) => ({
    playlist_id: playlistId,
    song_id: songId,
    user_id: userId,
    position: startPos + idx,
  }))

  const { error } = await supabase
    .from('playlist_songs')
    .upsert(rows, { onConflict: 'playlist_id,song_id', ignoreDuplicates: true })

  if (error) {
    throw new Error(error.message || 'Failed to add songs to playlist.')
  }

  return uniqueNew
}

export async function removeSongFromCloudPlaylist({
  userId,
  playlistId,
  songId,
  remainingOrderedSongIds,
}) {
  if (!isSupabaseConfigured || !supabase || !userId) return

  const { error } = await supabase
    .from('playlist_songs')
    .delete()
    .eq('playlist_id', playlistId)
    .eq('song_id', songId)
    .eq('user_id', userId)

  if (error) {
    throw new Error(error.message || 'Failed to remove song from playlist.')
  }

  if (remainingOrderedSongIds.length > 0) {
    await reorderCloudPlaylistSongs({
      userId,
      playlistId,
      orderedSongIds: remainingOrderedSongIds,
    }).catch(() => {})
  }
}

export async function reorderCloudPlaylistSongs({
  userId,
  playlistId,
  orderedSongIds,
}) {
  if (!isSupabaseConfigured || !supabase || !userId) return
  if (!Array.isArray(orderedSongIds) || orderedSongIds.length === 0) return

  const rows = orderedSongIds.map((songId, index) => ({
    playlist_id: playlistId,
    song_id: songId,
    user_id: userId,
    position: index,
  }))

  const { error } = await supabase
    .from('playlist_songs')
    .upsert(rows, { onConflict: 'playlist_id,song_id' })

  if (error) {
    throw new Error(error.message || 'Failed to reorder playlist tracks.')
  }
}
