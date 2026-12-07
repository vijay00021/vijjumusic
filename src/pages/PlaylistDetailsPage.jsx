import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Camera,
  Check,
  Edit3,
  GripVertical,
  ListMusic,
  Loader2,
  Play,
  Plus,
  Search,
  Shuffle,
  Trash2,
  X,
} from 'lucide-react'
import Artwork from '../components/common/Artwork'
import EmptyState from '../components/common/EmptyState'
import PlaylistArtwork from '../components/library/PlaylistArtwork'
import SongRow from '../components/library/SongRow'
import { useLibraryStore } from '../store/useLibraryStore'
import { usePlayerStore } from '../store/usePlayerStore'
import { formatDuration, normalizeSearchText } from '../utils/formatters'

export default function PlaylistDetailsPage() {
  const { id } = useParams()
  const navigate = useNavigate()

  const songs = useLibraryStore((s) => s.songs)
  const playlists = useLibraryStore((s) => s.playlists)
  const renamePlaylist = useLibraryStore((s) => s.renamePlaylist)
  const uploadPlaylistCover = useLibraryStore((s) => s.uploadPlaylistCover)
  const deletePlaylist = useLibraryStore((s) => s.deletePlaylist)
  const addSongsToPlaylist = useLibraryStore((s) => s.addSongsToPlaylist)
  const removeSongFromPlaylist = useLibraryStore(
    (s) => s.removeSongFromPlaylist,
  )
  const movePlaylistSong = useLibraryStore((s) => s.movePlaylistSong)
  const reorderPlaylistSongs = useLibraryStore((s) => s.reorderPlaylistSongs)
  const playList = usePlayerStore((s) => s.playList)

  const playlist = playlists.find((pl) => pl.id === id)

  const [isEditing, setIsEditing] = useState(false)
  const [draftName, setDraftName] = useState('')
  const [draftDescription, setDraftDescription] = useState('')
  const [isUploadingCover, setIsUploadingCover] = useState(false)
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false)

  // Multi-song picker modal
  const [pickerOpen, setPickerOpen] = useState(false)
  const [pickerQuery, setPickerQuery] = useState('')
  const [selectedToAdd, setSelectedToAdd] = useState([])

  // Drag-and-drop state
  const [dragIndex, setDragIndex] = useState(null)
  const [dragOverIndex, setDragOverIndex] = useState(null)

  const availableToAdd = useMemo(() => {
    if (!playlist) return []
    const inPlaylist = new Set(playlist.songIds)
    const q = normalizeSearchText(pickerQuery)
    return songs
      .filter((s) => !inPlaylist.has(s.id))
      .filter((s) => {
        if (!q) return true
        return (
          normalizeSearchText(s.title).includes(q) ||
          normalizeSearchText(s.artist).includes(q) ||
          normalizeSearchText(s.album).includes(q)
        )
      })
  }, [playlist, songs, pickerQuery])

  if (!playlist) {
    return (
      <EmptyState
        icon={ListMusic}
        title="Playlist not found"
        description="This playlist may have been deleted."
        action={
          <Link
            to="/playlists"
            className="rounded-full bg-emerald-400 px-5 py-2 text-xs font-semibold text-zinc-950"
          >
            Back to Playlists
          </Link>
        }
      />
    )
  }

  const playlistSongs = playlist.songIds
    .map((songId) => songs.find((s) => s.id === songId))
    .filter(Boolean)

  const totalSeconds = playlistSongs.reduce(
    (sum, s) => sum + (s.duration || 0),
    0,
  )

  const startEdit = () => {
    setDraftName(playlist.name)
    setDraftDescription(playlist.description || '')
    setIsEditing(true)
  }

  const saveEdit = async (e) => {
    e.preventDefault()
    await renamePlaylist(playlist.id, draftName, draftDescription)
    setIsEditing(false)
  }

  const handleCoverChange = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setIsUploadingCover(true)
    await uploadPlaylistCover(playlist.id, file)
    setIsUploadingCover(false)
  }

  const handleDropSong = (targetIndex) => {
    if (dragIndex !== null && dragIndex !== targetIndex) {
      const nextIds = [...playlist.songIds]
      const [moved] = nextIds.splice(dragIndex, 1)
      nextIds.splice(targetIndex, 0, moved)
      reorderPlaylistSongs(playlist.id, nextIds)
    }
    setDragIndex(null)
    setDragOverIndex(null)
  }

  const togglePickerSelection = (songId) => {
    setSelectedToAdd((prev) =>
      prev.includes(songId)
        ? prev.filter((idVal) => idVal !== songId)
        : [...prev, songId],
    )
  }

  const handleAddSelected = async () => {
    if (selectedToAdd.length === 0) return
    await addSongsToPlaylist(playlist.id, selectedToAdd)
    setSelectedToAdd([])
    setPickerQuery('')
    setPickerOpen(false)
  }

  const handleConfirmDelete = async () => {
    await deletePlaylist(playlist.id)
    setConfirmDeleteOpen(false)
    navigate('/playlists')
  }

  return (
    <div className="space-y-6">
      <button
        type="button"
        onClick={() => navigate('/playlists')}
        className="inline-flex items-center gap-2 text-sm text-zinc-400 transition hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" />
        All Playlists
      </button>

      <section className="flex flex-col justify-between gap-6 rounded-3xl border border-zinc-800/80 bg-zinc-900/60 p-6 sm:flex-row sm:items-end">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end">
          {/* Custom Cover Upload Overlay */}
          <div className="group relative h-44 w-44 shrink-0">
            <PlaylistArtwork playlist={playlist} songs={songs} size="xl" />
            <label
              title="Upload custom playlist artwork"
              className="absolute inset-0 flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl bg-black/55 text-xs font-medium text-white opacity-0 transition group-hover:opacity-100"
            >
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={handleCoverChange}
              />
              {isUploadingCover ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <Camera className="h-5 w-5" />
              )}
              <span>{isUploadingCover ? 'Uploading...' : 'Change Cover'}</span>
            </label>
          </div>

          <div className="min-w-0 flex-1 space-y-2">
            <p className="text-xs font-semibold tracking-wider text-emerald-400 uppercase">
              Playlist
            </p>

            {isEditing ? (
              <form onSubmit={saveEdit} className="space-y-2.5">
                <input
                  type="text"
                  required
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  className="w-full max-w-md rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-lg font-bold text-white outline-none focus:border-emerald-400"
                />
                <textarea
                  rows={2}
                  value={draftDescription}
                  onChange={(e) => setDraftDescription(e.target.value)}
                  placeholder="Playlist description..."
                  className="w-full max-w-md rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-200 outline-none focus:border-emerald-400"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-400 px-3.5 py-1.5 text-xs font-semibold text-zinc-950"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsEditing(false)}
                    className="rounded-xl border border-zinc-700 px-3 py-1.5 text-xs text-zinc-300"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <>
                <div className="flex items-center gap-2.5">
                  <h2 className="truncate text-2xl font-bold text-white sm:text-3xl">
                    {playlist.name}
                  </h2>
                  <button
                    type="button"
                    onClick={startEdit}
                    aria-label="Edit playlist details"
                    className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                </div>

                {playlist.description && (
                  <p className="max-w-lg text-sm text-zinc-400">
                    {playlist.description}
                  </p>
                )}
              </>
            )}

            <p className="text-xs text-zinc-400">
              {playlistSongs.length}{' '}
              {playlistSongs.length === 1 ? 'track' : 'tracks'} •{' '}
              {formatDuration(totalSeconds)} total
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {playlistSongs.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => playList(playlist.songIds, { shuffle: false })}
                className="inline-flex items-center gap-2 rounded-full bg-emerald-400 px-5 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-300"
              >
                <Play className="h-4 w-4 fill-current" />
                Play
              </button>
              <button
                type="button"
                onClick={() => playList(playlist.songIds, { shuffle: true })}
                className="inline-flex items-center gap-2 rounded-full border border-zinc-700 bg-zinc-900 px-4 py-2.5 text-sm font-medium text-zinc-200 hover:bg-zinc-800"
              >
                <Shuffle className="h-4 w-4" />
                Shuffle
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => {
              setSelectedToAdd([])
              setPickerOpen(true)
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-zinc-700 bg-zinc-900 px-4 py-2.5 text-sm font-medium text-zinc-200 hover:bg-zinc-800"
          >
            <Plus className="h-4 w-4" />
            Add Songs
          </button>

          <button
            type="button"
            onClick={() => setConfirmDeleteOpen(true)}
            aria-label="Delete playlist"
            className="rounded-full border border-zinc-800 bg-zinc-950/60 p-2.5 text-zinc-400 transition hover:border-rose-500/40 hover:text-rose-400"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </section>

      {playlistSongs.length === 0 ? (
        <EmptyState
          icon={ListMusic}
          title="This playlist is empty"
          description="Add individual or multiple tracks from your library without affecting your original uploads."
          action={
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              className="rounded-full bg-emerald-400 px-5 py-2 text-xs font-semibold text-zinc-950"
            >
              Add Songs
            </button>
          }
        />
      ) : (
        <div className="space-y-1 rounded-2xl border border-zinc-800/70 bg-zinc-900/40 p-2">
          {playlistSongs.map((song, idx) => {
            const isDropTarget = dragOverIndex === idx && dragIndex !== idx
            return (
              <div
                key={song.id}
                draggable
                onDragStart={() => setDragIndex(idx)}
                onDragOver={(e) => {
                  e.preventDefault()
                  setDragOverIndex(idx)
                }}
                onDragLeave={() => {
                  if (dragOverIndex === idx) setDragOverIndex(null)
                }}
                onDrop={(e) => {
                  e.preventDefault()
                  handleDropSong(idx)
                }}
                onDragEnd={() => {
                  setDragIndex(null)
                  setDragOverIndex(null)
                }}
                className={`flex items-center gap-1 rounded-xl transition ${
                  isDropTarget ? 'ring-1 ring-emerald-400/60 bg-zinc-800/60' : ''
                }`}
              >
                <span
                  title="Drag to reorder"
                  className="hidden cursor-grab pl-1.5 text-zinc-600 active:cursor-grabbing sm:inline-flex"
                >
                  <GripVertical className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <SongRow
                    song={song}
                    index={idx}
                    contextSongIds={playlist.songIds}
                    trailingAction={
                      <div className="flex items-center gap-0.5 pl-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() =>
                            movePlaylistSong(playlist.id, idx, idx - 1)
                          }
                          aria-label="Move song up"
                          className="rounded p-1 text-zinc-500 hover:bg-zinc-800 hover:text-white disabled:opacity-30"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === playlistSongs.length - 1}
                          onClick={() =>
                            movePlaylistSong(playlist.id, idx, idx + 1)
                          }
                          aria-label="Move song down"
                          className="rounded p-1 text-zinc-500 hover:bg-zinc-800 hover:text-white disabled:opacity-30"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            removeSongFromPlaylist(playlist.id, song.id)
                          }
                          aria-label="Remove from playlist"
                          title="Remove from playlist"
                          className="rounded p-1 text-zinc-500 hover:bg-zinc-800 hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    }
                  />
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Multi-Select Add Songs Modal */}
      {pickerOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-3 backdrop-blur-sm sm:items-center sm:p-4">
          <div className="flex max-h-[82vh] w-full max-w-lg flex-col rounded-3xl border border-zinc-800 bg-zinc-900 p-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-white">
                Add Songs to {playlist.name}
              </h3>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                aria-label="Close song picker"
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="relative mt-3">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <input
                type="search"
                value={pickerQuery}
                onChange={(e) => setPickerQuery(e.target.value)}
                placeholder="Filter by title, Telugu text, artist, or album..."
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 py-2 pr-3 pl-10 text-xs text-white placeholder-zinc-500 outline-none focus:border-emerald-500/60"
              />
            </div>

            <div className="mt-3 flex-1 space-y-1.5 overflow-y-auto pr-1">
              {availableToAdd.length === 0 ? (
                <p className="py-8 text-center text-xs text-zinc-400">
                  {songs.length === playlistSongs.length
                    ? 'All library songs are already in this playlist.'
                    : 'No matching songs found.'}
                </p>
              ) : (
                availableToAdd.map((song) => {
                  const isChecked = selectedToAdd.includes(song.id)
                  return (
                    <button
                      key={song.id}
                      type="button"
                      onClick={() => togglePickerSelection(song.id)}
                      className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3 py-2 text-left transition ${
                        isChecked
                          ? 'border-emerald-500/40 bg-emerald-500/10'
                          : 'border-zinc-800/70 bg-zinc-950/60 hover:bg-zinc-800/60'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <Artwork
                          src={song.artworkUrl}
                          alt={song.title}
                          size="xs"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-white">
                            {song.title}
                          </p>
                          <p className="truncate text-[11px] text-zinc-400">
                            {song.artist} • {song.album}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                          isChecked
                            ? 'border-emerald-400 bg-emerald-400 text-zinc-950'
                            : 'border-zinc-700'
                        }`}
                      >
                        {isChecked && <Check className="h-3.5 w-3.5" />}
                      </span>
                    </button>
                  )
                })
              )}
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-zinc-800 pt-3">
              <span className="text-xs text-zinc-400">
                {selectedToAdd.length} selected
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setPickerOpen(false)}
                  className="rounded-xl border border-zinc-800 px-4 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={selectedToAdd.length === 0}
                  onClick={handleAddSelected}
                  className="rounded-xl bg-emerald-400 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-300 disabled:opacity-40"
                >
                  Add Selected ({selectedToAdd.length})
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Playlist Confirmation Modal */}
      {confirmDeleteOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-3xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl">
            <h3 className="text-base font-semibold text-white">
              Delete "{playlist.name}"?
            </h3>
            <p className="mt-2 text-xs text-zinc-400">
              This only removes the playlist. Original songs in your Music
              Library and Supabase Storage will remain untouched.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(false)}
                className="rounded-xl border border-zinc-800 px-4 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="rounded-xl bg-rose-500 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-400"
              >
                Delete Playlist
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
