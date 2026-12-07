import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertCircle,
  ArrowUpDown,
  DownloadCloud,
  Heart,
  History,
  Loader2,
  Music2,
  Play,
  Shuffle,
  Upload,
} from 'lucide-react'
import EmptyState from '../components/common/EmptyState'
import { SongRowSkeleton } from '../components/common/Skeletons'
import SongRow from '../components/library/SongRow'
import { useLibraryStore } from '../store/useLibraryStore'
import { usePlayerStore } from '../store/usePlayerStore'

const SORT_OPTIONS = [
  { key: 'createdAt', label: 'Upload Date' },
  { key: 'title', label: 'Title' },
  { key: 'artist', label: 'Artist' },
  { key: 'duration', label: 'Duration' },
]

export default function LibraryPage() {
  const songs = useLibraryStore((s) => s.songs)
  const likedIds = useLibraryStore((s) => s.likedIds)
  const isLoading = useLibraryStore((s) => s.isLoading)
  const libraryError = useLibraryStore((s) => s.error)
  const deleteCloudSong = useLibraryStore((s) => s.deleteCloudSong)
  const playList = usePlayerStore((s) => s.playList)

  const [tab, setTab] = useState('all') // 'all' | 'recent'
  const [sortKey, setSortKey] = useState('createdAt')
  const [sortDir, setSortDir] = useState('desc')
  const [songPendingDelete, setSongPendingDelete] = useState(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState(null)

  const sortedSongs = useMemo(() => {
    const base =
      tab === 'recent'
        ? [...songs]
            .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
            .slice(0, 12)
        : [...songs]

    base.sort((a, b) => {
      let cmp = 0
      if (sortKey === 'title' || sortKey === 'artist') {
        cmp = a[sortKey].localeCompare(b[sortKey], undefined, {
          sensitivity: 'base',
        })
      } else if (sortKey === 'duration') {
        cmp = (a.duration || 0) - (b.duration || 0)
      } else {
        cmp = new Date(a.createdAt) - new Date(b.createdAt)
      }
      return sortDir === 'asc' ? cmp : -cmp
    })

    return base
  }, [songs, tab, sortKey, sortDir])

  const songIds = sortedSongs.map((s) => s.id)

  const confirmDelete = async () => {
    if (!songPendingDelete) return
    setDeleteError(null)
    setIsDeleting(true)
    try {
      await deleteCloudSong(songPendingDelete)
      setSongPendingDelete(null)
    } catch (err) {
      setDeleteError(err.message || 'Failed to delete song.')
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="hidden text-2xl font-bold tracking-tight text-white md:block">
            Music Library
          </h2>
          <p className="text-sm text-zinc-400">
            {sortedSongs.length} tracks in your collection
          </p>
        </div>

        {sortedSongs.length > 0 && (
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => playList(songIds, { shuffle: false })}
              className="inline-flex items-center gap-2 rounded-full bg-emerald-400 px-4 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-300"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              Play All
            </button>
            <button
              type="button"
              onClick={() => playList(songIds, { shuffle: true })}
              className="inline-flex items-center gap-2 rounded-full border border-zinc-800 bg-zinc-900 px-4 py-2 text-xs font-medium text-zinc-200 transition hover:bg-zinc-800"
            >
              <Shuffle className="h-3.5 w-3.5" />
              Shuffle
            </button>
          </div>
        )}
      </div>

      {/* Quick Mobile Collection Shortcuts */}
      <div className="flex flex-wrap gap-2 md:hidden">
        <Link
          to="/liked"
          className="inline-flex items-center gap-1.5 rounded-full border border-zinc-800 bg-zinc-900 px-3.5 py-1.5 text-xs font-medium text-zinc-200"
        >
          <Heart className="h-3.5 w-3.5 text-emerald-400" />
          Liked ({likedIds.length})
        </Link>
        <Link
          to="/history"
          className="inline-flex items-center gap-1.5 rounded-full border border-zinc-800 bg-zinc-900 px-3.5 py-1.5 text-xs font-medium text-zinc-200"
        >
          <History className="h-3.5 w-3.5 text-emerald-400" />
          History &amp; Stats
        </Link>
        <Link
          to="/offline"
          className="inline-flex items-center gap-1.5 rounded-full border border-zinc-800 bg-zinc-900 px-3.5 py-1.5 text-xs font-medium text-zinc-200"
        >
          <DownloadCloud className="h-3.5 w-3.5 text-emerald-400" />
          Offline
        </Link>
      </div>

      {(libraryError || deleteError) && (
        <div className="flex items-center gap-2 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
          <span>{deleteError || libraryError}</span>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('all')}
            className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
              tab === 'all'
                ? 'bg-white text-zinc-950'
                : 'border border-zinc-800 bg-zinc-900 text-zinc-300 hover:bg-zinc-800'
            }`}
          >
            All Songs
          </button>
          <button
            type="button"
            onClick={() => setTab('recent')}
            className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
              tab === 'recent'
                ? 'bg-white text-zinc-950'
                : 'border border-zinc-800 bg-zinc-900 text-zinc-300 hover:bg-zinc-800'
            }`}
          >
            Recently Added
          </button>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={sortKey}
            onChange={(e) => setSortKey(e.target.value)}
            aria-label="Sort songs by"
            className="rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-200 outline-none focus:border-emerald-500/60"
          >
            {SORT_OPTIONS.map((opt) => (
              <option key={opt.key} value={opt.key}>
                Sort: {opt.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
            aria-label="Toggle sort direction"
            className="inline-flex items-center gap-1 rounded-xl border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-300 hover:bg-zinc-800"
          >
            <ArrowUpDown className="h-3.5 w-3.5" />
            {sortDir.toUpperCase()}
          </button>
        </div>
      </div>

      {isLoading ? (
        <SongRowSkeleton count={6} />
      ) : sortedSongs.length === 0 ? (
        <EmptyState
          icon={Music2}
          title="Your private library is empty"
          description="Upload MP3 songs from your laptop to stream them securely across your devices."
          action={
            <Link
              to="/upload"
              className="inline-flex items-center gap-2 rounded-full bg-emerald-400 px-5 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-300"
            >
              <Upload className="h-3.5 w-3.5" />
              Upload Music
            </Link>
          }
        />
      ) : (
        <div className="rounded-2xl border border-zinc-800/70 bg-zinc-900/40 p-2">
          {sortedSongs.map((song, idx) => (
            <SongRow
              key={song.id}
              song={song}
              index={idx}
              contextSongIds={songIds}
              onRequestDelete={setSongPendingDelete}
            />
          ))}
        </div>
      )}

      {songPendingDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-3xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl">
            <h3 className="text-base font-semibold text-white">
              Delete "{songPendingDelete.title}"?
            </h3>
            <p className="mt-2 text-xs text-zinc-400">
              This permanently removes the MP3 file, cover art, and references
              from playlists, liked songs, and queues.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setSongPendingDelete(null)}
                className="rounded-xl border border-zinc-800 px-4 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={confirmDelete}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-400 disabled:opacity-50"
              >
                {isDeleting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
