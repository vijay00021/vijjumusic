import assert from 'node:assert/strict'
import test from 'node:test'
import { createAudioController, peekNextSongId } from '../src/lib/audioControllerCore.js'
import {
  buildMediaArtworkList,
  registerMediaSessionHandlers,
} from '../src/lib/mediaSessionHandlers.js'

function createMockAudio() {
  const listeners = new Map()
  return {
    src: '',
    currentTime: 0,
    duration: 180,
    paused: true,
    ended: false,
    muted: false,
    volume: 1,
    error: null,
    loadCalls: 0,
    playCalls: 0,
    pauseCalls: 0,
    nextPlayRejection: null,
    addEventListener(event, fn) {
      if (!listeners.has(event)) listeners.set(event, new Set())
      listeners.get(event).add(fn)
    },
    removeEventListener(event, fn) {
      listeners.get(event)?.delete(fn)
    },
    emit(event) {
      for (const fn of listeners.get(event) || []) {
        fn()
      }
    },
    load() {
      this.loadCalls += 1
    },
    play() {
      this.playCalls += 1
      if (this.nextPlayRejection) {
        const err = this.nextPlayRejection
        this.nextPlayRejection = null
        return Promise.reject(err)
      }
      this.paused = false
      this.ended = false
      this.emit('playing')
      return Promise.resolve()
    },
    pause() {
      this.pauseCalls += 1
      this.paused = true
      this.emit('pause')
    },
  }
}

function createHarness(songs, initialState = {}) {
  const audio = createMockAudio()
  const signedRequests = []
  const revokedUrls = []
  const recordedPlays = []

  const playerState = {
    currentSongId: songs[0]?.id || null,
    queueIds: songs.map((s) => s.id),
    isPlaying: false,
    isBuffering: false,
    playbackError: null,
    currentTime: 0,
    duration: songs[0]?.duration || 0,
    restorePosition: null,
    repeatMode: 'all',
    shuffle: false,
    playSessionId: 1,
    setIsPlaying(v) {
      this.isPlaying = v
    },
    setBuffering(v) {
      this.isBuffering = v
    },
    setPlaybackError(msg) {
      this.playbackError = msg
    },
    syncCurrentTime(t) {
      this.currentTime = t
    },
    syncDuration(d) {
      this.duration = d
    },
    clearRestorePosition() {
      this.restorePosition = null
    },
    seekTo(t) {
      this.currentTime = t
    },
    bumpPlaySession() {
      this.playSessionId += 1
    },
    tickSecond() {},
    nextSong({ autoAdvance = false } = {}) {
      const idx = this.queueIds.indexOf(this.currentSongId)
      const isLast = idx === -1 || idx === this.queueIds.length - 1
      if (isLast && this.repeatMode === 'off' && autoAdvance) {
        this.isPlaying = false
        this.currentTime = 0
        return
      }
      const nextIdx = isLast ? 0 : idx + 1
      this.currentSongId = this.queueIds[nextIdx]
      this.currentTime = 0
      this.isPlaying = true
      this.playSessionId += 1
    },
    prevSong() {
      if (this.currentTime > 3) {
        this.currentTime = 0
        return
      }
      const idx = this.queueIds.indexOf(this.currentSongId)
      const prevIdx = idx <= 0 ? this.queueIds.length - 1 : idx - 1
      this.currentSongId = this.queueIds[prevIdx]
      this.currentTime = 0
      this.isPlaying = true
      this.playSessionId += 1
    },
    ...initialState,
  }

  const libraryState = {
    getSongById: (id) => songs.find((s) => s.id === id) || null,
    recordMeaningfulPlay: (id) => recordedPlays.push(id),
  }

  const uiState = {
    sleepTimerMode: null,
    cancelSleepTimer() {
      this.sleepTimerMode = null
    },
  }

  let offlineUrlMap = new Map()
  let online = true

  const controller = createAudioController({
    getAudio: () => audio,
    getUserId: () => 'user-1',
    getOfflineAudioBlobUrl: async (_uid, songId) =>
      offlineUrlMap.get(songId) || null,
    getSignedStorageUrlWithMeta: async (_bucket, path, opts = {}) => {
      signedRequests.push({ path, forceRefresh: Boolean(opts.forceRefresh) })
      return {
        url: `https://example.supabase.co/storage/v1/object/sign/songs/${path}?t=${signedRequests.length}`,
        expiresAt: Date.now() + 3600 * 1000,
      }
    },
    revokeObjectUrl: (url) => revokedUrls.push(url),
    getIsOnline: () => online,
    getPlayerStore: () => playerState,
    getLibraryStore: () => libraryState,
    getUiStore: () => uiState,
  })

  const cleanup = controller.init()
  return {
    audio,
    controller,
    playerState,
    uiState,
    signedRequests,
    revokedUrls,
    recordedPlays,
    setOfflineUrl: (songId, url) => offlineUrlMap.set(songId, url),
    setOnline: (val) => {
      online = val
    },
    cleanup,
  }
}

