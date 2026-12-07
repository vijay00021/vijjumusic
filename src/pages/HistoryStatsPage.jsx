import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  BarChart3,
  Clock,
  Disc3,
  History,
  Mic2,
  Music2,
  Play,
  Trash2,
} from 'lucide-react'
import Artwork from '../components/common/Artwork'
import EmptyState from '../components/common/EmptyState'
import { SongRowSkeleton } from '../components/common/Skeletons'
import { useLibraryStore } from '../store/useLibraryStore'
import { usePlayerStore } from '../store/usePlayerStore'
import { formatDuration } from '../utils/formatters'
import {
  computeListeningStats,
  formatTimeOfDay,
  groupHistoryByDate,
} from '../utils/listeningStats'

function formatTotalListeningTime(seconds) {
  if (!seconds || seconds <= 0) return '0m'
  const hrs = Math.floor(seconds / 3600)
  const mins = Math.floor((seconds % 3600) / 60)
  if (hrs > 0) return `${hrs}h ${mins}m`
  return `${Math.max(1, mins)}m`
}

export default function HistoryStatsPage() {
  const songs = useLibraryStore((s) => s.songs)
  const historyEntries = useLibraryStore((s) => s.historyEntries)
  const isLoading = useLibraryStore((s) => s.isLoading)
  const clearHistory = useLibraryStore((s) => s.clearHistory)
  const playSong = usePlayerStore((s) => s.playSong)

  const [confirmClearOpen, setConfirmClearOpen] = useState(false)

  const songMap = useMemo(
    () => new Map(songs.map((s) => [s.id, s])),
    [songs],
  )

  const stats = useMemo(
    () => computeListeningStats(historyEntries, songs),
    [historyEntries, songs],
  )

  const groupedHistory = useMemo(
    () => groupHistoryByDate(historyEntries, songMap),
    [historyEntries, songMap],
  )

  const maxDailyPlays = Math.max(
    1,
    ...stats.dailyBuckets.map((bucket) => bucket.plays),
  )

  const handleConfirmClear = async () => {
    await clearHistory()
    setConfirmClearOpen(false)
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="hidden text-2xl font-bold tracking-tight text-white md:block">
            Listening History &amp; Stats
          </h2>
          <p className="text-sm text-zinc-400">
            Real-time activity and playback metrics across your devices
          </p>
        </div>

        {historyEntries.length > 0 && (
          <button
            type="button"
            onClick={() => setConfirmClearOpen(true)}
            className="inline-flex items-center gap-2 rounded-full border border-zinc-800 bg-zinc-900 px-4 py-2 text-xs font-medium text-rose-300 transition hover:border-rose-500/40 hover:bg-rose-500/10"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear History
          </button>
        )}
      </div>

      {/* Summary Statistics Cards */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-4">
          <div className="flex items-center gap-2 text-xs text-zinc-400">
            <Clock className="h-4 w-4 text-emerald-400" />
            <span>Total Listening Time</span>
          </div>
          <p className="mt-2 text-2xl font-bold text-white">
            {formatTotalListeningTime(stats.totalListeningSeconds)}
          </p>
        </div>

        <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-4">
          <div className="flex items-center gap-2 text-xs text-zinc-400">
            <Music2 className="h-4 w-4 text-emerald-400" />
            <span>Tracks Played</span>
          </div>
          <p className="mt-2 text-2xl font-bold text-white">
            {stats.totalTracksPlayed}
          </p>
        </div>

        <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-4">
          <div className="flex items-center gap-2 text-xs text-zinc-400">
            <BarChart3 className="h-4 w-4 text-emerald-400" />
            <span>Last 7 Days</span>
          </div>
          <p className="mt-2 text-2xl font-bold text-white">
            {stats.playsLast7Days}{' '}
            <span className="text-xs font-normal text-zinc-400">plays</span>
          </p>
        </div>

        <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-4">
          <div className="flex items-center gap-2 text-xs text-zinc-400">
            <History className="h-4 w-4 text-emerald-400" />
            <span>Last 30 Days</span>
          </div>
          <p className="mt-2 text-2xl font-bold text-white">
            {stats.playsLast30Days}{' '}
            <span className="text-xs font-normal text-zinc-400">plays</span>
          </p>
        </div>
      </section>

      {/* 7-Day Activity & Most Played Grid */}
      <section className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-5">
          <h3 className="text-sm font-semibold text-white">
            7-Day Listening Activity
          </h3>
          <div className="mt-5 grid grid-cols-7 items-end gap-2">
            {stats.dailyBuckets.map((bucket) => {
              const heightPct = Math.round((bucket.plays / maxDailyPlays) * 100)
              return (
                <div
                  key={bucket.key}
                  className="flex flex-col items-center gap-2"
                >
                  <span className="font-mono text-[11px] text-zinc-400">
                    {bucket.plays}
                  </span>
                  <div className="flex h-24 w-full items-end rounded-lg bg-zinc-950/80 p-1">
                    <div
                      className="w-full rounded-md bg-gradient-to-t from-emerald-500 to-cyan-400 transition-all"
                      style={{
                        height: `${bucket.plays > 0 ? Math.max(14, heightPct) : 4}%`,
                        opacity: bucket.plays > 0 ? 1 : 0.25,
                      }}
                    />
                  </div>
                  <span className="text-[11px] text-zinc-400">
                    {bucket.label}
                  </span>
                </div>
              )
            })}
          </div>
        </div>

        <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-5">
          <h3 className="text-sm font-semibold text-white">
            Most Played Songs
          </h3>
          {stats.mostPlayedSongs.length === 0 ? (
            <p className="mt-4 text-xs text-zinc-400">
              Listen to tracks for at least 10 seconds to build your top songs.
            </p>
          ) : (
            <div className="mt-3 space-y-2">
              {stats.mostPlayedSongs.map(({ song, plays }, idx) => (
                <button
                  key={song.id}
                  type="button"
                  onClick={() => playSong(song.id)}
                  className="flex w-full items-center justify-between gap-3 rounded-xl px-2.5 py-2 text-left transition hover:bg-zinc-800/80"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="w-4 font-mono text-xs text-zinc-500">
                      {idx + 1}
                    </span>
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
                        {song.artist}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[11px] text-emerald-300">
                    {plays} {plays === 1 ? 'play' : 'plays'}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Top Artists & Top Albums */}
      {(stats.favouriteArtists.length > 0 ||
        stats.mostPlayedAlbums.length > 0) && (
        <section className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-5">
            <div className="flex items-center gap-2">
              <Mic2 className="h-4 w-4 text-emerald-400" />
              <h3 className="text-sm font-semibold text-white">
                Favourite Artists
              </h3>
            </div>
            <div className="mt-3 space-y-2">
              {stats.favouriteArtists.map((artist) => (
                <div
                  key={artist.name}
                  className="flex items-center justify-between gap-3 rounded-xl bg-zinc-950/60 px-3 py-2"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <Artwork
                      src={artist.artworkUrl}
                      alt={artist.name}
                      size="xs"
                      className="rounded-full"
                    />
                    <span className="truncate text-xs font-medium text-zinc-100">
                      {artist.name}
                    </span>
                  </div>
                  <span className="shrink-0 text-[11px] text-zinc-400">
                    {artist.plays} plays •{' '}
                    {formatTotalListeningTime(artist.seconds)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-5">
            <div className="flex items-center gap-2">
              <Disc3 className="h-4 w-4 text-emerald-400" />
              <h3 className="text-sm font-semibold text-white">
                Most Played Albums
              </h3>
            </div>
            <div className="mt-3 space-y-2">
              {stats.mostPlayedAlbums.map((album) => (
                <div
                  key={album.name}
                  className="flex items-center justify-between gap-3 rounded-xl bg-zinc-950/60 px-3 py-2"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <Artwork
                      src={album.artworkUrl}
                      alt={album.name}
                      size="xs"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-zinc-100">
                        {album.name}
                      </p>
                      <p className="truncate text-[11px] text-zinc-500">
                        {album.artist}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 text-[11px] text-zinc-400">
                    {album.plays} plays
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Chronological History Grouped by Date */}
      <section className="space-y-4">
        <h3 className="text-lg font-semibold tracking-tight text-white">
          Listening Timeline
        </h3>

        {isLoading ? (
          <SongRowSkeleton count={5} />
        ) : groupedHistory.length === 0 ? (
          <EmptyState
            icon={History}
            title="No listening history yet"
            description="Play songs in your library for 10+ seconds and your listening timeline will sync across devices."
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
          <div className="space-y-5">
            {groupedHistory.map((group) => (
              <div key={group.key} className="space-y-2">
                <h4 className="px-1 text-xs font-semibold tracking-wider text-zinc-400 uppercase">
                  {group.heading}
                </h4>
                <div className="rounded-2xl border border-zinc-800/70 bg-zinc-900/40 p-2">
                  {group.items.map(({ id, playedAt, song }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => playSong(song.id)}
                      className="group flex w-full items-center justify-between gap-3 rounded-xl px-2.5 py-2 text-left transition hover:bg-zinc-900/90"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="relative shrink-0">
                          <Artwork
                            src={song.artworkUrl}
                            alt={song.title}
                            size="sm"
                          />
                          <span className="absolute inset-0 hidden items-center justify-center rounded-xl bg-black/50 group-hover:flex">
                            <Play className="h-4 w-4 fill-current text-white" />
                          </span>
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-zinc-100">
                            {song.title}
                          </p>
                          <p className="truncate text-xs text-zinc-400">
                            {song.artist} • {song.album}
                          </p>
                        </div>
                      </div>

                      <div className="shrink-0 text-right">
                        <p className="text-xs text-zinc-400">
                          {formatTimeOfDay(playedAt)}
                        </p>
                        <p className="font-mono text-[11px] text-zinc-500">
                          {formatDuration(song.duration)}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {confirmClearOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-3xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl">
            <h3 className="text-base font-semibold text-white">
              Clear Listening History?
            </h3>
            <p className="mt-2 text-xs text-zinc-400">
              This removes all recorded listening timeline entries from your
              account. Your uploaded songs, favourites, and playlists will not be
              affected.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmClearOpen(false)}
                className="rounded-xl border border-zinc-800 px-4 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmClear}
                className="rounded-xl bg-rose-500 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-400"
              >
                Clear History
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
