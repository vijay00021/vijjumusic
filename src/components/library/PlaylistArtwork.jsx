import { ListMusic } from 'lucide-react'
import Artwork from '../common/Artwork'

const SIZE_CLASSES = {
  sm: 'h-11 w-11 rounded-xl',
  md: 'h-16 w-16 rounded-none',
  xl: 'h-44 w-44 rounded-2xl',
  full: 'aspect-square w-full rounded-xl',
}

/**
 * Renders custom uploaded playlist artwork when set, or automatically builds
 * a 2x2 cover mosaic from the playlist's songs.
 */
export default function PlaylistArtwork({
  playlist,
  songs = [],
  size = 'full',
  className = '',
}) {
  if (playlist?.artworkUrl) {
    return (
      <Artwork
        src={playlist.artworkUrl}
        alt={playlist.name}
        size={size}
        className={className}
      />
    )
  }

  const songMap = new Map((songs || []).map((s) => [s.id, s]))
  const coverUrls = []
  const seenUrls = new Set()

  for (const songId of playlist?.songIds || []) {
    const url = songMap.get(songId)?.artworkUrl
    if (url && !seenUrls.has(url)) {
      seenUrls.add(url)
      coverUrls.push(url)
      if (coverUrls.length === 4) break
    }
  }

  if (coverUrls.length === 1) {
    return (
      <Artwork
        src={coverUrls[0]}
        alt={playlist?.name || 'Playlist'}
        size={size}
        className={className}
      />
    )
  }

  const sizeClass = SIZE_CLASSES[size] || SIZE_CLASSES.full

  if (coverUrls.length >= 2) {
    const tiles = [...coverUrls]
    while (tiles.length < 4) {
      tiles.push(coverUrls[tiles.length % coverUrls.length])
    }

    return (
      <div
        aria-label={playlist?.name || 'Playlist artwork'}
        className={`${sizeClass} grid shrink-0 grid-cols-2 grid-rows-2 overflow-hidden bg-zinc-900 ring-1 ring-white/10 ${className}`}
      >
        {tiles.map((src, idx) => (
          <img
            key={`${src}-${idx}`}
            src={src}
            alt=""
            loading="lazy"
            className="h-full w-full object-cover"
          />
        ))}
      </div>
    )
  }

  return (
    <div
      aria-label={playlist?.name || 'Playlist artwork'}
      className={`${sizeClass} flex shrink-0 items-center justify-center bg-gradient-to-br from-zinc-800 to-zinc-900 ring-1 ring-white/10 ${className}`}
    >
      <ListMusic className="h-1/3 w-1/3 text-zinc-500" />
    </div>
  )
}
