import { useEffect } from 'react'
import { useLibraryStore } from '../store/useLibraryStore'
import { usePlayerStore } from '../store/usePlayerStore'

/**
 * Integrates the browser Media Session API for lock-screen metadata and
 * Bluetooth / headset / Control Center playback controls.
 */
export function useMediaSession() {
  const currentSongId = usePlayerStore((s) => s.currentSongId)
  const isPlaying = usePlayerStore((s) => s.isPlaying)
  const currentTime = usePlayerStore((s) => s.currentTime)
  const playerDuration = usePlayerStore((s) => s.duration)
  const songs = useLibraryStore((s) => s.songs)

  const song = songs.find((s) => s.id === currentSongId) || null
  const totalDuration = playerDuration || song?.duration || 0

  // 1. Update lock-screen track metadata
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) {
      return
    }

    if (!song) {
      navigator.mediaSession.metadata = null
      navigator.mediaSession.playbackState = 'none'
      return
    }

    const artwork = song.artworkUrl
      ? [{ src: song.artworkUrl, sizes: '512x512', type: 'image/jpeg' }]
      : [{ src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml' }]

    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: song.title || 'Unknown Track',
        artist: song.artist || 'Unknown Artist',
        album: song.album || 'VijjuMusic',
        artwork,
      })
    } catch {
      // Ignore unsupported MediaMetadata shapes
    }
  }, [song])

  // 2. Update playbackState
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) {
      return
    }
    if (!song) {
      navigator.mediaSession.playbackState = 'none'
      return
    }
    navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused'
  }, [song, isPlaying])

  // 3. Update position state safely
  useEffect(() => {
    if (
      typeof navigator === 'undefined' ||
      !('mediaSession' in navigator) ||
      typeof navigator.mediaSession.setPositionState !== 'function'
    ) {
      return
    }

    if (!song || !Number.isFinite(totalDuration) || totalDuration <= 0) {
      return
    }

    const safePosition = Math.max(0, Math.min(currentTime || 0, totalDuration))
    try {
      navigator.mediaSession.setPositionState({
        duration: totalDuration,
        playbackRate: 1,
        position: safePosition,
      })
    } catch {
      // Guarded against transient metadata mismatch
    }
  }, [song, currentTime, totalDuration])

  // 4. Register lock-screen & Bluetooth action handlers
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) {
      return undefined
    }

    const ms = navigator.mediaSession
    const actions = [
      [
        'play',
        () => {
          const store = usePlayerStore.getState()
          if (store.currentSongId && !store.isPlaying) {
            store.togglePlay()
          }
        },
      ],
      [
        'pause',
        () => {
          const store = usePlayerStore.getState()
          if (store.isPlaying) {
            store.togglePlay()
          }
        },
      ],
      ['previoustrack', () => usePlayerStore.getState().prevSong()],
      ['nexttrack', () => usePlayerStore.getState().nextSong()],
      [
        'seekto',
        (details) => {
          if (Number.isFinite(details?.seekTime)) {
            usePlayerStore.getState().seekTo(details.seekTime)
          }
        },
      ],
      [
        'seekbackward',
        (details) => {
          const store = usePlayerStore.getState()
          const offset = details?.seekOffset || 10
          store.seekTo(Math.max(0, store.currentTime - offset))
        },
      ],
      [
        'seekforward',
        (details) => {
          const store = usePlayerStore.getState()
          const offset = details?.seekOffset || 10
          store.seekTo(store.currentTime + offset)
        },
      ],
    ]

    for (const [action, handler] of actions) {
      try {
        ms.setActionHandler(action, handler)
      } catch {
        // Skip actions not supported by the active browser
      }
    }

    return () => {
      for (const [action] of actions) {
        try {
          ms.setActionHandler(action, null)
        } catch {
          // Ignore cleanup errors
        }
      }
    }
  }, [])
}
