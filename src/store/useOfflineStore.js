import { create } from 'zustand'
import {
  clearUserOfflineTracks,
  getBrowserStorageEstimate,
  listUserOfflineTracks,
  removeOfflineTrack,
  saveSongForOffline,
} from '../services/offlineStorageService'
import { useToastStore } from './useToastStore'

export const useOfflineStore = create((set, get) => ({
  offlineSongIds: [],
  offlineSizesById: {},
  downloadingIds: [],
  totalOfflineBytes: 0,
  storageEstimate: null,

  loadOfflineIndex: async (userId) => {
    if (!userId) {
      set({
        offlineSongIds: [],
        offlineSizesById: {},
        downloadingIds: [],
        totalOfflineBytes: 0,
      })
      return
    }

    try {
      const [tracks, estimate] = await Promise.all([
        listUserOfflineTracks(userId),
        getBrowserStorageEstimate(),
      ])

      const sizes = {}
      let total = 0
      const ids = []
      for (const t of tracks) {
        ids.push(t.songId)
        sizes[t.songId] = t.fileSize || 0
        total += t.fileSize || 0
      }

      set({
        offlineSongIds: ids,
        offlineSizesById: sizes,
        totalOfflineBytes: total,
        storageEstimate: estimate,
      })
    } catch {
      // Ignore if IndexedDB is unavailable in private browsing
    }
  },

  saveTrackOffline: async (userId, song) => {
    if (!userId || !song?.id) return
    if (
      get().offlineSongIds.includes(song.id) ||
      get().downloadingIds.includes(song.id)
    ) {
      return
    }

    set((state) => ({
      downloadingIds: [...state.downloadingIds, song.id],
    }))

    try {
      const res = await saveSongForOffline({ userId, song })
      await get().loadOfflineIndex(userId)
      if (!res.alreadySaved) {
        useToastStore
          .getState()
          .showToast(`Saved "${song.title}" for offline playback`)
      }
    } catch (err) {
      useToastStore
        .getState()
        .showToast(err.message || 'Could not save track offline.', 'error')
    } finally {
      set((state) => ({
        downloadingIds: state.downloadingIds.filter((id) => id !== song.id),
      }))
    }
  },

  removeTrackOffline: async (userId, songId, songTitle = 'Track') => {
    if (!userId || !songId) return
    try {
      await removeOfflineTrack(userId, songId)
      await get().loadOfflineIndex(userId)
      useToastStore
        .getState()
        .showToast(`Removed "${songTitle}" from offline storage`)
    } catch (err) {
      useToastStore
        .getState()
        .showToast(err.message || 'Failed to remove offline track.', 'error')
    }
  },

  clearAllOffline: async (userId) => {
    if (!userId) return
    try {
      await clearUserOfflineTracks(userId)
      await get().loadOfflineIndex(userId)
      useToastStore.getState().showToast('Cleared all offline music')
    } catch (err) {
      useToastStore
        .getState()
        .showToast(err.message || 'Failed to clear offline storage.', 'error')
    }
  },

  resetOfflineMemory: () =>
    set({
      offlineSongIds: [],
      offlineSizesById: {},
      downloadingIds: [],
      totalOfflineBytes: 0,
    }),
}))
