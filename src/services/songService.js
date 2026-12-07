import { isSupabaseConfigured, supabase } from '../lib/supabase'
import {
  getSignedStorageUrl,
  getSignedStorageUrlsBatch,
  removeStorageFiles,
  uploadFileWithProgress,
} from './storageService'

export const MAX_MP3_FILE_BYTES = 50 * 1024 * 1024 // 50 MB Supabase Free Tier cap

export function validateMp3File(file) {
  if (!file) return 'No file provided.'
  const lowerName = (file.name || '').toLowerCase()
  const isMp3Type =
    file.type === 'audio/mpeg' ||
    file.type === 'audio/mp3' ||
    lowerName.endsWith('.mp3')

  if (!isMp3Type) {
    return 'Only MP3 audio files (.mp3) are supported.'
  }
  if (file.size <= 0) {
    return 'This audio file appears to be empty.'
  }
  if (file.size > MAX_MP3_FILE_BYTES) {
    return 'File exceeds the 50 MB Supabase Free Tier single-file limit.'
  }
  return null
}

function mapSongRow(row, artworkUrl = null) {
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    artist: row.artist || 'Unknown Artist',
    album: row.album || 'Singles',
    year: row.release_year || null,
    duration: row.duration_seconds || 0,
    storagePath: row.storage_path,
    artworkPath: row.artwork_path || null,
    artworkUrl,
    fileSize: row.file_size || 0,
    fileHash: row.file_hash,
    mimeType: row.mime_type || 'audio/mpeg',
    lyrics: row.lyrics_lrc || '',
    playCount: row.play_count || 0,
    createdAt: row.created_at,
  }
}

/**
 * Fetches all owner songs from PostgreSQL and batch-signs artwork URLs.
 */
export async function fetchUserSongs(userId) {
  if (!isSupabaseConfigured || !supabase || !userId) return []

  const { data, error } = await supabase
    .from('songs')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })

  if (error) {
    throw new Error(error.message || 'Failed to load songs from library.')
  }

  const rows = data || []
  const artworkPaths = rows.map((r) => r.artwork_path).filter(Boolean)
  const artworkUrls = await getSignedStorageUrlsBatch('artwork', artworkPaths)

  return rows.map((row) =>
    mapSongRow(
      row,
      row.artwork_path ? artworkUrls.get(row.artwork_path) || null : null,
    ),
  )
}

/**
 * Checks which SHA-256 hashes already exist in the owner's library.
 */
export async function findDuplicateSongHashes(userId, hashes) {
  const matches = new Map()
  const uniqueHashes = Array.from(new Set((hashes || []).filter(Boolean)))
  if (!isSupabaseConfigured || !supabase || !userId || uniqueHashes.length === 0) {
    return matches
  }

  const { data, error } = await supabase
    .from('songs')
    .select('id, title, file_hash')
    .eq('user_id', userId)
    .in('file_hash', uniqueHashes)

  if (error) {
    throw new Error(error.message || 'Failed to check for duplicate tracks.')
  }

  for (const row of data || []) {
    matches.set(row.file_hash, row)
  }
  return matches
}

/**
 * Uploads an MP3 + optional compressed cover art to private Storage buckets,
 * inserts the PostgreSQL song row, and cleans up partial files on any failure.
 */
export async function uploadSongTrack({
  userId,
  file,
  metadata,
  artworkBlob,
  fileHash,
  onProgress,
}) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase is not configured.')
  }
  if (!userId) {
    throw new Error('You must be signed in to upload music.')
  }

  const validationError = validateMp3File(file)
  if (validationError) {
    throw new Error(validationError)
  }

  const existing = await findDuplicateSongHashes(userId, [fileHash])
  if (existing.has(fileHash)) {
    const dup = existing.get(fileHash)
    throw new Error(`Duplicate track already in library: "${dup.title}"`)
  }

  const trackUuid = crypto.randomUUID()
  const storagePath = `${userId}/${trackUuid}.mp3`
  const artworkPath = artworkBlob ? `${userId}/${trackUuid}.jpg` : null

  let uploadedAudio = false
  let uploadedArtwork = false

  try {
    onProgress?.({ stage: 'Uploading MP3...', percent: 5 })

    await uploadFileWithProgress('songs', storagePath, file, {
      contentType: 'audio/mpeg',
      onProgress: (pct) => {
        const scaled = Math.max(5, Math.min(82, Math.round(5 + pct * 0.77)))
        onProgress?.({ stage: 'Uploading MP3...', percent: scaled })
      },
    })
    uploadedAudio = true

    if (artworkBlob && artworkPath) {
      onProgress?.({ stage: 'Uploading cover art...', percent: 85 })
      await uploadFileWithProgress('artwork', artworkPath, artworkBlob, {
        contentType: 'image/jpeg',
        onProgress: (pct) => {
          const scaled = Math.min(94, Math.round(85 + pct * 0.09))
          onProgress?.({ stage: 'Uploading cover art...', percent: scaled })
        },
      })
      uploadedArtwork = true
    }

    onProgress?.({ stage: 'Saving metadata...', percent: 96 })

    const parsedYear = Number.parseInt(metadata.year, 10)
    const releaseYear =
      Number.isInteger(parsedYear) && parsedYear >= 1900 && parsedYear <= 2100
        ? parsedYear
        : null

    const insertPayload = {
      user_id: userId,
      title: metadata.title?.trim() || file.name.replace(/\.mp3$/i, ''),
      artist: metadata.artist?.trim() || 'Unknown Artist',
      album: metadata.album?.trim() || 'Singles',
      release_year: releaseYear,
      duration_seconds: Math.max(0, Math.round(metadata.duration || 0)),
      storage_path: storagePath,
      artwork_path: artworkPath,
      file_size: file.size,
      file_hash: fileHash,
      mime_type: 'audio/mpeg',
    }

    const { data: inserted, error: insertError } = await supabase
      .from('songs')
      .insert(insertPayload)
      .select()
      .single()

    if (insertError) {
      if (insertError.code === '23505') {
        throw new Error('This exact audio file is already in your library.')
      }
      throw new Error(insertError.message || 'Failed to save song metadata.')
    }

    const signedArtworkUrl = inserted.artwork_path
      ? await getSignedStorageUrl('artwork', inserted.artwork_path).catch(
          () => null,
        )
      : null

    onProgress?.({ stage: 'Uploaded', percent: 100 })
    return mapSongRow(inserted, signedArtworkUrl)
  } catch (err) {
    // Clean up any partial storage files so no orphans are left behind
    if (uploadedAudio) {
      await removeStorageFiles('songs', [storagePath]).catch(() => {})
    }
    if (uploadedArtwork && artworkPath) {
      await removeStorageFiles('artwork', [artworkPath]).catch(() => {})
    }
    throw err
  }
}

/**
 * Deletes a song's PostgreSQL row and its associated private storage objects.
 */
export async function deleteSongTrack(song) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase is not configured.')
  }
  if (!song?.id) {
    throw new Error('Invalid song selected for deletion.')
  }

  const { error } = await supabase
    .from('songs')
    .delete()
    .eq('id', song.id)
    .eq('user_id', song.userId)

  if (error) {
    throw new Error(error.message || 'Failed to delete song metadata.')
  }

  // Remove associated private storage objects after DB deletion succeeds
  await Promise.allSettled([
    song.storagePath ? removeStorageFiles('songs', [song.storagePath]) : null,
    song.artworkPath
      ? removeStorageFiles('artwork', [song.artworkPath])
      : null,
  ])
}
