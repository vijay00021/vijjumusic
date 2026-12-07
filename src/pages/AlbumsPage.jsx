import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Disc3, Play, Upload } from 'lucide-react'
import Artwork from '../components/common/Artwork'
import EmptyState from '../components/common/EmptyState'
import MediaCard from '../components/library/MediaCard'
import SongRow from '../components/library/SongRow'
import { useLibraryStore } from '../store/useLibraryStore'
import { usePlayerStore } from '../store/usePlayerStore'

export default function AlbumsPage() {
  const songs = useLibraryStore((s) => s.songs)
  const playList = usePlayerStore((s) => s.playList)
  const [selectedAlbumName, setSelectedAlbumName] = useState(null)

  const albums = useMemo(() => {
    const map = new Map()
    for (const song of songs) {
      const key = song.album || 'Single / Unknown Album'
      if (!map.has(key)) {
        map.set(key, {
          name: key,
          artist: song.artist,
          year: song.year,
          artworkUrl: song.artworkUrl,
          songs: [],
        })
      }
      map.get(key).songs.push(song)
    }
    return Array.from(map.values())
  }, [songs])

  const selectedAlbum = albums.find((a) => a.name === selectedAlbumName) || null

  if (selectedAlbum) {
    const albumSongIds = selectedAlbum.songs.map((s) => s.id)
    return (
      <div className="space-y-6">
        <button
          type="button"
          onClick={() => setSelectedAlbumName(null)}
          className="inline-flex items-center gap-2 text-sm text-zinc-400 transition hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Albums
        </button>

        <div className="flex flex-col gap-5 rounded-3xl border border-zinc-800/80 bg-zinc-900/60 p-6 sm:flex-row sm:items-end">
          <Artwork
            src={selectedAlbum.artworkUrl}
            alt={selectedAlbum.name}
            size="xl"
          />
          <div className="space-y-2">
            <p className="text-xs font-semibold tracking-wider text-emerald-400 uppercase">
              Album
            </p>
            <h2 className="text-2xl font-bold text-white sm:text-3xl">
              {selectedAlbum.name}
            </h2>
            <p className="text-sm text-zinc-400">
              {selectedAlbum.artist} • {selectedAlbum.year || 'Unknown Year'} •{' '}
              {selectedAlbum.songs.length} tracks
            </p>
            <button
              type="button"
              onClick={() => playList(albumSongIds)}
              className="mt-2 inline-flex items-center gap-2 rounded-full bg-emerald-400 px-5 py-2 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-300"
            >
              <Play className="h-4 w-4 fill-current" />
              Play Album
            </button>
          </div>
        </div>

        <div className="rounded-2xl border border-zinc-800/70 bg-zinc-900/40 p-2">
          {selectedAlbum.songs.map((song, idx) => (
            <SongRow
              key={song.id}
              song={song}
              index={idx}
              showAlbum={false}
              contextSongIds={albumSongIds}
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
          Albums
        </h2>
        <p className="text-sm text-zinc-400">
          {albums.length} albums grouped from your songs
        </p>
      </div>

      {albums.length === 0 ? (
        <EmptyState
          icon={Disc3}
          title="No albums yet"
          description="Upload MP3 files and albums will automatically appear from their ID3 tags."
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
          {albums.map((album) => (
            <MediaCard
              key={album.name}
              title={album.name}
              subtitle={`${album.artist} • ${album.songs.length} tracks`}
              artworkUrl={album.artworkUrl}
              onClick={() => setSelectedAlbumName(album.name)}
              onPlay={() => playList(album.songs.map((s) => s.id))}
            />
          ))}
        </div>
      )}
    </div>
  )
}
