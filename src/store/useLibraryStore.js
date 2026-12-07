import { create } from 'zustand'
import {
  SAMPLE_LIKED_IDS,
  SAMPLE_PLAYLISTS,
  SAMPLE_RECENT_IDS,
  SAMPLE_SONGS,
} from '../data/sampleLibrary'
import { isSupabaseConfigured } from '../lib/supabase'
import {
  addFavourite,
  fetchFavourites,
  removeFavourite,
} from '../services/favouriteService'
import {
  clearCloudListeningHistory,
  fetchListeningHistory,
  recordListeningEvent,
} from '../services/historyService'
import {
  fetchPlaybackState,
  loadLocalPlaybackFallback,
} from '../services/playbackStateService'
import {
  addSongsToCloudPlaylist,
  createCloudPlaylist,
  deleteCloudPlaylist,
  fetchPlaylistsWithSongs,
  removeSongFromCloudPlaylist,
  reorderCloudPlaylistSongs,
  updateCloudPlaylist,
  uploadPlaylistArtwork,
} from '../services/playlistService'
import { deleteSongTrack, fetchUserSongs } from '../services/songService'
import { clearSignedUrlCache } from '../services/storageService'
import { useAuthStore } from './useAuthStore'
import { usePlayerStore } from './usePlayerStore'
import { useToastStore } from './useToastStore'

function deriveRecentIds(historyEntries, validSongIdsSet) {
  const seen = new Set()
  const recent = []
  for (const entry of historyEntries || []) {
    if (!entry?.songId || seen.has(entry.songId)) continue
    if (validSongIdsSet && !validSongIdsSet.has(entry.songId)) continue
    seen.add(entry.songId)
    recent.push(entry.songId)
    if (recent.length >= 20) break
  }
  return recent
}

const SAMPLE_HISTORY = SAMPLE_RECENT_IDS.map((songId, idx) => ({
  id: `sample-hist-${idx}`,
  songId,
  playedAt: new Date(Date.now() - idx * 3600 * 1000).toISOString(),
}))