const TRACKS = [
  { id: 's1', title: 'Track 1', duration: 200, storagePath: 'u1/s1.mp3' },
  { id: 's2', title: 'Track 2', duration: 210, storagePath: 'u1/s2.mp3' },
  { id: 's3', title: 'Track 3', duration: 190, storagePath: 'u1/s3.mp3' },
]

test('peekNextSongId respects repeatMode off, all, and one', () => {
  assert.equal(
    peekNextSongId({ queueIds: ['s1', 's2'], currentSongId: 's1', repeatMode: 'all' }),
    's2',
  )
  assert.equal(
    peekNextSongId({ queueIds: ['s1', 's2'], currentSongId: 's2', repeatMode: 'all' }),
    's1',
  )
  assert.equal(
    peekNextSongId({ queueIds: ['s1', 's2'], currentSongId: 's2', repeatMode: 'off' }),
    null,
  )
  assert.equal(
    peekNextSongId({ queueIds: ['s1', 's2'], currentSongId: 's1', repeatMode: 'one' }),
    's1',
  )
})

test('ended transitions synchronously to pre-resolved next track without waiting for React', async () => {
  const h = createHarness(TRACKS)
  h.playerState.isPlaying = true
  h.controller.syncStateChange({ currentSongId: 's1', isPlaying: true })

  // Let initial async signed URL resolution & next-track pre-resolve complete
  await new Promise((r) => setTimeout(r, 15))
  assert.equal(h.audio.src.includes('u1/s1.mp3'), true)
  assert.equal(h.controller.getPreloadedNext()?.songId, 's2')

  const playCallsBeforeEnd = h.audio.playCalls
  h.audio.ended = true
  h.audio.emit('ended')

  // Immediately inside the same tick, audio.src is swapped to s2 and play() is invoked!
  assert.equal(h.playerState.currentSongId, 's2')
  assert.equal(h.audio.src.includes('u1/s2.mp3'), true)
  assert.equal(h.audio.playCalls, playCallsBeforeEnd + 1)
  h.cleanup()
})

test('Media Session pause & play resume directly on persistent audio element without reloading', async () => {
  const h = createHarness(TRACKS)
  const handlers = {}
  const mockMediaSession = {
    setActionHandler(action, fn) {
      handlers[action] = fn
    },
  }
  const unregister = registerMediaSessionHandlers(
    mockMediaSession,
    h.controller,
    () => h.playerState,
  )

  h.playerState.isPlaying = true
  h.controller.syncStateChange({ currentSongId: 's1', isPlaying: true })
  await new Promise((r) => setTimeout(r, 15))

  const loadsBeforePause = h.audio.loadCalls
  const requestsBeforePause = h.signedRequests.length

  // Pause via notification / lock-screen button
  handlers.pause()
  assert.equal(h.audio.paused, true)
  assert.equal(h.playerState.isPlaying, false)

  // Resume via lock-screen / notification Play button
  handlers.play()
  assert.equal(h.audio.paused, false)
  assert.equal(h.playerState.isPlaying, true)
  // Crucial: did NOT call audio.load() or request a new signed URL
  assert.equal(h.audio.loadCalls, loadsBeforePause)
  assert.equal(h.signedRequests.length, requestsBeforePause)

  unregister()
  h.cleanup()
})

