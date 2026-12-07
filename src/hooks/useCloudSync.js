import { useEffect, useRef } from 'react'
import { isSupabaseConfigured, supabase } from '../lib/supabase'
import { useAuthStore } from '../store/useAuthStore'
import { useLibraryStore } from '../store/useLibraryStore'

const REALTIME_DEBOUNCE_MS = 500
const STALE_REFRESH_MS = 15000

/**
 * Synchronizes songs, favourites, playlists, and listening history across devices
 * using debounced Supabase Realtime subscriptions and tab-focus stale checks.
 */
export function useCloudSync() {
  const userId = useAuthStore((s) => s.user?.id || null)
  const hasLoadedCloud = useLibraryStore((s) => s.hasLoadedCloud)
  const debounceRef = useRef(null)

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase || !userId || !hasLoadedCloud) {
      return undefined
    }

    const scheduleRefresh = () => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current)
      debounceRef.current = window.setTimeout(() => {
        useLibraryStore.getState().refreshCloudCollections(userId)
      }, REALTIME_DEBOUNCE_MS)
    }

    const channel = supabase
      .channel(`vijjumusic-sync-${userId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'favourites',
          filter: `user_id=eq.${userId}`,
        },
        scheduleRefresh,
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'playlists',
          filter: `user_id=eq.${userId}`,
        },
        scheduleRefresh,
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'playlist_songs',
          filter: `user_id=eq.${userId}`,
        },
        scheduleRefresh,
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'listening_history',
          filter: `user_id=eq.${userId}`,
        },
        scheduleRefresh,
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'songs',
          filter: `user_id=eq.${userId}`,
        },
        scheduleRefresh,
      )
      .subscribe()

    const handleVisibility = () => {
      if (document.visibilityState !== 'visible') return
      const { lastSyncedAt } = useLibraryStore.getState()
      if (Date.now() - lastSyncedAt > STALE_REFRESH_MS) {
        useLibraryStore.getState().refreshCloudCollections(userId)
      }
    }

    document.addEventListener('visibilitychange', handleVisibility)

    return () => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current)
      document.removeEventListener('visibilitychange', handleVisibility)
      supabase.removeChannel(channel)
    }
  }, [userId, hasLoadedCloud])
}
