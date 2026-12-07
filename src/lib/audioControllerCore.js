import { isIOSDevice } from './audioElement.js'

const MEANINGFUL_LISTEN_SECONDS = 10
const URL_REFRESH_BUFFER_MS = 60 * 1000

/**
 * Resolves the upcoming song ID without mutating player state,
 * respecting repeatMode and shuffle queue order.
 */
export function peekNextSongId(playerState) {
  const { queueIds, currentSongId, repeatMode } = playerState
  if (!Array.isArray(queueIds) || queueIds.length === 0) return null
  if (repeatMode === 'one') return currentSongId || null

  const idx = queueIds.indexOf(currentSongId)
  const isLast = idx === -1 || idx === queueIds.length - 1
  if (isLast) {
    return repeatMode === 'off' ? null : queueIds[0]
  }
  return queueIds[idx + 1]
}

export function syncMediaSessionPlaybackState(isPlaying, hasSong) {
  if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) {
    return
  }
  try {
    navigator.mediaSession.playbackState = !hasSong
      ? 'none'
      : isPlaying
        ? 'playing'
        : 'paused'
  } catch {
    // Ignore unsupported MediaSession implementations
  }
}

export function syncMediaSessionPosition(duration, position) {
  if (
    typeof navigator === 'undefined' ||
    !('mediaSession' in navigator) ||
    typeof navigator.mediaSession.setPositionState !== 'function'
  ) {
    return
  }
  if (!Number.isFinite(duration) || duration <= 0) return
  const safePos = Math.max(0, Math.min(position || 0, duration))
  try {
    navigator.mediaSession.setPositionState({
      duration,
      playbackRate: 1,
      position: safePos,
    })
  } catch {
    // Guarded against transient metadata mismatch
  }
}

/**
 * Creates a self-contained background-safe audio controller around a single HTMLAudioElement.
 */