test('Media Session seekto, seekforward, seekbackward, nexttrack, and previoustrack work reliably', async () => {
  const h = createHarness(TRACKS)
  const handlers = {}
  const unregister = registerMediaSessionHandlers(
    {
      setActionHandler(action, fn) {
        handlers[action] = fn
      },
    },
    h.controller,
    () => h.playerState,
  )

  h.playerState.isPlaying = true
  h.controller.syncStateChange({ currentSongId: 's1', isPlaying: true })
  await new Promise((r) => setTimeout(r, 15))

  handlers.seekto({ seekTime: 45 })
  assert.equal(h.audio.currentTime, 45)
  assert.equal(h.playerState.currentTime, 45)

  handlers.seekforward({ seekOffset: 10 })
  assert.equal(h.audio.currentTime, 55)

  handlers.seekbackward({ seekOffset: 15 })
  assert.equal(h.audio.currentTime, 40)

  // Previous when > 3s restarts current track to 0
  handlers.previoustrack()
  assert.equal(h.playerState.currentSongId, 's1')
  assert.equal(h.audio.currentTime, 0)

  // Previous when <= 3s moves to s3
  handlers.previoustrack()
  await new Promise((r) => setTimeout(r, 15))
  assert.equal(h.playerState.currentSongId, 's3')

  // Next wraps back to s1
  handlers.nexttrack()
  await new Promise((r) => setTimeout(r, 15))
  assert.equal(h.playerState.currentSongId, 's1')

  unregister()
  h.cleanup()
})

test('NotAllowedError from audio.play() is handled cleanly', async () => {
  const h = createHarness(TRACKS)
  h.playerState.isPlaying = true
  h.audio.nextPlayRejection = Object.assign(new Error('Blocked'), {
    name: 'NotAllowedError',
  })

  h.controller.syncStateChange({ currentSongId: 's1', isPlaying: true })
  await new Promise((r) => setTimeout(r, 15))

  assert.equal(h.playerState.isPlaying, false)
  assert.equal(
    h.playerState.playbackError,
    'Tap Play to start audio on this device.',
  )
  h.cleanup()
})

test('expired signed URL recovers automatically on audio error event', async () => {
  const h = createHarness(TRACKS)
  h.playerState.isPlaying = true
  h.controller.syncStateChange({ currentSongId: 's1', isPlaying: true })
  await new Promise((r) => setTimeout(r, 15))

  h.audio.currentTime = 72
  h.playerState.currentTime = 72
  h.audio.emit('error')

  await new Promise((r) => setTimeout(r, 15))
  const refreshCall = h.signedRequests.find((r) => r.forceRefresh)
  assert.ok(refreshCall, 'expected forced signed URL refresh on audio error')
  assert.equal(h.audio.paused, false)
  h.cleanup()
})

test('offline saved track plays directly from blob URL without signed URL network calls', async () => {
  const h = createHarness(TRACKS)
  h.setOfflineUrl('s1', 'blob:offline-s1')
  h.setOnline(false)
  h.playerState.isPlaying = true

  h.controller.syncStateChange({ currentSongId: 's1', isPlaying: true })
  await new Promise((r) => setTimeout(r, 15))

  assert.equal(h.audio.src, 'blob:offline-s1')
  assert.equal(h.signedRequests.length, 0)
  h.cleanup()
})

test('buildMediaArtworkList falls back to PNG icons instead of SVG data URIs', () => {
  const fallback = buildMediaArtworkList('data:image/svg+xml;utf8,<svg></svg>')
  assert.equal(fallback[0].src, '/icons/icon-192.png')
  assert.equal(fallback[0].type, 'image/png')

  const jpeg = buildMediaArtworkList('https://example.supabase.co/art.jpg')
  assert.equal(jpeg[0].src, 'https://example.supabase.co/art.jpg')
  assert.equal(jpeg[1].src, '/icons/icon-192.png')
})
