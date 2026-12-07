import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Mic2, Play, Upload } from 'lucide-react'
import Artwork from '../components/common/Artwork'
import EmptyState from '../components/common/EmptyState'
import MediaCard from '../components/library/MediaCard'
import SongRow from '../components/library/SongRow'
import { useLibraryStore } from '../store/useLibraryStore'
import { usePlayerStore } from '../store/usePlayerStore'

export default function ArtistsPage() {
  const songs = useLibraryStore((s) => s.songs)
  const playList = usePlayerStore((s) => s.playList)
  const [selectedArtistName, setSelectedArtistName] = useState(null)

  const artists = useMemo(() => {
    const map = new Map()
    for (const song of songs) {
      const key = song.artist || 'Unknown Artist'
      if (!map.has(key)) {
        map.set(key, {
          name: key,
          artworkUrl: song.artworkUrl,
          songs: [],
        })
      }
      map.get(key).songs.push(song)
    }
    return Array.from(map.values())
  }, [songs])

  const selectedArtist =
    artists.find((a) => a.name === selectedArtistName) || null

  if (selectedArtist) {
    const artistSongIds = selectedArtist.songs.map((s) => s.id)
    return (
      <div className="space-y-6">
        <button
          type="button"
          onClick={() => setSelectedArtistName(null)}
          className="inline-flex items-center gap-2 text-sm text-zinc-400 transition hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Artists
        </button>

        <div className="flex flex-col gap-5 rounded-3xl border border-zinc-800/80 bg-zinc-900/60 p-6 sm:flex-row sm:items-end">
          <Artwork
            src={selectedArtist.artworkUrl}
            alt={selectedArtist.name}
            size="xl"
            className="rounded-full"
          />
          <div className="space-y-2">
            <p className="text-xs font-semibold tracking-wider text-emerald-400 uppercase">
              Artist
            </p>
            <h2 className="text-2xl font-bold text-white sm:text-3xl">
              {selectedArtist.name}
            </h2>
            <p className="text-sm text-zinc-400">
              {selectedArtist.songs.length} tracks in library
            </p>
            <button
              type="button"
              onClick={() => playList(artistSongIds)}
              className="mt-2 inline-flex items-center gap-2 rounded-full bg-emerald-400 px-5 py-2 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-300"
            >
              <Play className="h-4 w-4 fill-current" />
              Play Artist
            </button>
          </div>
        </div>

        <div className="rounded-2xl border border-zinc-800/70 bg-zinc-900/40 p-2">
          {selectedArtist.songs.map((song, idx) => (
            <SongRow
              key={song.id}
              song={song}
              index={idx}
              contextSongIds={artistSongIds}
            />
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="hidden text-2xl font-bold tracking-tight text-white md:block">
          Artists
        </h2>
        <p className="text-sm text-zinc-400">
          {artists.length} artists in your private collection
        </p>
      </div>

      {artists.length === 0 ? (
        <EmptyState
          icon={Mic2}
          title="No artists yet"
          description="Upload MP3 files and artists will automatically appear from their metadata."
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
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {artists.map((artist) => (
            <MediaCard
              key={artist.name}
              title={artist.name}
              subtitle={`${artist.songs.length} tracks`}
              artworkUrl={artist.artworkUrl}
              onClick={() => setSelectedArtistName(artist.name)}
              onPlay={() => playList(artist.songs.map((s) => s.id))}
            />
          ))}
        </div>
      )}
    </div>
  )
}