export function createAudioController(deps) {
  const resolveAudio = deps.getAudio
  const resolveUserId = deps.getUserId
  const resolveOfflineUrl = deps.getOfflineAudioBlobUrl
  const resolveSignedUrl = deps.getSignedStorageUrlWithMeta
  const revokeObjectUrl =
    deps.revokeObjectUrl || ((url) => URL.revokeObjectURL(url))
  const getIsOnline =
    deps.getIsOnline ||
    (() => (typeof navigator === 'undefined' ? true : navigator.onLine !== false))
  const getPlayerStore = deps.getPlayerStore
  const getLibraryStore = deps.getLibraryStore
  const getUiStore = deps.getUiStore

  let initialized = false
  let cleanupListeners = null
  let loadedSongId = null
  let loadedStoragePath = null
  let loadedUrlExpiresAt = 0
  let activeOfflineBlobUrl = null
  let preloadedNext = null
  let preloadPromiseKey = null
  let retriedExpired = false
  let loadRequestToken = 0
  let lastPositionSyncAt = 0
  let recordedSessionKey = null
  let listenedSeconds = 0
  let lastTrackedSession = ''

  function revokeActiveOfflineUrl() {
    if (activeOfflineBlobUrl) {
      revokeObjectUrl(activeOfflineBlobUrl)
      activeOfflineBlobUrl = null
    }
  }

  function clearPreloadedNext() {
    if (preloadedNext?.isOfflineBlobUrl && preloadedNext.url) {
      revokeObjectUrl(preloadedNext.url)
    }
    preloadedNext = null
    preloadPromiseKey = null
  }

  function promotePreloadedUrl(song) {
    if (!preloadedNext || preloadedNext.songId !== song.id) return null
    if (preloadedNext.storagePath !== song.storagePath) return null
    if (
      !preloadedNext.isOfflineBlobUrl &&
      preloadedNext.expiresAt &&
      preloadedNext.expiresAt - Date.now() <= URL_REFRESH_BUFFER_MS
    ) {
      clearPreloadedNext()
      return null
    }

    const promoted = preloadedNext
    preloadedNext = null
    preloadPromiseKey = null
    return promoted
  }

  async function resolveTrackUrl(song, { forceRefresh = false } = {}) {
    const userId = resolveUserId()
    if (userId) {
      const offlineUrl = await resolveOfflineUrl(userId, song.id).catch(
        () => null,
      )
      if (offlineUrl) {
        return {
          url: offlineUrl,
          isOfflineBlobUrl: true,
          expiresAt: Number.POSITIVE_INFINITY,
        }
      }
    }

    if (!getIsOnline()) {
      throw new Error(
        'You are offline. Play tracks saved in Offline Music or reconnect.',
      )
    }

    const signed = await resolveSignedUrl('songs', song.storagePath, {
      forceRefresh,
    })
    if (!signed?.url) {
      throw new Error('Failed to load audio stream URL.')
    }
    return {
      url: signed.url,
      isOfflineBlobUrl: false,
      expiresAt: signed.expiresAt || Date.now() + 3600 * 1000,
    }
  }

  async function prepareNextTrack() {
    const player = getPlayerStore()
    const library = getLibraryStore()
    const nextSongId = peekNextSongId(player)
    if (!nextSongId) {
      clearPreloadedNext()
      return
    }

    const nextSong = library.getSongById(nextSongId)
    if (!nextSong?.storagePath) {
      clearPreloadedNext()
      return
    }

    if (
      preloadedNext &&
      preloadedNext.songId === nextSong.id &&
      preloadedNext.storagePath === nextSong.storagePath &&
      (preloadedNext.isOfflineBlobUrl ||
        preloadedNext.expiresAt - Date.now() > URL_REFRESH_BUFFER_MS)
    ) {
      return
    }

    const requestKey = `${nextSong.id}:${nextSong.storagePath}`
    if (preloadPromiseKey === requestKey) return
    preloadPromiseKey = requestKey

    try {
      const resolved = await resolveTrackUrl(nextSong)
      if (preloadPromiseKey !== requestKey) {
        if (resolved.isOfflineBlobUrl) revokeObjectUrl(resolved.url)
        return
      }
      if (preloadedNext?.isOfflineBlobUrl && preloadedNext.url) {
        revokeObjectUrl(preloadedNext.url)
      }
      preloadedNext = {
        songId: nextSong.id,
        storagePath: nextSong.storagePath,
        url: resolved.url,
        isOfflineBlobUrl: resolved.isOfflineBlobUrl,
        expiresAt: resolved.expiresAt,
      }
    } catch {
      // Non-fatal: loadSong will resolve on demand
    } finally {
      if (preloadPromiseKey === requestKey) {
        preloadPromiseKey = null
      }
    }
  }

  function handlePlayRejection(err) {
    const player = getPlayerStore()
    if (err?.name === 'NotAllowedError') {
      player.setIsPlaying(false)
      syncMediaSessionPlaybackState(false, Boolean(player.currentSongId))
      player.setPlaybackError('Tap Play to start audio on this device.')
    } else if (err?.name !== 'AbortError') {
      player.setIsPlaying(false)
      syncMediaSessionPlaybackState(false, Boolean(player.currentSongId))
      player.setPlaybackError('Audio playback could not start.')
    }
  }

  function applyResolvedSource(audio, song, resolved, { autoplay }) {
    revokeActiveOfflineUrl()
    if (resolved.isOfflineBlobUrl) {
      activeOfflineBlobUrl = resolved.url
    }
    loadedSongId = song.id
    loadedStoragePath = song.storagePath
    loadedUrlExpiresAt = resolved.expiresAt
    retriedExpired = false

    audio.src = resolved.url
    audio.load()

    if (autoplay) {
      const playPromise = audio.play()
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch((err) => handlePlayRejection(err))
      }
    }
  }

  async function loadSong(song, { autoplay = false, forceRefresh = false } = {}) {
    const audio = resolveAudio()
    const player = getPlayerStore()
    if (!audio) return

    if (!song) {
      loadRequestToken += 1
      audio.pause()
      audio.removeAttribute('src')
      revokeActiveOfflineUrl()
      loadedSongId = null
      loadedStoragePath = null
      loadedUrlExpiresAt = 0
      syncMediaSessionPlaybackState(false, false)
      return
    }

    if (!song.storagePath) {
      loadRequestToken += 1
      audio.pause()
      audio.removeAttribute('src')
      revokeActiveOfflineUrl()
      loadedSongId = song.id
      loadedStoragePath = null
      loadedUrlExpiresAt = 0
      syncMediaSessionPlaybackState(player.isPlaying, true)
      return
    }

    if (!forceRefresh) {
      const preloaded = promotePreloadedUrl(song)
      if (preloaded) {
        loadRequestToken += 1
        player.setBuffering(true)
        player.setPlaybackError(null)
        applyResolvedSource(audio, song, preloaded, { autoplay })
        prepareNextTrack()
        return
      }
    }

    const token = ++loadRequestToken
    player.setBuffering(true)
    player.setPlaybackError(null)

    try {
      const resolved = await resolveTrackUrl(song, { forceRefresh })
      if (token !== loadRequestToken) {
        if (resolved.isOfflineBlobUrl) revokeObjectUrl(resolved.url)
        return
      }
      const latestPlayer = getPlayerStore()
      if (latestPlayer.currentSongId !== song.id) {
        if (resolved.isOfflineBlobUrl) revokeObjectUrl(resolved.url)
        return
      }
      applyResolvedSource(audio, song, resolved, {
        autoplay: autoplay && latestPlayer.isPlaying,
      })
      prepareNextTrack()
    } catch (err) {
      if (token !== loadRequestToken) return
      player.setBuffering(false)
      player.setIsPlaying(false)
      syncMediaSessionPlaybackState(false, Boolean(player.currentSongId))
      player.setPlaybackError(err?.message || 'Failed to load audio stream.')
    }
  }

  function playCurrent() {
    const audio = resolveAudio()
    const player = getPlayerStore()
    const library = getLibraryStore()
    const song = library.getSongById(player.currentSongId)
    if (!audio || !song) return

    if (!player.isPlaying) {
      player.setIsPlaying(true)
      player.setPlaybackError(null)
    }

    if (!song.storagePath) {
      syncMediaSessionPlaybackState(true, true)
      return
    }

    const alreadyLoaded =
      loadedSongId === song.id &&
      loadedStoragePath === song.storagePath &&
      Boolean(audio.src) &&
      !audio.error

    const isUrlExpired =
      loadedUrlExpiresAt > 0 &&
      loadedUrlExpiresAt !== Number.POSITIVE_INFINITY &&
      loadedUrlExpiresAt - Date.now() <= URL_REFRESH_BUFFER_MS

    if (alreadyLoaded && !isUrlExpired) {
      const playPromise = audio.play()
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch((err) => handlePlayRejection(err))
      }
      prepareNextTrack()
      return
    }

    if (alreadyLoaded && isUrlExpired && audio.currentTime > 0) {
      player.seekTo(audio.currentTime)
    }
    loadSong(song, { autoplay: true, forceRefresh: isUrlExpired })
  }

  function pauseCurrent() {
    const audio = resolveAudio()
    const player = getPlayerStore()
    if (audio && !audio.paused) {
      audio.pause()
    }
    if (player.isPlaying) {
      player.setIsPlaying(false)
    }
    player.setBuffering(false)
    syncMediaSessionPlaybackState(false, Boolean(player.currentSongId))
  }

  function nextTrack({ autoAdvance = false } = {}) {
    const player = getPlayerStore()
    const library = getLibraryStore()
    player.nextSong({ autoAdvance })

    const updated = getPlayerStore()
    if (!updated.isPlaying || !updated.currentSongId) {
      const audio = resolveAudio()
      if (audio && !audio.paused) audio.pause()
      syncMediaSessionPlaybackState(false, Boolean(updated.currentSongId))
      return
    }

    const nextSong = library.getSongById(updated.currentSongId)
    if (nextSong) {
      loadSong(nextSong, { autoplay: true })
    }
  }

  function seekToTime(seconds) {
    const audio = resolveAudio()
    const player = getPlayerStore()
    const song = getLibraryStore().getSongById(player.currentSongId)
    const max = player.duration || song?.duration || 0
    const clamped = Math.max(
      0,
      Math.min(Number(seconds) || 0, max || Number(seconds) || 0),
    )

    player.seekTo(clamped)
    if (audio && song?.storagePath && Number.isFinite(clamped)) {
      try {
        audio.currentTime = clamped
      } catch {
        // Seek will apply via restorePosition once metadata loads
      }
      syncMediaSessionPosition(
        Number.isFinite(audio.duration) && audio.duration > 0
          ? audio.duration
          : max,
        clamped,
      )
    }
  }

  function prevTrack() {
    const audio = resolveAudio()
    const player = getPlayerStore()
    const library = getLibraryStore()
    const currentSong = library.getSongById(player.currentSongId)

    if (audio && currentSong?.storagePath && audio.currentTime > 3) {
      seekToTime(0)
      return
    }

    player.prevSong()
    const updated = getPlayerStore()
    const prevSong = library.getSongById(updated.currentSongId)
    if (prevSong) {
      loadSong(prevSong, { autoplay: updated.isPlaying })
    }
  }

  function handleEnded() {
    const ui = getUiStore()
    const player = getPlayerStore()
    const library = getLibraryStore()
    const audio = resolveAudio()
    const activeSong = library.getSongById(player.currentSongId)

    const sessionKey = `${activeSong?.id}:${player.playSessionId}`
    if (activeSong && recordedSessionKey !== sessionKey) {
      recordedSessionKey = sessionKey
      library.recordMeaningfulPlay(activeSong.id)
    }

    if (ui.sleepTimerMode === 'end_of_song') {
      ui.cancelSleepTimer()
      player.setIsPlaying(false)
      player.syncCurrentTime(0)
      syncMediaSessionPlaybackState(false, Boolean(activeSong))
      player.setPlaybackError('Sleep timer paused playback at end of song.')
      return
    }

    if (player.repeatMode === 'one' && audio) {
      player.bumpPlaySession()
      audio.currentTime = 0
      const p = audio.play()
      if (p && typeof p.catch === 'function') {
        p.catch((err) => handlePlayRejection(err))
      }
      return
    }

    nextTrack({ autoAdvance: true })
  }

  function init() {
    if (initialized) return cleanupListeners
    const audio = resolveAudio()
    if (!audio) return () => {}
    initialized = true

    const onTimeUpdate = () => {
      const player = getPlayerStore()
      const song = getLibraryStore().getSongById(player.currentSongId)
      if (!song?.storagePath) return

      const currentTime = audio.currentTime || 0
      player.syncCurrentTime(currentTime)

      const now = Date.now()
      if (now - lastPositionSyncAt >= 5000) {
        lastPositionSyncAt = now
        const dur =
          Number.isFinite(audio.duration) && audio.duration > 0
            ? audio.duration
            : player.duration || song.duration || 0
        syncMediaSessionPosition(dur, currentTime)
      }
    }

    const onLoadedMetadata = () => {
      const player = getPlayerStore()
      const song = getLibraryStore().getSongById(player.currentSongId)
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        player.syncDuration(Math.round(audio.duration))
      }

      const pendingRestore = player.restorePosition
      if (
        pendingRestore &&
        song &&
        pendingRestore.songId === song.id &&
        pendingRestore.time > 0
      ) {
        const maxDur = Number.isFinite(audio.duration)
          ? audio.duration
          : pendingRestore.time
        audio.currentTime = Math.min(pendingRestore.time, maxDur)
        player.syncCurrentTime(audio.currentTime)
        player.clearRestorePosition()
      }

      player.setBuffering(false)
      const dur =
        Number.isFinite(audio.duration) && audio.duration > 0
          ? audio.duration
          : player.duration || song?.duration || 0
      syncMediaSessionPosition(dur, audio.currentTime || 0)
    }

    const onWaiting = () => {
      getPlayerStore().setBuffering(true)
    }

    const onPlaying = () => {
      retriedExpired = false
      const player = getPlayerStore()
      player.setBuffering(false)
      player.setPlaybackError(null)
      if (!player.isPlaying) {
        player.setIsPlaying(true)
      }
      syncMediaSessionPlaybackState(true, Boolean(player.currentSongId))
      const song = getLibraryStore().getSongById(player.currentSongId)
      const dur =
        Number.isFinite(audio.duration) && audio.duration > 0
          ? audio.duration
          : player.duration || song?.duration || 0
      syncMediaSessionPosition(dur, audio.currentTime || 0)
      prepareNextTrack()
    }

    const onPause = () => {
      const player = getPlayerStore()
      const song = getLibraryStore().getSongById(player.currentSongId)
      if (!song?.storagePath) return
      if (!audio.ended && player.isPlaying) {
        player.setIsPlaying(false)
      }
      syncMediaSessionPlaybackState(false, Boolean(player.currentSongId))
    }

    const onError = async () => {
      const player = getPlayerStore()
      const song = getLibraryStore().getSongById(player.currentSongId)
      if (!song?.storagePath) return

      if (activeOfflineBlobUrl || !getIsOnline()) {
        player.setBuffering(false)
        player.setIsPlaying(false)
        syncMediaSessionPlaybackState(false, Boolean(song))
        player.setPlaybackError(
          !getIsOnline()
            ? 'You are offline. Play a song saved in Offline Music or reconnect.'
            : 'Unable to play this track.',
        )
        return
      }

      if (!retriedExpired) {
        retriedExpired = true
        const resumeAt = player.currentTime || audio.currentTime || 0
        try {
          const fresh = await resolveSignedUrl('songs', song.storagePath, {
            forceRefresh: true,
          })
          if (fresh?.url && getPlayerStore().currentSongId === song.id) {
            loadedUrlExpiresAt = fresh.expiresAt || Date.now() + 3600 * 1000
            audio.src = fresh.url
            if (resumeAt > 0) {
              getPlayerStore().seekTo(resumeAt)
            }
            audio.load()
            if (getPlayerStore().isPlaying) {
              const p = audio.play()
              if (p && typeof p.catch === 'function') {
                p.catch((err) => handlePlayRejection(err))
              }
            }
            return
          }
        } catch {
          // Fall through to error message
        }
      }

      player.setBuffering(false)
      player.setIsPlaying(false)
      syncMediaSessionPlaybackState(false, Boolean(song))
      player.setPlaybackError(
        'Unable to stream this track. Please check your connection or retry.',
      )
    }

    audio.addEventListener('timeupdate', onTimeUpdate)
    audio.addEventListener('loadedmetadata', onLoadedMetadata)
    audio.addEventListener('waiting', onWaiting)
    audio.addEventListener('playing', onPlaying)
    audio.addEventListener('pause', onPause)
    audio.addEventListener('ended', handleEnded)
    audio.addEventListener('error', onError)

    cleanupListeners = () => {
      audio.removeEventListener('timeupdate', onTimeUpdate)
      audio.removeEventListener('loadedmetadata', onLoadedMetadata)
      audio.removeEventListener('waiting', onWaiting)
      audio.removeEventListener('playing', onPlaying)
      audio.removeEventListener('pause', onPause)
      audio.removeEventListener('ended', handleEnded)
      audio.removeEventListener('error', onError)
      revokeActiveOfflineUrl()
      clearPreloadedNext()
      initialized = false
    }

    return cleanupListeners
  }

  function syncStateChange({ currentSongId, isPlaying }) {
    const audio = resolveAudio()
    if (!audio) return

    const song = currentSongId
      ? getLibraryStore().getSongById(currentSongId)
      : null

    if (!song) {
      if (loadedSongId !== null || audio.src) {
        loadSong(null)
      }
      return
    }

    if (!song.storagePath) {
      if (loadedSongId !== song.id) {
        loadSong(song)
      }
      syncMediaSessionPlaybackState(isPlaying, true)
      return
    }

    const songChanged =
      loadedSongId !== song.id || loadedStoragePath !== song.storagePath

    if (songChanged) {
      loadSong(song, { autoplay: isPlaying })
      return
    }

    if (isPlaying && audio.paused) {
      playCurrent()
    } else if (!isPlaying && !audio.paused) {
      pauseCurrent()
    }
  }

  function syncVolume({ volume, isMuted }) {
    const audio = resolveAudio()
    if (!audio) return
    audio.muted = Boolean(isMuted)
    if (!isIOSDevice()) {
      audio.volume = isMuted ? 0 : volume
    }
  }

  function applySeekRequest(time) {
    const audio = resolveAudio()
    const player = getPlayerStore()
    const song = getLibraryStore().getSongById(player.currentSongId)
    if (!audio || !song?.storagePath || !Number.isFinite(time)) return
    if (Math.abs((audio.currentTime || 0) - time) > 0.25) {
      try {
        audio.currentTime = time
      } catch {
        // Will apply once loadedmetadata fires
      }
    }
    const dur =
      Number.isFinite(audio.duration) && audio.duration > 0
        ? audio.duration
        : player.duration || song.duration || 0
    syncMediaSessionPosition(dur, time)
  }

  function tickMeaningfulListen() {
    const player = getPlayerStore()
    const song = getLibraryStore().getSongById(player.currentSongId)
    if (!player.isPlaying || !song) return

    const sessionKey = `${song.id}:${player.playSessionId}`
    if (lastTrackedSession !== sessionKey) {
      lastTrackedSession = sessionKey
      listenedSeconds = 0
    }

    const audio = resolveAudio()
    if (song.storagePath && audio?.paused) return

    listenedSeconds += 1
    const threshold =
      song.duration > 0 && song.duration < 20
        ? Math.max(3, Math.floor(song.duration / 2))
        : MEANINGFUL_LISTEN_SECONDS

    if (listenedSeconds >= threshold && recordedSessionKey !== sessionKey) {
      recordedSessionKey = sessionKey
      getLibraryStore().recordMeaningfulPlay(song.id)
    }

    if (!song.storagePath) {
      const ui = getUiStore()
      if (
        ui.sleepTimerMode === 'end_of_song' &&
        player.currentTime + 1 >= (song.duration || 0)
      ) {
        ui.cancelSleepTimer()
        player.setIsPlaying(false)
        player.syncCurrentTime(0)
        syncMediaSessionPlaybackState(false, true)
        player.setPlaybackError('Sleep timer paused playback at end of song.')
        return
      }
      if (
        player.repeatMode === 'one' &&
        player.currentTime + 1 >= (song.duration || 0)
      ) {
        player.bumpPlaySession()
      }
      player.tickSecond()
    }
  }

  return {
    init,
    syncStateChange,
    syncVolume,
    applySeekRequest,
    prepareNextTrack,
    playCurrent,
    pauseCurrent,
    nextTrack,
    prevTrack,
    seekToTime,
    tickMeaningfulListen,
    getPreloadedNext: () => preloadedNext,
  }
}
