import { useEffect } from 'react'
import {
  audioController,
  syncMediaSessionPlaybackState,
  syncMediaSessionPosition,
} from '../lib/audioController'
import {
  buildMediaArtworkList,
  registerMediaSessionHandlers,
} from '../lib/mediaSessionHandlers'
import { useLibraryStore } from '../store/useLibraryStore'
import { usePlayerStore } from '../store/usePlayerStore'

/**
 * Integrates the browser Media Session API for lock-screen metadata and
 * Bluetooth / headset / Control Center playback controls.
 */
export function useMediaSession() {
  const currentSongId = usePlayerStore((s) => s.currentSongId)
  const isPlaying = usePlayerStore((s) => s.isPlaying)
  const playerDuration = usePlayerStore((s) => s.duration)
  const songs = useLibraryStore((s) => s.songs)

  const song = songs.find((s) => s.id === currentSongId) || null
  const songId = song?.id || null
  const songTitle = song?.title || ''
  const songArtist = song?.artist || ''
  const songAlbum = song?.album || ''
  const songArtworkUrl = song?.artworkUrl || ''
  const songDuration = song?.duration || 0
  const totalDuration = playerDuration || songDuration || 0

  // 1. Update lock-screen track metadata only when visible track fields change
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) {
      return
    }

    if (!songId) {
      navigator.mediaSession.metadata = null
      syncMediaSessionPlaybackState(false, false)
      return
    }

    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: songTitle || 'Unknown Track',
        artist: songArtist || 'Unknown Artist',
        album: songAlbum || 'VijjuMusic',
        artwork: buildMediaArtworkList(songArtworkUrl),
      })
    } catch {
      // Ignore unsupported MediaMetadata shapes
    }
  }, [songId, songTitle, songArtist, songAlbum, songArtworkUrl])

  // 2. Keep playbackState synchronized with active song & play status
  useEffect(() => {
    syncMediaSessionPlaybackState(isPlaying, Boolean(songId))
  }, [songId, isPlaying])

  // 3. Sync position state on track/duration change or play/pause transition
  useEffect(() => {
    if (!songId || !Number.isFinite(totalDuration) || totalDuration <= 0) {
      return
    }
    syncMediaSessionPosition(
      totalDuration,
      usePlayerStore.getState().currentTime || 0,
    )
  }, [songId, totalDuration, isPlaying])

  // 4. Register lock-screen & Bluetooth action handlers once without stale closures
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) {
      return undefined
    }
    return registerMediaSessionHandlers(
      navigator.mediaSession,
      audioController,
      () => usePlayerStore.getState(),
    )
  }, [])
}