export const useLibraryStore = create((set, get) => ({
  songs: isSupabaseConfigured ? [] : SAMPLE_SONGS,
  playlists: isSupabaseConfigured ? [] : SAMPLE_PLAYLISTS,
  likedIds: isSupabaseConfigured ? [] : SAMPLE_LIKED_IDS,
  historyEntries: isSupabaseConfigured ? [] : SAMPLE_HISTORY,
  recentIds: isSupabaseConfigured ? [] : SAMPLE_RECENT_IDS,
  isLoading: false,
  error: null,
  hasLoadedCloud: false,
  lastSyncedAt: 0,

  loadCloudLibrary: async (userId) => {
    if (!isSupabaseConfigured || !userId) return
    set({ isLoading: true, error: null })
    try {
      const [songs, likedIds, playlists, historyEntries, remoteState] =
        await Promise.all([
          fetchUserSongs(userId),
          fetchFavourites(userId),
          fetchPlaylistsWithSongs(userId),
          fetchListeningHistory(userId),
          fetchPlaybackState(userId).catch(() => null),
        ])

      const validSongSet = new Set(songs.map((s) => s.id))
      const cleanLiked = likedIds.filter((id) => validSongSet.has(id))
      const cleanPlaylists = playlists.map((pl) => ({
        ...pl,
        songIds: pl.songIds.filter((id) => validSongSet.has(id)),
      }))
      const cleanHistory = historyEntries.filter((e) =>
        validSongSet.has(e.songId),
      )

      const localFallback = loadLocalPlaybackFallback(userId)
      const chosenState =
        remoteState?.currentSongId || (remoteState?.queueSongIds?.length || 0) > 0
          ? remoteState
          : localFallback || remoteState

      set({
        songs,
        likedIds: cleanLiked,
        playlists: cleanPlaylists,
        historyEntries: cleanHistory,
        recentIds: deriveRecentIds(cleanHistory, validSongSet),
        isLoading: false,
        hasLoadedCloud: true,
        lastSyncedAt: Date.now(),
        error: null,
      })

      usePlayerStore.getState().hydratePlaybackState(chosenState, songs, {
        serverUpdatedAt: remoteState?.updatedAt || null,
      })
    } catch (err) {
      set({
        isLoading: false,
        hasLoadedCloud: true,
        error: err.message || 'Failed to load your music library.',
      })
    }
  },

  refreshCloudCollections: async (userId) => {
    if (!isSupabaseConfigured || !userId || !get().hasLoadedCloud) return
    try {
      const [songs, likedIds, playlists, historyEntries] = await Promise.all([
        fetchUserSongs(userId),
        fetchFavourites(userId),
        fetchPlaylistsWithSongs(userId),
        fetchListeningHistory(userId),
      ])

      const validSongSet = new Set(songs.map((s) => s.id))
      const cleanLiked = likedIds.filter((id) => validSongSet.has(id))
      const cleanPlaylists = playlists.map((pl) => ({
        ...pl,
        songIds: pl.songIds.filter((id) => validSongSet.has(id)),
      }))
      const cleanHistory = historyEntries.filter((e) =>
        validSongSet.has(e.songId),
      )

      set({
        songs,
        likedIds: cleanLiked,
        playlists: cleanPlaylists,
        historyEntries: cleanHistory,
        recentIds: deriveRecentIds(cleanHistory, validSongSet),
        lastSyncedAt: Date.now(),
      })

      usePlayerStore.getState().syncWithLibrary(songs)
    } catch {
      // Keep existing cached state during transient background sync failures
    }
  },

  addUploadedSong: (song) => {
    if (!song) return
    set((state) => {
      const nextSongs = [song, ...state.songs.filter((s) => s.id !== song.id)]
      return { songs: nextSongs }
    })
    usePlayerStore.getState().syncWithLibrary(get().songs)
  },

  deleteCloudSong: async (song) => {
    await deleteSongTrack(song)
    set((state) => {
      const nextHistory = state.historyEntries.filter(
        (e) => e.songId !== song.id,
      )
      return {
        songs: state.songs.filter((s) => s.id !== song.id),
        likedIds: state.likedIds.filter((id) => id !== song.id),
        recentIds: state.recentIds.filter((id) => id !== song.id),
        historyEntries: nextHistory,
        playlists: state.playlists.map((pl) => ({
          ...pl,
          songIds: pl.songIds.filter((id) => id !== song.id),
        })),
      }
    })
    usePlayerStore.getState().removeSongReferences(song.id)
    useToastStore.getState().showToast(`Deleted "${song.title}"`)
  },

  resetLibrary: () => {
    clearSignedUrlCache()
    if (!isSupabaseConfigured) return
    set({
      songs: [],
      playlists: [],
      likedIds: [],
      historyEntries: [],
      recentIds: [],
      isLoading: false,
      error: null,
      hasLoadedCloud: false,
      lastSyncedAt: 0,
    })
    usePlayerStore.getState().resetPlayer()
  },

  toggleLike: async (songId) => {
    const userId = useAuthStore.getState().user?.id
    const prevLiked = get().likedIds
    const wasLiked = prevLiked.includes(songId)
    const nextLiked = wasLiked
      ? prevLiked.filter((id) => id !== songId)
      : [songId, ...prevLiked]

    set({ likedIds: nextLiked })

    if (!isSupabaseConfigured || !userId) return

    try {
      if (wasLiked) {
        await removeFavourite(userId, songId)
      } else {
        await addFavourite(userId, songId)
      }
    } catch (err) {
      set({ likedIds: prevLiked })
      useToastStore
        .getState()
        .showToast(err.message || 'Could not update Liked Songs.', 'error')
    }
  },

  recordMeaningfulPlay: async (songId) => {
    if (!songId) return
    const userId = useAuthStore.getState().user?.id
    const tempId = `temp-${Date.now()}`
    const playedAt = new Date().toISOString()

    set((state) => {
      const nextHistory = [{ id: tempId, songId, playedAt }, ...state.historyEntries].slice(
        0,
        500,
      )
      return {
        historyEntries: nextHistory,
        recentIds: [songId, ...state.recentIds.filter((id) => id !== songId)].slice(
          0,
          20,
        ),
        songs: state.songs.map((s) =>
          s.id === songId ? { ...s, playCount: (s.playCount || 0) + 1 } : s,
        ),
      }
    })

    if (!isSupabaseConfigured || !userId) return

    try {
      const saved = await recordListeningEvent(userId, songId)
      if (saved) {
        set((state) => ({
          historyEntries: state.historyEntries.map((entry) =>
            entry.id === tempId ? saved : entry,
          ),
        }))
      }
    } catch {
      // Keep local view without interrupting audio playback
    }
  },

  clearHistory: async () => {
    const userId = useAuthStore.getState().user?.id
    const prevHistory = get().historyEntries
    const prevRecent = get().recentIds

    set({ historyEntries: [], recentIds: [] })

    if (!isSupabaseConfigured || !userId) {
      useToastStore.getState().showToast('Listening history cleared')
      return
    }

    try {
      await clearCloudListeningHistory(userId)
      useToastStore.getState().showToast('Listening history cleared')
    } catch (err) {
      set({ historyEntries: prevHistory, recentIds: prevRecent })
      useToastStore
        .getState()
        .showToast(err.message || 'Failed to clear listening history.', 'error')
    }
  },

  createPlaylist: async ({ name, description = '' }) => {
    const trimmed = name.trim()
    if (!trimmed) return null

    const userId = useAuthStore.getState().user?.id
    if (isSupabaseConfigured && userId) {
      try {
        const created = await createCloudPlaylist({
          userId,
          name: trimmed,
          description,
        })
        set((state) => ({ playlists: [created, ...state.playlists] }))
        useToastStore.getState().showToast(`Created playlist "${created.name}"`)
        return created
      } catch (err) {
        useToastStore
          .getState()
          .showToast(err.message || 'Failed to create playlist.', 'error')
        return null
      }
    }

    const id = `pl-${Date.now()}`
    const newPlaylist = {
      id,
      name: trimmed,
      description: description.trim(),
      artworkUrl: null,
      songIds: [],
      createdAt: new Date().toISOString(),
    }
    set((state) => ({ playlists: [newPlaylist, ...state.playlists] }))
    useToastStore.getState().showToast(`Created playlist "${newPlaylist.name}"`)
    return newPlaylist
  },

  renamePlaylist: async (playlistId, name, description) => {
    const userId = useAuthStore.getState().user?.id
    const prevPlaylists = get().playlists

    set((state) => ({
      playlists: state.playlists.map((pl) =>
        pl.id === playlistId
          ? {
              ...pl,
              name: name.trim() || pl.name,
              description:
                description !== undefined ? description.trim() : pl.description,
            }
          : pl,
      ),
    }))

    if (!isSupabaseConfigured || !userId) {
      useToastStore.getState().showToast('Playlist updated')
      return
    }

    try {
      await updateCloudPlaylist({ userId, playlistId, name, description })
      useToastStore.getState().showToast('Playlist updated')
    } catch (err) {
      set({ playlists: prevPlaylists })
      useToastStore
        .getState()
        .showToast(err.message || 'Failed to update playlist.', 'error')
    }
  },

  uploadPlaylistCover: async (playlistId, file) => {
    const userId = useAuthStore.getState().user?.id
    const playlist = get().playlists.find((p) => p.id === playlistId)
    if (!playlist) return

    if (!isSupabaseConfigured || !userId) {
      const previewUrl = URL.createObjectURL(file)
      set((state) => ({
        playlists: state.playlists.map((pl) =>
          pl.id === playlistId ? { ...pl, artworkUrl: previewUrl } : pl,
        ),
      }))
      return
    }

    try {
      const { artworkPath, artworkUrl } = await uploadPlaylistArtwork({
        userId,
        playlistId,
        file,
        previousArtworkPath: playlist.artworkPath,
      })
      set((state) => ({
        playlists: state.playlists.map((pl) =>
          pl.id === playlistId ? { ...pl, artworkPath, artworkUrl } : pl,
        ),
      }))
      useToastStore.getState().showToast('Playlist artwork updated')
    } catch (err) {
      useToastStore
        .getState()
        .showToast(err.message || 'Failed to upload playlist artwork.', 'error')
    }
  },

  deletePlaylist: async (playlistId) => {
    const userId = useAuthStore.getState().user?.id
    const prevPlaylists = get().playlists
    const target = prevPlaylists.find((pl) => pl.id === playlistId)
    if (!target) return

    set((state) => ({
      playlists: state.playlists.filter((pl) => pl.id !== playlistId),
    }))

    if (!isSupabaseConfigured || !userId) {
      useToastStore.getState().showToast(`Deleted "${target.name}"`)
      return
    }

    try {
      await deleteCloudPlaylist({ userId, playlist: target })
      useToastStore.getState().showToast(`Deleted "${target.name}"`)
    } catch (err) {
      set({ playlists: prevPlaylists })
      useToastStore
        .getState()
        .showToast(err.message || 'Failed to delete playlist.', 'error')
    }
  },

  addSongsToPlaylist: async (playlistId, songIds) => {
    const userId = useAuthStore.getState().user?.id
    const prevPlaylists = get().playlists
    const target = prevPlaylists.find((pl) => pl.id === playlistId)
    if (!target) return

    const existingSet = new Set(target.songIds)
    const uniqueNew = Array.from(new Set(songIds || [])).filter(
      (id) => id && !existingSet.has(id),
    )
    if (uniqueNew.length === 0) {
      useToastStore
        .getState()
        .showToast(`Already in "${target.name}"`)
      return
    }

    set((state) => ({
      playlists: state.playlists.map((pl) =>
        pl.id === playlistId
          ? { ...pl, songIds: [...pl.songIds, ...uniqueNew] }
          : pl,
      ),
    }))

    if (!isSupabaseConfigured || !userId) {
      useToastStore
        .getState()
        .showToast(
          `Added ${uniqueNew.length} ${uniqueNew.length === 1 ? 'song' : 'songs'} to "${target.name}"`,
        )
      return
    }

    try {
      await addSongsToCloudPlaylist({
        userId,
        playlistId,
        songIdsToAdd: uniqueNew,
        existingSongIds: target.songIds,
      })
      useToastStore
        .getState()
        .showToast(
          `Added ${uniqueNew.length} ${uniqueNew.length === 1 ? 'song' : 'songs'} to "${target.name}"`,
        )
    } catch (err) {
      set({ playlists: prevPlaylists })
      useToastStore
        .getState()
        .showToast(err.message || 'Failed to add songs to playlist.', 'error')
    }
  },

  addSongToPlaylist: (playlistId, songId) =>
    get().addSongsToPlaylist(playlistId, [songId]),

  removeSongFromPlaylist: async (playlistId, songId) => {
    const userId = useAuthStore.getState().user?.id
    const prevPlaylists = get().playlists
    const target = prevPlaylists.find((pl) => pl.id === playlistId)
    if (!target) return

    const remaining = target.songIds.filter((id) => id !== songId)

    set((state) => ({
      playlists: state.playlists.map((pl) =>
        pl.id === playlistId ? { ...pl, songIds: remaining } : pl,
      ),
    }))

    if (!isSupabaseConfigured || !userId) return

    try {
      await removeSongFromCloudPlaylist({
        userId,
        playlistId,
        songId,
        remainingOrderedSongIds: remaining,
      })
    } catch (err) {
      set({ playlists: prevPlaylists })
      useToastStore
        .getState()
        .showToast(err.message || 'Failed to remove song from playlist.', 'error')
    }
  },

  reorderPlaylistSongs: async (playlistId, orderedSongIds) => {
    const userId = useAuthStore.getState().user?.id
    const prevPlaylists = get().playlists

    set((state) => ({
      playlists: state.playlists.map((pl) =>
        pl.id === playlistId ? { ...pl, songIds: orderedSongIds } : pl,
      ),
    }))

    if (!isSupabaseConfigured || !userId) return

    try {
      await reorderCloudPlaylistSongs({
        userId,
        playlistId,
        orderedSongIds,
      })
    } catch (err) {
      set({ playlists: prevPlaylists })
      useToastStore
        .getState()
        .showToast(err.message || 'Failed to reorder playlist.', 'error')
    }
  },

  movePlaylistSong: (playlistId, fromIndex, toIndex) => {
    const target = get().playlists.find((pl) => pl.id === playlistId)
    if (!target) return
    if (
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= target.songIds.length ||
      toIndex >= target.songIds.length ||
      fromIndex === toIndex
    ) {
      return
    }
    const nextIds = [...target.songIds]
    const [moved] = nextIds.splice(fromIndex, 1)
    nextIds.splice(toIndex, 0, moved)
    get().reorderPlaylistSongs(playlistId, nextIds)
  },

  getSongById: (songId) => get().songs.find((s) => s.id === songId) || null,
}))
