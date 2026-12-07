import { useState } from 'react'
import {
  Check,
  CheckCircle2,
  Heart,
  ListPlus,
  ListStart,
  Loader2,
  Pause,
  Play,
} from 'lucide-react'
import { useLibraryStore } from '../../store/useLibraryStore'
import { useOfflineStore } from '../../store/useOfflineStore'
import { usePlayerStore } from '../../store/usePlayerStore'
import { formatDuration } from '../../utils/formatters'
import Artwork from '../common/Artwork'
import SongActionMenu from './SongActionMenu'

export default function SongRow({
  song,
  index,
  contextSongIds,
  showAlbum = true,
  trailingAction = null,
  onRequestDelete = null,
}) {
  const currentSongId = usePlayerStore((s) => s.currentSongId)
  const isPlaying = usePlayerStore((s) => s.isPlaying)
  const playSong = usePlayerStore((s) => s.playSong)
  const togglePlay = usePlayerStore((s) => s.togglePlay)
  const addToQueue = usePlayerStore((s) => s.addToQueue)
  const playNext = usePlayerStore((s) => s.playNext)

  const likedIds = useLibraryStore((s) => s.likedIds)
  const toggleLike = useLibraryStore((s) => s.toggleLike)
  const offlineSongIds = useOfflineStore((s) => s.offlineSongIds)
  const downloadingIds = useOfflineStore((s) => s.downloadingIds)

  const [queuedFeedback, setQueuedFeedback] = useState(null)

  const isCurrent = currentSongId === song.id
  const isLiked = likedIds.includes(song.id)
  const isOffline = offlineSongIds.includes(song.id)
  const isDownloading = downloadingIds.includes(song.id)

  const handlePlay = () => {
    if (isCurrent) {
      togglePlay()
    } else {
      playSong(song.id, contextSongIds)
    }
  }

  const triggerFeedback = (kind) => {
    setQueuedFeedback(kind)
    window.setTimeout(() => {
      setQueuedFeedback((prev) => (prev === kind ? null : prev))
    }, 1200)
  }

  return (
    <div
      className={`group flex items-center gap-2.5 rounded-xl px-2.5 py-2 transition sm:gap-3 ${
        isCurrent
          ? 'bg-zinc-800/80 ring-1 ring-white/10'
          : 'hover:bg-zinc-900/80'
      }`}
    >
      <button
        type="button"
        onClick={handlePlay}
        aria-label={isCurrent && isPlaying ? `Pause ${song.title}` : `Play ${song.title}`}
        className="hidden w-7 shrink-0 items-center justify-center text-xs font-medium text-zinc-400 sm:flex"
      >
        {isCurrent && isPlaying ? (
          <Pause className="h-4 w-4 text-emerald-400" />
        ) : (
          <>
            <span className="group-hover:hidden">
              {typeof index === 'number' ? index + 1 : '•'}
            </span>
            <Play className="hidden h-4 w-4 text-white group-hover:block" />
          </>
        )}
      </button>

      <button
        type="button"
        onClick={handlePlay}
        className="flex min-w-0 flex-1 items-center gap-3 text-left"
      >
        <div className="relative shrink-0">
          <Artwork src={song.artworkUrl} alt={song.title} size="sm" />
          {isCurrent && (
            <span className="absolute inset-0 flex items-center justify-center rounded-xl bg-black/45 sm:hidden">
              {isPlaying ? (
                <Pause className="h-4 w-4 text-emerald-400" />
              ) : (
                <Play className="h-4 w-4 text-white" />
              )}
            </span>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <p
              className={`truncate text-sm font-medium ${
                isCurrent ? 'text-emerald-400' : 'text-zinc-100'
              }`}
            >
              {song.title}
            </p>
            {isDownloading ? (
              <Loader2
                title="Saving offline"
                className="h-3.5 w-3.5 shrink-0 animate-spin text-cyan-400"
              />
            ) : isOffline ? (
              <CheckCircle2
                title="Available offline"
                className="h-3.5 w-3.5 shrink-0 text-emerald-400"
              />
            ) : null}
          </div>
          <p className="truncate text-xs text-zinc-400">{song.artist}</p>
        </div>
      </button>

      {showAlbum && (
        <p className="hidden w-44 truncate text-xs text-zinc-400 lg:block">
          {song.album}
        </p>
      )}

      <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
        <button
          type="button"
          onClick={() => toggleLike(song.id)}
          aria-label={isLiked ? 'Remove from Liked Songs' : 'Add to Liked Songs'}
          className={`rounded-lg p-1.5 transition sm:p-2 ${
            isLiked
              ? 'text-emerald-400 hover:bg-emerald-500/10'
              : 'text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200'
          }`}
        >
          <Heart className={`h-4 w-4 ${isLiked ? 'fill-current' : ''}`} />
        </button>

        <button
          type="button"
          onClick={() => {
            playNext(song.id)
            triggerFeedback('next')
          }}
          title="Play next"
          aria-label={`Play ${song.title} next`}
          className={`hidden rounded-lg p-2 transition md:inline-flex ${
            queuedFeedback === 'next'
              ? 'text-emerald-400'
              : 'text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200'
          }`}
        >
          {queuedFeedback === 'next' ? (
            <Check className="h-4 w-4" />
          ) : (
            <ListStart className="h-4 w-4" />
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            addToQueue(song.id)
            triggerFeedback('end')
          }}
          title="Add to queue"
          aria-label={`Add ${song.title} to queue`}
          className={`hidden rounded-lg p-2 transition md:inline-flex ${
            queuedFeedback === 'end'
              ? 'text-emerald-400'
              : 'text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200'
          }`}
        >
          {queuedFeedback === 'end' ? (
            <Check className="h-4 w-4" />
          ) : (
            <ListPlus className="h-4 w-4" />
          )}
        </button>

        <span className="hidden w-10 text-right font-mono text-xs text-zinc-400 tabular-nums sm:inline-block">
          {formatDuration(song.duration)}
        </span>

        {trailingAction}

        <SongActionMenu song={song} onRequestDelete={onRequestDelete} />
      </div>
    </div>
  )
}
