import { Link, useNavigate } from 'react-router-dom'
import { BarChart3, Heart, Music2, Play, Sparkles, Upload } from 'lucide-react'
import EmptyState from '../components/common/EmptyState'
import { CardGridSkeleton } from '../components/common/Skeletons'
import MediaCard from '../components/library/MediaCard'
import PlaylistArtwork from '../components/library/PlaylistArtwork'
import SongRow from '../components/library/SongRow'
import { useLibraryStore } from '../store/useLibraryStore'
import { usePlayerStore } from '../store/usePlayerStore'
import { computeListeningStats } from '../utils/listeningStats'

function getGreeting() {
  const hour = new Date().getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

export default function HomePage() {
  const navigate = useNavigate()
  const songs = useLibraryStore((s) => s.songs)
  const playlists = useLibraryStore((s) => s.playlists)
  const likedIds = useLibraryStore((s) => s.likedIds)
  const recentIds = useLibraryStore((s) => s.recentIds)
  const historyEntries = useLibraryStore((s) => s.historyEntries)
  const isLoading = useLibraryStore((s) => s.isLoading)
  const playList = usePlayerStore((s) => s.playList)
  const playSong = usePlayerStore((s) => s.playSong)

  const recentSongs = recentIds
    .map((id) => songs.find((s) => s.id === id))
    .filter(Boolean)
    .slice(0, 5)

  const recentlyAddedSongs = songs.slice(0, 5)
  const favouriteSongs = songs.filter((s) => likedIds.includes(s.id)).slice(0, 4)

  const stats = computeListeningStats(historyEntries, songs)

  const albums = Array.from(
    songs
      .reduce((map, song) => {
        if (!map.has(song.album)) {
          map.set(song.album, {
            name: song.album,
            artist: song.artist,
            artworkUrl: song.artworkUrl,
            songIds: [],
          })
        }
        map.get(song.album).songIds.push(song.id)
        return map
      }, new Map())
      .values(),
  )

  return (
    <div className="space-y-8">
      {/* Greeting & Quick Mix Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-emerald-950/60 via-zinc-900/90 to-zinc-950 p-6 sm:p-8">
        <div className="relative z-10 flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-3 py-1 text-xs font-medium text-emerald-300">
              <Sparkles className="h-3.5 w-3.5" />
              Ad-Free Private Stream
            </div>
            <h2 className="mt-3 text-2xl font-bold tracking-tight text-white sm:text-3xl">
              {getGreeting()}
            </h2>
            <p className="mt-1 text-sm text-zinc-400">
              Your personal cloud library • {songs.length} tracks ready to play
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {songs.length > 0 ? (
              <button
                type="button"
                onClick={() =>
                  playList(
                    songs.map((s) => s.id),
                    { shuffle: true },
                  )
                }
                className="inline-flex items-center gap-2 rounded-full bg-emerald-400 px-5 py-2.5 text-sm font-semibold text-zinc-950 shadow-lg shadow-emerald-500/20 transition hover:scale-[1.02] hover:bg-emerald-300"
              >
                <Play className="h-4 w-4 fill-current" />
                Shuffle All
              </button>
            ) : (
              <Link
                to="/upload"
                className="inline-flex items-center gap-2 rounded-full bg-emerald-400 px-5 py-2.5 text-sm font-semibold text-zinc-950 shadow-lg shadow-emerald-500/20 transition hover:scale-[1.02] hover:bg-emerald-300"
              >
                <Upload className="h-4 w-4" />
                Upload Songs
              </Link>
            )}
            <Link
              to="/liked"
              className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-medium text-white backdrop-blur transition hover:bg-white/10"
            >
              <Heart className="h-4 w-4 text-emerald-400" />
              Liked ({likedIds.length})
            </Link>
          </div>
        </div>
      </section>

      {isLoading ? (
        <CardGridSkeleton count={4} />
      ) : songs.length === 0 ? (
        <EmptyState
          icon={Music2}
          title="No cloud tracks uploaded yet"
          description="Upload MP3 files from your laptop to populate your personal streaming library with automatic ID3 tags and cover art."
          action={
            <Link
              to="/upload"
              className="inline-flex items-center gap-2 rounded-full bg-emerald-400 px-5 py-2.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-300"
            >
              <Upload className="h-3.5 w-3.5" />
              Upload Your First MP3
            </Link>
          }
        />
      ) : (
        <>
          {/* Quick Shortcuts Grid */}
          <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <button
              type="button"
              onClick={() => navigate('/liked')}
              className="group flex items-center gap-3.5 overflow-hidden rounded-2xl border border-zinc-800/80 bg-zinc-900/60 pr-4 text-left transition hover:bg-zinc-800/80"
            >
              <div className="flex h-16 w-16 shrink-0 items-center justify-center bg-gradient-to-br from-emerald-500 to-teal-700 text-white">
                <Heart className="h-6 w-6 fill-current" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-white">
                  Liked Songs
                </p>
                <p className="text-xs text-zinc-400">{likedIds.length} songs</p>
              </div>
            </button>

            {playlists.slice(0, 2).map((pl) => (
              <button
                key={pl.id}
                type="button"
                onClick={() => navigate(`/playlists/${pl.id}`)}
                className="group flex items-center gap-3.5 overflow-hidden rounded-2xl border border-zinc-800/80 bg-zinc-900/60 pr-4 text-left transition hover:bg-zinc-800/80"
              >
                <PlaylistArtwork playlist={pl} songs={songs} size="md" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-white">
                    {pl.name}
                  </p>
                  <p className="text-xs text-zinc-400">
                    {pl.songIds.length} tracks
                  </p>
                </div>
              </button>
            ))}
          </section>

          {/* Recently Played or Recently Added */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold tracking-tight text-white">
                {recentSongs.length > 0 ? 'Recently Played' : 'Recently Added'}
              </h3>
              <Link
                to={recentSongs.length > 0 ? '/history' : '/library'}
                className="text-xs font-medium text-zinc-400 hover:text-white"
              >
                {recentSongs.length > 0 ? 'History & Stats' : 'View all'}
              </Link>
            </div>

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
              {(recentSongs.length > 0 ? recentSongs : recentlyAddedSongs).map(
                (song) => (
                  <MediaCard
                    key={song.id}
                    title={song.title}
                    subtitle={song.artist}
                    artworkUrl={song.artworkUrl}
                    onClick={() =>
                      playSong(
                        song.id,
                        (recentSongs.length > 0
                          ? recentSongs
                          : recentlyAddedSongs
                        ).map((s) => s.id),
                      )
                    }
                    onPlay={() =>
                      playSong(
                        song.id,
                        (recentSongs.length > 0
                          ? recentSongs
                          : recentlyAddedSongs
                        ).map((s) => s.id),
                      )
                    }
                  />
                ),
              )}
            </div>
          </section>

          {/* Favourite Songs List */}
          {favouriteSongs.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold tracking-tight text-white">
                  Favourite Songs
                </h3>
                <Link
                  to="/liked"
                  className="text-xs font-medium text-zinc-400 hover:text-white"
                >
                  Open Liked
                </Link>
              </div>

              <div className="rounded-2xl border border-zinc-800/70 bg-zinc-900/40 p-2">
                {favouriteSongs.map((song, idx) => (
                  <SongRow
                    key={song.id}
                    song={song}
                    index={idx}
                    contextSongIds={likedIds}
                  />
                ))}
              </div>
            </section>
          )}

          {/* Playlists & Albums */}
          {(playlists.length > 0 || albums.length > 0) && (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold tracking-tight text-white">
                  {playlists.length > 0 ? 'Playlists & Albums' : 'Albums'}
                </h3>
                <Link
                  to="/playlists"
                  className="text-xs font-medium text-zinc-400 hover:text-white"
                >
                  All Playlists
                </Link>
              </div>

              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                {playlists.map((pl) => (
                  <MediaCard
                    key={pl.id}
                    title={pl.name}
                    subtitle={`Playlist • ${pl.songIds.length} songs`}
                    customArtwork={
                      <PlaylistArtwork playlist={pl} songs={songs} size="full" />
                    }
                    onClick={() => navigate(`/playlists/${pl.id}`)}
                    onPlay={
                      pl.songIds.length > 0
                        ? () => playList(pl.songIds)
                        : undefined
                    }
                  />
                ))}
                {albums.slice(0, 4).map((album) => (
                  <MediaCard
                    key={album.name}
                    title={album.name}
                    subtitle={`${album.artist} • ${album.songIds.length} tracks`}
                    artworkUrl={album.artworkUrl}
                    onClick={() => navigate('/albums')}
                    onPlay={() => playList(album.songIds)}
                  />
                ))}
              </div>
            </section>
          )}

          {/* Listening Stats Strip */}
          <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-5">
            <div className="flex items-center gap-3.5">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
                <BarChart3 className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-white">
                  {stats.playsLast7Days} plays in the last 7 days
                </p>
                <p className="text-xs text-zinc-400">
                  {stats.totalTracksPlayed} total logged plays •{' '}
                  {stats.mostPlayedSongs[0]
                    ? `Top song: ${stats.mostPlayedSongs[0].song.title}`
                    : 'Play songs to unlock listening stats'}
                </p>
              </div>
            </div>

            <Link
              to="/history"
              className="rounded-full border border-zinc-700 bg-zinc-950 px-4 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
            >
              View History &amp; Stats
            </Link>
          </section>
        </>
      )}
    </div>
  )
}
