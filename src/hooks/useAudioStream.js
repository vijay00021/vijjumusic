import { useEffect } from 'react'
import { audioController } from '../lib/audioController'
import { useAuthStore } from '../store/useAuthStore'
import { useLibraryStore } from '../store/useLibraryStore'
import { usePlayerStore } from '../store/usePlayerStore'

/**
 * Mounts once at the app root to connect React/Zustand state changes
 * to the persistent background-safe audioController.
 */
export function useAudioStream() {
  const userId = useAuthStore((s) => s.user?.id || null)
  const currentSongId = usePlayerStore((s) => s.currentSongId)
  const isPlaying = usePlayerStore((s) => s.isPlaying)
  const volume = usePlayerStore((s) => s.volume)
  const isMuted = usePlayerStore((s) => s.isMuted)
  const seekRequest = usePlayerStore((s) => s.seekRequest)
  const queueRevision = usePlayerStore((s) => s.queueRevision)
  const shuffle = usePlayerStore((s) => s.shuffle)
  const repeatMode = usePlayerStore((s) => s.repeatMode)
  const hasActiveSongInLibrary = useLibraryStore((s) =>
    Boolean(currentSongId && s.songs.some((song) => song.id === currentSongId)),
  )

  // 1. Bind singleton <audio> event listeners once for the lifetime of the app
  useEffect(() => {
    return audioController.init()
  }, [])

  // 2. Sync active track & play/pause transitions using primitive deps only
  useEffect(() => {
    if (!hasActiveSongInLibrary && currentSongId) return
    audioController.syncStateChange({ currentSongId, isPlaying })
  }, [currentSongId, isPlaying, userId, hasActiveSongInLibrary])

  // 3. Keep upcoming track signed URL pre-resolved whenever queue/order changes
  useEffect(() => {
    if (!hasActiveSongInLibrary) return
    audioController.prepareNextTrack()
  }, [
    currentSongId,
    queueRevision,
    shuffle,
    repeatMode,
    userId,
    hasActiveSongInLibrary,
  ])

  // 4. Volume & Mute sync
  useEffect(() => {
    audioController.syncVolume({ volume, isMuted })
  }, [volume, isMuted])

  // 5. Explicit user seek requests
  useEffect(() => {
    if (!seekRequest) return
    audioController.applySeekRequest(seekRequest.time)
  }, [seekRequest])

  // 6. Meaningful play logger & sample-mode fallback ticker
  useEffect(() => {
    if (!isPlaying || !currentSongId) return undefined
    const timer = window.setInterval(() => {
      audioController.tickMeaningfulListen()
    }, 1000)
    return () => window.clearInterval(timer)
  }, [isPlaying, currentSongId])
}
