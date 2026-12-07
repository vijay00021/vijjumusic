import { Link } from 'react-router-dom'
import { Heart, Play, Shuffle } from 'lucide-react'
import EmptyState from '../components/common/EmptyState'
import { SongRowSkeleton } from '../components/common/Skeletons'
import SongRow from '../components/library/SongRow'
import { useLibraryStore } from '../store/useLibraryStore'
import { usePlayerStore } from '../store/usePlayerStore'
import { formatDuration } from '../utils/formatters'

export default function LikedSongsPage() {
  const songs = useLibraryStore((s) => s.songs)
  const likedIds = useLibraryStore((s) => s.likedIds)
  const isLoading = useLibraryStore((s) => s.isLoading)
  const playList = usePlayerStore((s) => s.playList)

  const likedSongs = likedIds
    .map((id) => songs.find((s) => s.id === id))
    .filter(Boolean)
  const validLikedIds = likedSongs.map((s) => s.id)

  const totalDuration = likedSongs.reduce((sum, s) => sum + (s.duration || 0), 0)

  return (
    <div className="space-y-6">
      <section className="flex flex-col justify-between gap-5 rounded-3xl border border-white/10 bg-gradient-to-br from-emerald-900/50 via-teal-950/60 to-zinc-950 p-6 sm:flex-row sm:items-end sm:p-8">
        <div className="flex items-center gap-5">
          <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400 to-cyan-400 text-zinc-950 shadow-xl shadow-emerald-500/20 sm:h-24 sm:w-24">
            <Heart className="h-10 w-10 fill-current" />
          </div>
          <div>
            <p className="text-xs font-semibold tracking-wider text-emerald-300 uppercase">
              Synced Collection
            </p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Liked Songs
            </h2>
            <p className="mt-1 text-sm text-zinc-300">
              {likedSongs.length} songs • {formatDuration(totalDuration)} total
            </p>
          </div>
        </div>

        {likedSongs.length > 0 && (
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => playList(validLikedIds, { shuffle: false })}
              className="inline-flex items-center gap-2 rounded-full bg-emerald-400 px-5 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-300"
            >
              <Play className="h-4 w-4 fill-current" />
              Play
            </button>
            <button
              type="button"
              onClick={() => playList(validLikedIds, { shuffle: true })}
              className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-white/10"
            >
              <Shuffle className="h-4 w-4" />
              Shuffle
            </button>
          </div>
        )}
      </section>

      {isLoading ? (
        <SongRowSkeleton count={5} />
      ) : likedSongs.length === 0 ? (
        <EmptyState
          icon={Heart}
          title="No liked songs yet"
          description="Tap the heart icon on any song to save it here across your devices."
          action={
            <Link
              to="/library"
              className="rounded-full bg-emerald-400 px-5 py-2 text-xs font-semibold text-zinc-950"
            >
              Browse Library
            </Link>
          }
        />
      ) : (
        <div className="rounded-2xl border border-zinc-800/70 bg-zinc-900/40 p-2">
          {likedSongs.map((song, idx) => (
            <SongRow
              key={song.id}
              song={song}
              index={idx}
              contextSongIds={validLikedIds}
            />
          ))}
        </div>
      )}
    </div>
  )
}
