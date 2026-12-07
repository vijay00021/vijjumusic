import { useEffect, useRef } from 'react'
import { getSharedAudio, isIOSDevice } from '../lib/audioElement'
import { getOfflineAudioBlobUrl } from '../services/offlineStorageService'
import { getSignedStorageUrl } from '../services/storageService'
import { useAuthStore } from '../store/useAuthStore'
import { useLibraryStore } from '../store/useLibraryStore'
import { usePlayerStore } from '../store/usePlayerStore'
import { useUiStore } from '../store/useUiStore'

const MEANINGFUL_LISTEN_SECONDS = 10

/**
 * Mounts once at the app root to bind the single global HTMLAudioElement
 * to Zustand playback state, offline IndexedDB blobs, and signed URLs.
 */
export function useAudioStream() {
  const userId = useAuthStore((s) => s.user?.id || null)
  const currentSongId = usePlayerStore((s) => s.currentSongId)
  const playSessionId = usePlayerStore((s) => s.playSessionId)
  const isPlaying = usePlayerStore((s) => s.isPlaying)
  const volume = usePlayerStore((s) => s.volume)
  const isMuted = usePlayerStore((s) => s.isMuted)
  const seekRequest = usePlayerStore((s) => s.seekRequest)
  const songs = useLibraryStore((s) => s.songs)

  const currentSong = songs.find((s) => s.id === currentSongId) || null
  const loadedSongKeyRef = useRef(null)
  const offlineObjectUrlRef = useRef(null)
  const retriedExpiredRef = useRef(false)
  const activeSongRef = useRef(null)
  const listenedSecondsRef = useRef(0)
  const recordedSessionRef = useRef(null)

  useEffect(() => {
    activeSongRef.current = currentSong
  }, [currentSong])

  useEffect(() => {
    listenedSecondsRef.current = 0
  }, [currentSongId, playSessionId])

  useEffect(() => {
    return () => {
      if (offlineObjectUrlRef.current) {
        URL.revokeObjectURL(offlineObjectUrlRef.current)
        offlineObjectUrlRef.current = null
      }
    }
  }, [])

  // 1. Bind singleton <audio> events once
  useEffect(() => {
    const audio = getSharedAudio()
    if (!audio) return undefined

    const handleTimeUpdate = () => {
      if (!activeSongRef.current?.storagePath) return
      usePlayerStore.getState().syncCurrentTime(audio.currentTime || 0)
    }

    const handleLoadedMetadata = () => {
      const store = usePlayerStore.getState()
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        store.syncDuration(Math.round(audio.duration))
      }

      const pendingRestore = store.restorePosition
      if (
        pendingRestore &&
        pendingRestore.songId === activeSongRef.current?.id &&
        pendingRestore.time > 0
      ) {
        const maxDur = Number.isFinite(audio.duration)
          ? audio.duration
          : pendingRestore.time
        audio.currentTime = Math.min(pendingRestore.time, maxDur)
        store.syncCurrentTime(audio.currentTime)
        store.clearRestorePosition()
      }

      store.setBuffering(false)
    }

    const handleWaiting = () => {
      usePlayerStore.getState().setBuffering(true)
    }

    const handlePlaying = () => {
      retriedExpiredRef.current = false
      const store = usePlayerStore.getState()
      store.setBuffering(false)
      store.setPlaybackError(null)
      if (!store.isPlaying) {
        store.setIsPlaying(true)
      }
    }

    const handleExternalPause = () => {
      if (!activeSongRef.current?.storagePath) return
      const store = usePlayerStore.getState()
      if (!audio.ended && store.isPlaying) {
        store.setIsPlaying(false)
      }
    }

    const handleEnded = () => {
      const uiStore = useUiStore.getState()
      const playerStore = usePlayerStore.getState()
      const activeSong = activeSongRef.current

      const sessionKey = `${activeSong?.id}:${playerStore.playSessionId}`
      if (activeSong && recordedSessionRef.current !== sessionKey) {
        recordedSessionRef.current = sessionKey
        useLibraryStore.getState().recordMeaningfulPlay(activeSong.id)
      }

      if (uiStore.sleepTimerMode === 'end_of_song') {
        uiStore.cancelSleepTimer()
        playerStore.setIsPlaying(false)
        playerStore.syncCurrentTime(0)
        playerStore.setPlaybackError('Sleep timer paused playback at end of song.')
        return
      }

      if (playerStore.repeatMode === 'one') {
        playerStore.bumpPlaySession()
        audio.currentTime = 0
        audio.play().catch(() => {})
        return
      }

      playerStore.nextSong({ autoAdvance: true })
    }

    const handleError = async () => {
      const song = activeSongRef.current
      if (!song?.storagePath) return

      // Do not attempt signed URL refresh if playing an offline blob or while offline
      if (offlineObjectUrlRef.current || navigator.onLine === false) {
        usePlayerStore.getState().setBuffering(false)
        usePlayerStore.getState().setIsPlaying(false)
        usePlayerStore
          .getState()
          .setPlaybackError(
            navigator.onLine === false
              ? 'You are offline. Play a song saved in Offline Music or reconnect.'
              : 'Unable to play this track.',
          )
        return
      }

      if (!retriedExpiredRef.current) {
        retriedExpiredRef.current = true
        const resumeAt = usePlayerStore.getState().currentTime || 0
        try {
          const freshUrl = await getSignedStorageUrl('songs', song.storagePath, {
            forceRefresh: true,
          })
          if (freshUrl && activeSongRef.current?.id === song.id) {
            audio.src = freshUrl
            audio.currentTime = resumeAt
            if (usePlayerStore.getState().isPlaying) {
              await audio.play()
            }
            return
          }
        } catch {
          // Fall through to user-visible playback error
        }
      }

      usePlayerStore.getState().setBuffering(false)
      usePlayerStore.getState().setIsPlaying(false)
      usePlayerStore
        .getState()
        .setPlaybackError(
          'Unable to stream this track. Please check your connection or retry.',
        )
    }

    audio.addEventListener('timeupdate', handleTimeUpdate)
    audio.addEventListener('loadedmetadata', handleLoadedMetadata)
    audio.addEventListener('waiting', handleWaiting)
    audio.addEventListener('playing', handlePlaying)
    audio.addEventListener('pause', handleExternalPause)
    audio.addEventListener('ended', handleEnded)
    audio.addEventListener('error', handleError)

    return () => {
      audio.removeEventListener('timeupdate', handleTimeUpdate)
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata)
      audio.removeEventListener('waiting', handleWaiting)
      audio.removeEventListener('playing', handlePlaying)
      audio.removeEventListener('pause', handleExternalPause)
      audio.removeEventListener('ended', handleEnded)
      audio.removeEventListener('error', handleError)
    }
  }, [])

  // 2. Load offline blob (if saved) or signed URL and control playback
  useEffect(() => {
    const audio = getSharedAudio()
    if (!audio) return undefined

    let cancelled = false

    const revokePreviousOfflineUrl = () => {
      if (offlineObjectUrlRef.current) {
        URL.revokeObjectURL(offlineObjectUrlRef.current)
        offlineObjectUrlRef.current = null
      }
    }

    const syncTrackAndPlay = async () => {
      if (!currentSong) {
        audio.pause()
        audio.removeAttribute('src')
        revokePreviousOfflineUrl()
        loadedSongKeyRef.current = null
        return
      }

      if (!currentSong.storagePath) {
        audio.pause()
        audio.removeAttribute('src')
        revokePreviousOfflineUrl()
        loadedSongKeyRef.current = currentSong.id
        return
      }

      const songChanged = loadedSongKeyRef.current !== currentSong.storagePath
      if (songChanged) {
        retriedExpiredRef.current = false
        usePlayerStore.getState().setBuffering(true)
        usePlayerStore.getState().setPlaybackError(null)
        revokePreviousOfflineUrl()

        try {
          const offlineUrl = userId
            ? await getOfflineAudioBlobUrl(userId, currentSong.id).catch(() => null)
            : null

          if (cancelled) {
            if (offlineUrl) URL.revokeObjectURL(offlineUrl)
            return
          }

          if (offlineUrl) {
            offlineObjectUrlRef.current = offlineUrl
            loadedSongKeyRef.current = currentSong.storagePath
            audio.src = offlineUrl
            audio.load()
          } else {
            if (navigator.onLine === false) {
              throw new Error(
                'You are offline. Play tracks saved in Offline Music or reconnect.',
              )
            }
            const signedUrl = await getSignedStorageUrl(
              'songs',
              currentSong.storagePath,
            )
            if (cancelled) return
            loadedSongKeyRef.current = currentSong.storagePath
            audio.src = signedUrl
            audio.load()
          }
        } catch (err) {
          if (cancelled) return
          usePlayerStore.getState().setBuffering(false)
          usePlayerStore.getState().setIsPlaying(false)
          usePlayerStore
            .getState()
            .setPlaybackError(err.message || 'Failed to load audio stream.')
          return
        }
      }

      if (isPlaying) {
        try {
          await audio.play()
        } catch (err) {
          if (cancelled) return
          if (err?.name === 'NotAllowedError') {
            usePlayerStore.getState().setIsPlaying(false)
            usePlayerStore
              .getState()
              .setPlaybackError('Tap Play to start audio on this device.')
          } else if (err?.name !== 'AbortError') {
            usePlayerStore.getState().setIsPlaying(false)
            usePlayerStore
              .getState()
              .setPlaybackError('Audio playback could not start.')
          }
        }
      } else {
        audio.pause()
        usePlayerStore.getState().setBuffering(false)
      }
    }

    syncTrackAndPlay()

    return () => {
      cancelled = true
    }
  }, [currentSong, isPlaying, userId])

  // 3. Volume & Mute sync
  useEffect(() => {
    const audio = getSharedAudio()
    if (!audio) return
    audio.muted = isMuted
    if (!isIOSDevice()) {
      audio.volume = isMuted ? 0 : volume
    }
  }, [volume, isMuted])

  // 4. Explicit user seek requests
  useEffect(() => {
    if (!seekRequest) return
    const audio = getSharedAudio()
    if (!audio || !activeSongRef.current?.storagePath) return
    if (Number.isFinite(seekRequest.time)) {
      audio.currentTime = seekRequest.time
    }
  }, [seekRequest])

  // 5. Meaningful play logger
  useEffect(() => {
    if (!isPlaying || !currentSong) return undefined
    const timer = window.setInterval(() => {
      const playerStore = usePlayerStore.getState()
      const audio = getSharedAudio()
      if (currentSong.storagePath && audio?.paused) return

      listenedSecondsRef.current += 1
      const threshold =
        currentSong.duration > 0 && currentSong.duration < 20
          ? Math.max(3, Math.floor(currentSong.duration / 2))
          : MEANINGFUL_LISTEN_SECONDS

      const sessionKey = `${currentSong.id}:${playerStore.playSessionId}`
      if (
        listenedSecondsRef.current >= threshold &&
        recordedSessionRef.current !== sessionKey
      ) {
        recordedSessionRef.current = sessionKey
        useLibraryStore.getState().recordMeaningfulPlay(currentSong.id)
      }

      if (!currentSong.storagePath) {
        const uiStore = useUiStore.getState()
        if (
          uiStore.sleepTimerMode === 'end_of_song' &&
          playerStore.currentTime + 1 >= (currentSong.duration || 0)
        ) {
          uiStore.cancelSleepTimer()
          playerStore.setIsPlaying(false)
          playerStore.syncCurrentTime(0)
          playerStore.setPlaybackError('Sleep timer paused playback at end of song.')
          return
        }
        if (
          playerStore.repeatMode === 'one' &&
          playerStore.currentTime + 1 >= (currentSong.duration || 0)
        ) {
          playerStore.bumpPlaySession()
        }
        playerStore.tickSecond()
      }
    }, 1000)
    return () => window.clearInterval(timer)
  }, [isPlaying, currentSong, playSessionId])
}
