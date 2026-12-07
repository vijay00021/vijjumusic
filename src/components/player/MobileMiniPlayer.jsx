import { useNavigate } from 'react-router-dom'
import { Loader2, Pause, Play, SkipForward } from 'lucide-react'
import { useLibraryStore } from '../../store/useLibraryStore'
import { usePlayerStore } from '../../store/usePlayerStore'
import Artwork from '../common/Artwork'

export default function MobileMiniPlayer() {
  const navigate = useNavigate()
  const currentSongId = usePlayerStore((s) => s.currentSongId)
  const isPlaying = usePlayerStore((s) => s.isPlaying)
  const isBuffering = usePlayerStore((s) => s.isBuffering)
  const currentTime = usePlayerStore((s) => s.currentTime)
  const playerDuration = usePlayerStore((s) => s.duration)
  const togglePlay = usePlayerStore((s) => s.togglePlay)
  const nextSong = usePlayerStore((s) => s.nextSong)
  const songs = useLibraryStore((s) => s.songs)

  const song = songs.find((s) => s.id === currentSongId) || songs[0]
  if (!song) return null

  const totalDuration = playerDuration || song.duration || 0
  const progressPct = totalDuration
    ? Math.min(100, (currentTime / totalDuration) * 100)
    : 0

  return (
    <div className="fixed right-3 left-3 z-40 bottom-[calc(4.15rem+env(safe-area-inset-bottom,0px))] md:hidden">
      <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-zinc-900/90 shadow-2xl shadow-black/70 backdrop-blur-xl">
        <div
          onClick={() => navigate('/now-playing')}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter') navigate('/now-playing')
          }}
          className="flex cursor-pointer items-center gap-3 px-3 py-2.5"
        >
          <Artwork src={song.artworkUrl} alt={song.title} size="xs" />

          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-white">
              {song.title}
            </p>
            <p className="truncate text-xs text-zinc-400">{song.artist}</p>
          </div>

          <div
            className="flex items-center gap-1"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={togglePlay}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-zinc-950 transition active:scale-95"
            >
              {isBuffering ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : isPlaying ? (
                <Pause className="h-4 w-4 fill-current" />
              ) : (
                <Play className="ml-0.5 h-4 w-4 fill-current" />
              )}
            </button>
            <button
              type="button"
              onClick={() => nextSong()}
              aria-label="Next song"
              className="flex h-9 w-9 items-center justify-center rounded-full text-zinc-200 transition hover:bg-zinc-800 active:scale-95"
            >
              <SkipForward className="h-4 w-4 fill-current" />
            </button>
          </div>
        </div>

        <div className="h-0.5 w-full bg-zinc-800">
          <div
            className="h-full bg-emerald-400 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>
    </div>
  )
}
