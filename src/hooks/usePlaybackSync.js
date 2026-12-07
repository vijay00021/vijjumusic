import { useCallback, useEffect, useRef } from 'react'
import { isSupabaseConfigured } from '../lib/supabase'
import {
  fetchPlaybackState,
  saveLocalPlaybackFallback,
  savePlaybackState,
} from '../services/playbackStateService'
import { useAuthStore } from '../store/useAuthStore'
import { useLibraryStore } from '../store/useLibraryStore'
import { usePlayerStore } from '../store/usePlayerStore'
import { useUiStore } from '../store/useUiStore'

const ACTIVE_PLAYBACK_SYNC_MS = 5000
const IDLE_DEBOUNCE_MS = 600

/**
 * Coordinates throttled/debounced playback_state persistence to Supabase,
 * local offline fallback, cross-device conflict checks, and the Sleep Timer.
 */
export function usePlaybackSync() {
  const userId = useAuthStore((s) => s.user?.id || null)
  const hasHydratedPlayback = usePlayerStore((s) => s.hasHydratedPlayback)
  const currentSongId = usePlayerStore((s) => s.currentSongId)
  const isPlaying = usePlayerStore((s) => s.isPlaying)
  const queueRevision = usePlayerStore((s) => s.queueRevision)
  const shuffle = usePlayerStore((s) => s.shuffle)
  const repeatMode = usePlayerStore((s) => s.repeatMode)
  const sleepTimerMode = useUiStore((s) => s.sleepTimerMode)

  const lastSavedAtRef = useRef(0)

  const persistSnapshot = useCallback(async () => {
    const player = usePlayerStore.getState()
    if (!player.hasHydratedPlayback) return

    const payload = {
      currentSongId: player.currentSongId,
      positionSeconds: player.currentTime,
      queueSongIds: player.queueIds,
      shuffle: player.shuffle,
      repeatMode: player.repeatMode,
    }

    saveLocalPlaybackFallback(userId, payload)

    if (!isSupabaseConfigured || !userId) return
    try {
      const updatedAt = await savePlaybackState(userId, payload)
      lastSavedAtRef.current = Date.now()
      usePlayerStore.getState().markServerSynced(updatedAt)
    } catch {
      // Keep local fallback intact on transient network failure
    }
  }, [userId])

  // 1. Debounced sync on track, pause, queue, shuffle, or repeat changes
  useEffect(() => {
    if (!hasHydratedPlayback) return undefined
    const timer = window.setTimeout(() => {
      persistSnapshot()
    }, IDLE_DEBOUNCE_MS)
    return () => window.clearTimeout(timer)
  }, [
    hasHydratedPlayback,
    currentSongId,
    isPlaying,
    queueRevision,
    shuffle,
    repeatMode,
    persistSnapshot,
  ])

  // 2. Throttled periodic position sync while playing
  useEffect(() => {
    if (!hasHydratedPlayback || !isPlaying) return undefined
    const interval = window.setInterval(() => {
      if (Date.now() - lastSavedAtRef.current >= ACTIVE_PLAYBACK_SYNC_MS - 250) {
        persistSnapshot()
      }
    }, ACTIVE_PLAYBACK_SYNC_MS)
    return () => window.clearInterval(interval)
  }, [hasHydratedPlayback, isPlaying, persistSnapshot])

  // 3. Flush on background/close & check newer remote state when returning idle
  useEffect(() => {
    const handleVisibility = async () => {
      if (document.visibilityState === 'hidden') {
        persistSnapshot()
        return
      }

      if (
        document.visibilityState === 'visible' &&
        isSupabaseConfigured &&
        userId
      ) {
        const player = usePlayerStore.getState()
        const songs = useLibraryStore.getState().songs
        if (!player.hasHydratedPlayback || player.isPlaying || songs.length === 0) {
          return
        }

        try {
          const remote = await fetchPlaybackState(userId)
          if (!remote?.updatedAt) return
          const remoteMs = new Date(remote.updatedAt).getTime()
          if (
            remote.updatedAt !== player.lastServerUpdatedAt &&
            remoteMs > player.lastLocalInteractionAt
          ) {
            player.hydratePlaybackState(remote, songs, {
              serverUpdatedAt: remote.updatedAt,
            })
          }
        } catch {
          // Ignore transient visibility sync check errors
        }
      }
    }

    const handlePageHide = () => {
      persistSnapshot()
    }

    document.addEventListener('visibilitychange', handleVisibility)
    window.addEventListener('pagehide', handlePageHide)
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility)
      window.removeEventListener('pagehide', handlePageHide)
    }
  }, [userId, persistSnapshot])

  // 4. Countdown Sleep Timer ticker
  useEffect(() => {
    if (sleepTimerMode !== 'duration') return undefined
    const timer = window.setInterval(() => {
      const expired = useUiStore.getState().refreshSleepTimerRemaining()
      if (expired) {
        const player = usePlayerStore.getState()
        player.setIsPlaying(false)
        player.setPlaybackError('Sleep timer finished — playback paused.')
      }
    }, 1000)
    return () => window.clearInterval(timer)
  }, [sleepTimerMode])
}
