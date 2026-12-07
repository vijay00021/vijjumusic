import { useEffect, useState } from 'react'
import {
  Check,
  CheckCircle2,
  DownloadCloud,
  Heart,
  ListMusic,
  ListPlus,
  ListStart,
  Loader2,
  MoreVertical,
  Plus,
  Trash2,
  X,
} from 'lucide-react'
import { useAuthStore } from '../../store/useAuthStore'
import { useLibraryStore } from '../../store/useLibraryStore'
import { useOfflineStore } from '../../store/useOfflineStore'
import { usePlayerStore } from '../../store/usePlayerStore'

export default function SongActionMenu({ song, onRequestDelete = null }) {
  const [isOpen, setIsOpen] = useState(false)
  const [showPlaylistPicker, setShowPlaylistPicker] = useState(false)
  const [newPlaylistName, setNewPlaylistName] = useState('')

  const userId = useAuthStore((s) => s.user?.id || null)
  const playlists = useLibraryStore((s) => s.playlists)
  const likedIds = useLibraryStore((s) => s.likedIds)
  const toggleLike = useLibraryStore((s) => s.toggleLike)
  const addSongsToPlaylist = useLibraryStore((s) => s.addSongsToPlaylist)
  const createPlaylist = useLibraryStore((s) => s.createPlaylist)

  const offlineSongIds = useOfflineStore((s) => s.offlineSongIds)
  const downloadingIds = useOfflineStore((s) => s.downloadingIds)
  const saveTrackOffline = useOfflineStore((s) => s.saveTrackOffline)
  const removeTrackOffline = useOfflineStore((s) => s.removeTrackOffline)

  const playNext = usePlayerStore((s) => s.playNext)
  const addToQueue = usePlayerStore((s) => s.addToQueue)

  const isLiked = likedIds.includes(song.id)
  const isOffline = offlineSongIds.includes(song.id)
  const isDownloading = downloadingIds.includes(song.id)

  useEffect(() => {
    if (!isOpen) return undefined
    const handleEsc = (e) => {
      if (e.key === 'Escape') {
        setIsOpen(false)
        setShowPlaylistPicker(false)
      }
    }
    window.addEventListener('keydown', handleEsc)
    return () => window.removeEventListener('keydown', handleEsc)
  }, [isOpen])

  const closeMenu = () => {
    setIsOpen(false)
    setShowPlaylistPicker(false)
    setNewPlaylistName('')
  }

  const handleQuickCreateAndAdd = async (e) => {
    e.preventDefault()
    const created = await createPlaylist({ name: newPlaylistName })
    if (created?.id) {
      await addSongsToPlaylist(created.id, [song.id])
      closeMenu()
    }
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => {
          setIsOpen((v) => !v)
          setShowPlaylistPicker(false)
        }}
        aria-label={`More actions for ${song.title}`}
        aria-expanded={isOpen}
        className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-zinc-800 hover:text-white sm:p-2"
      >
        <MoreVertical className="h-4 w-4" />
      </button>

      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-3 pb-safe backdrop-blur-xs sm:items-center"
          onClick={closeMenu}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl border border-zinc-800 bg-zinc-900 p-4 shadow-2xl"
          >
            <div className="mb-3 flex items-center justify-between gap-2 border-b border-zinc-800 pb-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-white">
                  {song.title}
                </p>
                <p className="truncate text-xs text-zinc-400">{song.artist}</p>
              </div>
              <button
                type="button"
                onClick={closeMenu}
                aria-label="Close actions menu"
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {showPlaylistPicker ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-zinc-300">
                    Add to Playlist
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowPlaylistPicker(false)}
                    className="text-xs text-zinc-400 hover:text-white"
                  >
                    Back
                  </button>
                </div>

                <div className="max-h-52 space-y-1 overflow-y-auto pr-1">
                  {playlists.length === 0 ? (
                    <p className="py-3 text-center text-xs text-zinc-500">
                      No playlists yet. Create one below.
                    </p>
                  ) : (
                    playlists.map((pl) => {
                      const alreadyIn = pl.songIds.includes(song.id)
                      return (
                        <button
                          key={pl.id}
                          type="button"
                          onClick={async () => {
                            await addSongsToPlaylist(pl.id, [song.id])
                            closeMenu()
                          }}
                          className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs text-zinc-200 hover:bg-zinc-800"
                        >
                          <span className="truncate">{pl.name}</span>
                          {alreadyIn ? (
                            <Check className="h-4 w-4 shrink-0 text-emerald-400" />
                          ) : (
                            <Plus className="h-4 w-4 shrink-0 text-zinc-400" />
                          )}
                        </button>
                      )
                    })
                  )}
                </div>

                <form
                  onSubmit={handleQuickCreateAndAdd}
                  className="flex gap-2 border-t border-zinc-800 pt-3"
                >
                  <input
                    type="text"
                    required
                    value={newPlaylistName}
                    onChange={(e) => setNewPlaylistName(e.target.value)}
                    placeholder="New playlist name..."
                    className="min-w-0 flex-1 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs text-white placeholder-zinc-500 outline-none focus:border-emerald-500/60"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-emerald-400 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-300"
                  >
                    Create
                  </button>
                </form>
              </div>
            ) : (
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => {
                    playNext(song.id)
                    closeMenu()
                  }}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-zinc-200 hover:bg-zinc-800"
                >
                  <ListStart className="h-4 w-4 text-emerald-400" />
                  Play Next
                </button>

                <button
                  type="button"
                  onClick={() => {
                    addToQueue(song.id)
                    closeMenu()
                  }}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-zinc-200 hover:bg-zinc-800"
                >
                  <ListPlus className="h-4 w-4 text-zinc-400" />
                  Add to Queue
                </button>

                <button
                  type="button"
                  onClick={() => {
                    toggleLike(song.id)
                    closeMenu()
                  }}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-zinc-200 hover:bg-zinc-800"
                >
                  <Heart
                    className={`h-4 w-4 ${
                      isLiked ? 'fill-current text-emerald-400' : 'text-zinc-400'
                    }`}
                  />
                  {isLiked ? 'Remove from Liked Songs' : 'Add to Liked Songs'}
                </button>

                <button
                  type="button"
                  onClick={() => setShowPlaylistPicker(true)}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-zinc-200 hover:bg-zinc-800"
                >
                  <ListMusic className="h-4 w-4 text-zinc-400" />
                  Add to Playlist
                </button>

                {song.storagePath && userId && (
                  <button
                    type="button"
                    disabled={isDownloading}
                    onClick={async () => {
                      if (isOffline) {
                        await removeTrackOffline(userId, song.id, song.title)
                      } else {
                        await saveTrackOffline(userId, song)
                      }
                      closeMenu()
                    }}
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-zinc-200 hover:bg-zinc-800 disabled:opacity-50"
                  >
                    {isDownloading ? (
                      <Loader2 className="h-4 w-4 animate-spin text-cyan-400" />
                    ) : isOffline ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                    ) : (
                      <DownloadCloud className="h-4 w-4 text-zinc-400" />
                    )}
                    {isDownloading
                      ? 'Saving Offline...'
                      : isOffline
                        ? 'Remove Offline Download'
                        : 'Save Offline'}
                  </button>
                )}

                {onRequestDelete && song.storagePath && (
                  <button
                    type="button"
                    onClick={() => {
                      closeMenu()
                      onRequestDelete(song)
                    }}
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-rose-300 hover:bg-rose-500/10"
                  >
                    <Trash2 className="h-4 w-4 text-rose-400" />
                    Delete Song from Library
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
