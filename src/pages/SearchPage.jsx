import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Search as SearchIcon, Upload, X } from 'lucide-react'
import EmptyState from '../components/common/EmptyState'
import MediaCard from '../components/library/MediaCard'
import PlaylistArtwork from '../components/library/PlaylistArtwork'
import SongRow from '../components/library/SongRow'
import { useLibraryStore } from '../store/useLibraryStore'
import { usePlayerStore } from '../store/usePlayerStore'
import { normalizeSearchText } from '../utils/formatters'

const FILTERS = ['All', 'Songs', 'Artists', 'Albums', 'Playlists']

export default function SearchPage() {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [activeFilter, setActiveFilter] = useState('All')

  const songs = useLibraryStore((s) => s.songs)
  const playlists = useLibraryStore((s) => s.playlists)
  const playList = usePlayerStore((s) => s.playList)

  const q = normalizeSearchText(query)

  const results = useMemo(() => {
    const matchedSongs = songs.filter((s) => {
      if (!q) return true
      return (
        normalizeSearchText(s.title).includes(q) ||
        normalizeSearchText(s.artist).includes(q) ||
        normalizeSearchText(s.album).includes(q)
      )
    })

    const artistMap = new Map()
    for (const song of songs) {
      if (!q || normalizeSearchText(song.artist).includes(q)) {
        if (!artistMap.has(song.artist)) {
          artistMap.set(song.artist, {
            name: song.artist,
            artworkUrl: song.artworkUrl,
            songIds: [],
          })
        }
        artistMap.get(song.artist).songIds.push(song.id)
      }
    }

    const albumMap = new Map()
    for (const song of songs) {
      if (!q || normalizeSearchText(song.album).includes(q)) {
        if (!albumMap.has(song.album)) {
          albumMap.set(song.album, {
            name: song.album,
            artist: song.artist,
            artworkUrl: song.artworkUrl,
            songIds: [],
          })
        }
        albumMap.get(song.album).songIds.push(song.id)
      }
    }

    const matchedPlaylists = playlists.filter((pl) =>
      !q
        ? true
        : normalizeSearchText(pl.name).includes(q) ||
          normalizeSearchText(pl.description).includes(q),
    )

    return {
      songs: matchedSongs,
      artists: Array.from(artistMap.values()),
      albums: Array.from(albumMap.values()),
      playlists: matchedPlaylists,
    }
  }, [songs, playlists, q])

  const hasVisibleResults =
    ((activeFilter === 'All' || activeFilter === 'Songs') &&
      results.songs.length > 0) ||
    ((activeFilter === 'All' || activeFilter === 'Albums') &&
      results.albums.length > 0) ||
    ((activeFilter === 'All' || activeFilter === 'Artists') &&
      results.artists.length > 0) ||
    ((activeFilter === 'All' || activeFilter === 'Playlists') &&
      results.playlists.length > 0)

  return (
    <div className="space-y-6">
      <div>
        <h2 className="hidden text-2xl font-bold tracking-tight text-white md:block">
          Search
        </h2>

        <div className="relative mt-2">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search songs, Telugu titles (సమయమా), artists, albums, playlists..."
            className="w-full rounded-2xl border border-zinc-800 bg-zinc-900/80 py-3 pr-10 pl-11 text-sm text-white placeholder-zinc-500 outline-none transition focus:border-emerald-500/60 focus:ring-2 focus:ring-emerald-500/20"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute top-1/2 right-3 -translate-y-1/2 rounded-full p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          {FILTERS.map((filter) => (
            <button
              key={filter}
              type="button"
              onClick={() => setActiveFilter(filter)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                activeFilter === filter
                  ? 'bg-emerald-400 text-zinc-950'
                  : 'border border-zinc-800 bg-zinc-900/70 text-zinc-300 hover:bg-zinc-800'
              }`}
            >
              {filter}
            </button>
          ))}
        </div>
      </div>

      {songs.length === 0 && playlists.length === 0 ? (
        <EmptyState
          icon={SearchIcon}
          title="Nothing to search yet"
          description="Upload MP3 songs or create playlists first, then search across Telugu and English metadata instantly."
          action={
            <Link
              to="/upload"
              className="inline-flex items-center gap-2 rounded-full bg-emerald-400 px-5 py-2 text-xs font-semibold text-zinc-950"
            >
              <Upload className="h-3.5 w-3.5" />
              Upload Music
            </Link>
          }
        />
      ) : !hasVisibleResults ? (
        <EmptyState
          icon={SearchIcon}
          title={query ? `No matches for "${query}"` : `No ${activeFilter.toLowerCase()} found`}
          description="Try another Telugu or English song title, artist, album, or switch category tabs."
        />
      ) : (
        <div className="space-y-8">
          {(activeFilter === 'All' || activeFilter === 'Songs') &&
            results.songs.length > 0 && (
              <section className="space-y-2.5">
                <h3 className="text-base font-semibold text-white">Songs</h3>
                <div className="rounded-2xl border border-zinc-800/70 bg-zinc-900/40 p-2">
                  {results.songs.map((song, idx) => (
                    <SongRow
                      key={song.id}
                      song={song}
                      index={idx}
                      contextSongIds={results.songs.map((s) => s.id)}
                    />
                  ))}
                </div>
              </section>
            )}

          {(activeFilter === 'All' || activeFilter === 'Albums') &&
            results.albums.length > 0 && (
              <section className="space-y-3">
                <h3 className="text-base font-semibold text-white">Albums</h3>
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                  {results.albums.map((album) => (
                    <MediaCard
                      key={album.name}
                      title={album.name}
                      subtitle={album.artist}
                      artworkUrl={album.artworkUrl}
                      onClick={() => navigate('/albums')}
                      onPlay={() => playList(album.songIds)}
                    />
                  ))}
                </div>
              </section>
            )}

          {(activeFilter === 'All' || activeFilter === 'Artists') &&
            results.artists.length > 0 && (
              <section className="space-y-3">
                <h3 className="text-base font-semibold text-white">Artists</h3>
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                  {results.artists.map((artist) => (
                    <MediaCard
                      key={artist.name}
                      title={artist.name}
                      subtitle={`${artist.songIds.length} tracks`}
                      artworkUrl={artist.artworkUrl}
                      onClick={() => navigate('/artists')}
                      onPlay={() => playList(artist.songIds)}
                    />
                  ))}
                </div>
              </section>
            )}

          {(activeFilter === 'All' || activeFilter === 'Playlists') &&
            results.playlists.length > 0 && (
              <section className="space-y-3">
                <h3 className="text-base font-semibold text-white">
                  Playlists
                </h3>
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                  {results.playlists.map((pl) => (
                    <MediaCard
                      key={pl.id}
                      title={pl.name}
                      subtitle={`${pl.songIds.length} songs`}
                      customArtwork={
                        <PlaylistArtwork
                          playlist={pl}
                          songs={songs}
                          size="full"
                        />
                      }
                      onClick={() => navigate(`/playlists/${pl.id}`)}
                      onPlay={
                        pl.songIds.length > 0
                          ? () => playList(pl.songIds)
                          : undefined
                      }
                    />
                  ))}
                </div>
              </section>
            )}
        </div>
      )}
    </div>
  )
}
