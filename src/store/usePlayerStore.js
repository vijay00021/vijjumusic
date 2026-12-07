import { create } from 'zustand'
import { SAMPLE_SONGS } from '../data/sampleLibrary'
import { isSupabaseConfigured } from '../lib/supabase'
import { useLibraryStore } from './useLibraryStore'

function shuffleArray(items, avoidFirstId = null) {
  const arr = [...items]
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  // Avoid repeating the just-finished song first when wrapping a shuffled queue
  if (avoidFirstId && arr.length > 1 && arr[0] === avoidFirstId) {
    const swapIdx = 1 + Math.floor(Math.random() * (arr.length - 1))
    ;[arr[0], arr[swapIdx]] = [arr[swapIdx], arr[0]]
  }
  return arr
}

function nowMs() {
  return Date.now()
}

export const usePlayerStore = create((set, get) => ({
  currentSongId: isSupabaseConfigured ? null : SAMPLE_SONGS[0].id,
  queueIds: isSupabaseConfigured ? [] : SAMPLE_SONGS.map((s) => s.id),
  unshuffledQueueIds: isSupabaseConfigured ? [] : SAMPLE_SONGS.map((s) => s.id),
  isPlaying: false,
  isBuffering: false,
  playbackError: null,
  currentTime: 0,
  duration: 0,
  seekRequest: null,
  restorePosition: null,
  volume: 0.85,
  isMuted: false,
  shuffle: false,
  repeatMode: 'all', // 'off' | 'all' | 'one'
  queueOpen: false,

  // Playback sync metadata
  hasHydratedPlayback: !isSupabaseConfigured,
  lastLocalInteractionAt: 0,
  lastServerUpdatedAt: null,
  queueRevision: 0,
  playSessionId: 0,

  hydratePlaybackState: (saved, songs, { serverUpdatedAt = null } = {}) =>
    set((state) => {
      const validSet = new Set((songs || []).map((s) => s.id))
      const savedQueue = (saved?.queueSongIds || []).filter((id) =>
        validSet.has(id),
      )
      const fallbackQueue = (songs || []).map((s) => s.id)
      const nextQueue = savedQueue.length > 0 ? savedQueue : fallbackQueue

      const candidateSongId = validSet.has(saved?.currentSongId)
        ? saved.currentSongId
        : nextQueue[0] || null

      const targetSong = (songs || []).find((s) => s.id === candidateSongId)
      const maxDur = targetSong?.duration || 0
      const clampedPos =
        candidateSongId && Number.isFinite(saved?.positionSeconds)
          ? Math.max(
              0,
              Math.min(
                saved.positionSeconds,
                maxDur > 0 ? maxDur : saved.positionSeconds,
              ),
            )
          : 0

      return {
        queueIds: nextQueue,
        unshuffledQueueIds: nextQueue,
        currentSongId: candidateSongId,
        currentTime: clampedPos,
        duration: maxDur,
        restorePosition:
          candidateSongId && clampedPos > 0
            ? { songId: candidateSongId, time: clampedPos, nonce: nowMs() }
            : null,
        shuffle: Boolean(saved?.shuffle),
        repeatMode: ['off', 'all', 'one'].includes(saved?.repeatMode)
          ? saved.repeatMode
          : state.repeatMode,
        isPlaying: false, // Never bypass browser autoplay restrictions on restore
        hasHydratedPlayback: true,
        lastServerUpdatedAt: serverUpdatedAt || state.lastServerUpdatedAt,
      }
    }),

  markServerSynced: (updatedAt) =>
    set({
      lastServerUpdatedAt: updatedAt || new Date().toISOString(),
    }),

  syncWithLibrary: (songs) =>
    set((state) => {
      const validSet = new Set((songs || []).map((s) => s.id))
      const filteredQueue = state.queueIds.filter((id) => validSet.has(id))
      const nextQueue =
        filteredQueue.length > 0
          ? filteredQueue
          : (songs || []).map((s) => s.id)
      const nextCurrentId = validSet.has(state.currentSongId)
        ? state.currentSongId
        : nextQueue[0] || null

      return {
        queueIds: nextQueue,
        unshuffledQueueIds:
          state.unshuffledQueueIds.filter((id) => validSet.has(id)).length > 0
            ? state.unshuffledQueueIds.filter((id) => validSet.has(id))
            : nextQueue,
        currentSongId: nextCurrentId,
        isPlaying: nextCurrentId ? state.isPlaying : false,
      }
    }),

  removeSongReferences: (songId) =>
    set((state) => {
      const nextQueue = state.queueIds.filter((id) => id !== songId)
      const nextUnshuffled = state.unshuffledQueueIds.filter(
        (id) => id !== songId,
      )
      const wasCurrent = state.currentSongId === songId
      return {
        queueIds: nextQueue,
        unshuffledQueueIds: nextUnshuffled,
        currentSongId: wasCurrent ? nextQueue[0] || null : state.currentSongId,
        isPlaying: wasCurrent ? false : state.isPlaying,
        currentTime: wasCurrent ? 0 : state.currentTime,
        lastLocalInteractionAt: nowMs(),
        queueRevision: state.queueRevision + 1,
      }
    }),

  resetPlayer: () =>
    set({
      currentSongId: null,
      queueIds: [],
      unshuffledQueueIds: [],
      isPlaying: false,
      isBuffering: false,
      playbackError: null,
      currentTime: 0,
      duration: 0,
      seekRequest: null,
      restorePosition: null,
      hasHydratedPlayback: !isSupabaseConfigured,
      lastServerUpdatedAt: null,
      lastLocalInteractionAt: 0,
    }),

  playSong: (songId, contextSongIds = null) => {
    const library = useLibraryStore.getState()
    const target = library.getSongById(songId)
    if (!target) return

    let nextQueue = get().queueIds
    let nextUnshuffled = get().unshuffledQueueIds

    if (Array.isArray(contextSongIds) && contextSongIds.length > 0) {
      nextUnshuffled = [...contextSongIds]
      if (get().shuffle) {
        const rest = shuffleArray(contextSongIds.filter((id) => id !== songId))
        nextQueue = [songId, ...rest]
      } else {
        nextQueue = [...contextSongIds]
      }
    } else if (!nextQueue.includes(songId)) {
      nextQueue = [...nextQueue, songId]
      nextUnshuffled = [...nextUnshuffled, songId]
    }

    set((state) => ({
      currentSongId: songId,
      queueIds: nextQueue,
      unshuffledQueueIds: nextUnshuffled,
      currentTime: 0,
      duration: target.duration || 0,
      restorePosition: null,
      playbackError: null,
      isPlaying: true,
      lastLocalInteractionAt: nowMs(),
      queueRevision: state.queueRevision + 1,
      playSessionId: state.playSessionId + 1,
    }))
  },

  playList: (songIds, { startIndex = 0, shuffle = false } = {}) => {
    if (!Array.isArray(songIds) || songIds.length === 0) return
    const unshuffled = [...songIds]
    const ordered = shuffle ? shuffleArray(songIds) : [...songIds]
    const startId = ordered[startIndex] || ordered[0]
    const target = useLibraryStore.getState().getSongById(startId)
    set((state) => ({
      queueIds: ordered,
      unshuffledQueueIds: unshuffled,
      currentSongId: startId,
      currentTime: 0,
      duration: target?.duration || 0,
      restorePosition: null,
      playbackError: null,
      isPlaying: true,
      shuffle,
      lastLocalInteractionAt: nowMs(),
      queueRevision: state.queueRevision + 1,
      playSessionId: state.playSessionId + 1,
    }))
  },

  togglePlay: () =>
    set((state) => ({
      isPlaying: state.currentSongId ? !state.isPlaying : false,
      playbackError: null,
      lastLocalInteractionAt: nowMs(),
    })),

  setIsPlaying: (isPlaying) => set({ isPlaying }),
  setBuffering: (isBuffering) => set({ isBuffering }),
  setPlaybackError: (playbackError) => set({ playbackError }),
  syncCurrentTime: (currentTime) => set({ currentTime }),
  syncDuration: (duration) => set({ duration }),
  clearRestorePosition: () => set({ restorePosition: null }),

  seekTo: (seconds) => {
    const current = useLibraryStore
      .getState()
      .getSongById(get().currentSongId)
    const max = get().duration || current?.duration || 0
    const clamped = Math.max(0, Math.min(seconds, max))
    set({
      currentTime: clamped,
      restorePosition: null,
      seekRequest: { time: clamped, nonce: nowMs() },
      lastLocalInteractionAt: nowMs(),
    })
  },

  tickSecond: () => {
    const { isPlaying, currentSongId, currentTime, repeatMode } = get()
    if (!isPlaying || !currentSongId) return
    const song = useLibraryStore.getState().getSongById(currentSongId)
    if (!song) return

    if (currentTime + 1 < (song.duration || 0)) {
      set({ currentTime: currentTime + 1 })
      return
    }

    if (repeatMode === 'one') {
      set({ currentTime: 0 })
      return
    }

    get().nextSong({ autoAdvance: true })
  },

  nextSong: ({ autoAdvance = false } = {}) => {
    const { queueIds, currentSongId, repeatMode, shuffle } = get()
    if (queueIds.length === 0) return

    const idx = queueIds.indexOf(currentSongId)
    const isLast = idx === -1 || idx === queueIds.length - 1

    if (isLast && repeatMode === 'off' && autoAdvance) {
      set({
        isPlaying: false,
        currentTime: 0,
        lastLocalInteractionAt: nowMs(),
      })
      return
    }

    let nextQueue = queueIds
    let nextIdx = isLast ? 0 : idx + 1

    // When wrapping around in shuffle + repeat-all, re-shuffle without repeating the ending track first
    if (isLast && shuffle && repeatMode === 'all' && queueIds.length > 1) {
      nextQueue = shuffleArray(queueIds, currentSongId)
      nextIdx = 0
    }

    const nextId = nextQueue[nextIdx]
    const target = useLibraryStore.getState().getSongById(nextId)
    set((state) => ({
      queueIds: nextQueue,
      currentSongId: nextId,
      currentTime: 0,
      duration: target?.duration || 0,
      restorePosition: null,
      playbackError: null,
      isPlaying: true,
      lastLocalInteractionAt: nowMs(),
      playSessionId: state.playSessionId + 1,
      queueRevision:
        nextQueue !== queueIds ? state.queueRevision + 1 : state.queueRevision,
    }))
  },

  prevSong: () => {
    const { queueIds, currentSongId, currentTime } = get()
    if (currentTime > 3) {
      get().seekTo(0)
      return
    }
    if (queueIds.length === 0) return
    const idx = queueIds.indexOf(currentSongId)
    const prevIdx = idx <= 0 ? queueIds.length - 1 : idx - 1
    const prevId = queueIds[prevIdx]
    const target = useLibraryStore.getState().getSongById(prevId)
    set((state) => ({
      currentSongId: prevId,
      currentTime: 0,
      duration: target?.duration || 0,
      restorePosition: null,
      playbackError: null,
      isPlaying: true,
      lastLocalInteractionAt: nowMs(),
      playSessionId: state.playSessionId + 1,
    }))
  },

  bumpPlaySession: () =>
    set((state) => ({ playSessionId: state.playSessionId + 1 })),

  toggleShuffle: () =>
    set((state) => {
      const nextShuffle = !state.shuffle
      if (!nextShuffle) {
        const currentSet = new Set(state.queueIds)
        const restored = state.unshuffledQueueIds.filter((id) =>
          currentSet.has(id),
        )
        for (const id of state.queueIds) {
          if (!restored.includes(id)) restored.push(id)
        }
        return {
          shuffle: false,
          queueIds: restored,
          lastLocalInteractionAt: nowMs(),
          queueRevision: state.queueRevision + 1,
        }
      }

      const rest = shuffleArray(
        state.queueIds.filter((id) => id !== state.currentSongId),
      )
      return {
        shuffle: true,
        unshuffledQueueIds:
          state.unshuffledQueueIds.length > 0
            ? state.unshuffledQueueIds
            : state.queueIds,
        queueIds: state.currentSongId
          ? [state.currentSongId, ...rest]
          : rest,
        lastLocalInteractionAt: nowMs(),
        queueRevision: state.queueRevision + 1,
      }
    }),

  cycleRepeat: () =>
    set((state) => {
      const order = ['off', 'all', 'one']
      const next = order[(order.indexOf(state.repeatMode) + 1) % order.length]
      return {
        repeatMode: next,
        lastLocalInteractionAt: nowMs(),
        queueRevision: state.queueRevision + 1,
      }
    }),

  setVolume: (volume) =>
    set({
      volume: Math.max(0, Math.min(1, volume)),
      isMuted: volume <= 0,
    }),

  toggleMute: () => set((state) => ({ isMuted: !state.isMuted })),

  toggleQueue: () => set((state) => ({ queueOpen: !state.queueOpen })),
  setQueueOpen: (open) => set({ queueOpen: open }),

  addToQueue: (songId) =>
    set((state) => {
      if (state.queueIds.includes(songId)) return state
      return {
        queueIds: [...state.queueIds, songId],
        unshuffledQueueIds: state.unshuffledQueueIds.includes(songId)
          ? state.unshuffledQueueIds
          : [...state.unshuffledQueueIds, songId],
        lastLocalInteractionAt: nowMs(),
        queueRevision: state.queueRevision + 1,
      }
    }),

  playNext: (songId) =>
    set((state) => {
      if (!songId) return state
      if (songId === state.currentSongId) return state
      const filtered = state.queueIds.filter((id) => id !== songId)
      const currentIdx = filtered.indexOf(state.currentSongId)
      const insertAt = currentIdx >= 0 ? currentIdx + 1 : 0
      const nextQueue = [...filtered]
      nextQueue.splice(insertAt, 0, songId)
      return {
        queueIds: nextQueue,
        unshuffledQueueIds: state.unshuffledQueueIds.includes(songId)
          ? state.unshuffledQueueIds
          : [...state.unshuffledQueueIds, songId],
        lastLocalInteractionAt: nowMs(),
        queueRevision: state.queueRevision + 1,
      }
    }),

  removeFromQueue: (index) =>
    set((state) => {
      if (index < 0 || index >= state.queueIds.length) return state
      const targetId = state.queueIds[index]
      const nextQueue = state.queueIds.filter((_, i) => i !== index)
      const nextUnshuffled = state.unshuffledQueueIds.filter(
        (id) => id !== targetId,
      )
      if (targetId === state.currentSongId && nextQueue.length > 0) {
        const replacement = nextQueue[Math.min(index, nextQueue.length - 1)]
        return {
          queueIds: nextQueue,
          unshuffledQueueIds: nextUnshuffled,
          currentSongId: replacement,
          currentTime: 0,
          restorePosition: null,
          lastLocalInteractionAt: nowMs(),
          queueRevision: state.queueRevision + 1,
        }
      }
      return {
        queueIds: nextQueue,
        unshuffledQueueIds: nextUnshuffled,
        currentSongId: nextQueue.length === 0 ? null : state.currentSongId,
        isPlaying: nextQueue.length === 0 ? false : state.isPlaying,
        lastLocalInteractionAt: nowMs(),
        queueRevision: state.queueRevision + 1,
      }
    }),

  moveQueueItem: (fromIndex, toIndex) =>
    set((state) => {
      if (
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= state.queueIds.length ||
        toIndex >= state.queueIds.length ||
        fromIndex === toIndex
      ) {
        return state
      }
      const nextQueue = [...state.queueIds]
      const [item] = nextQueue.splice(fromIndex, 1)
      nextQueue.splice(toIndex, 0, item)
      return {
        queueIds: nextQueue,
        lastLocalInteractionAt: nowMs(),
        queueRevision: state.queueRevision + 1,
      }
    }),

  clearUpcomingQueue: () =>
    set((state) => ({
      queueIds: state.currentSongId ? [state.currentSongId] : [],
      unshuffledQueueIds: state.currentSongId ? [state.currentSongId] : [],
      lastLocalInteractionAt: nowMs(),
      queueRevision: state.queueRevision + 1,
    })),

  clearQueue: () =>
    set((state) => ({
      queueIds: [],
      unshuffledQueueIds: [],
      currentSongId: null,
      isPlaying: false,
      currentTime: 0,
      duration: 0,
      restorePosition: null,
      lastLocalInteractionAt: nowMs(),
      queueRevision: state.queueRevision + 1,
    })),
}))
