import { useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  GripVertical,
  ListMusic,
  Trash2,
  X,
} from 'lucide-react'
import { useLibraryStore } from '../../store/useLibraryStore'
import { usePlayerStore } from '../../store/usePlayerStore'
import { formatDuration } from '../../utils/formatters'
import Artwork from '../common/Artwork'
import EmptyState from '../common/EmptyState'

export default function QueueDrawer({ overlayOnly = false }) {
  const queueOpen = usePlayerStore((s) => s.queueOpen)
  const setQueueOpen = usePlayerStore((s) => s.setQueueOpen)
  const queueIds = usePlayerStore((s) => s.queueIds)
  const currentSongId = usePlayerStore((s) => s.currentSongId)
  const playSong = usePlayerStore((s) => s.playSong)
  const removeFromQueue = usePlayerStore((s) => s.removeFromQueue)
  const moveQueueItem = usePlayerStore((s) => s.moveQueueItem)
  const clearUpcomingQueue = usePlayerStore((s) => s.clearUpcomingQueue)
  const clearQueue = usePlayerStore((s) => s.clearQueue)

  const songs = useLibraryStore((s) => s.songs)
  const [dragIndex, setDragIndex] = useState(null)
  const [dragOverIndex, setDragOverIndex] = useState(null)

  if (!queueOpen) return null

  const queueEntries = queueIds
    .map((id, idx) => ({
      index: idx,
      song: songs.find((s) => s.id === id),
    }))
    .filter((entry) => Boolean(entry.song))

  const currentIdx = queueEntries.findIndex(
    (entry) => entry.song.id === currentSongId,
  )
  const currentEntry = currentIdx >= 0 ? queueEntries[currentIdx] : null
  const upcomingEntries =
    currentIdx >= 0 ? queueEntries.slice(currentIdx + 1) : queueEntries
  const previousEntries = currentIdx > 0 ? queueEntries.slice(0, currentIdx) : []

  const upcomingDuration = upcomingEntries.reduce(
    (sum, e) => sum + (e.song.duration || 0),
    0,
  )

  const handleDrop = (targetIndex) => {
    if (dragIndex !== null && dragIndex !== targetIndex) {
      moveQueueItem(dragIndex, targetIndex)
    }
    setDragIndex(null)
    setDragOverIndex(null)
  }

  const renderEntryRow = ({ song, index }, { isCurrent = false } = {}) => {
    const isDropTarget = dragOverIndex === index && dragIndex !== index
    return (
      <div
        key={`${song.id}-${index}`}
        draggable={!isCurrent}
        onDragStart={() => setDragIndex(index)}
        onDragOver={(e) => {
          if (isCurrent) return
          e.preventDefault()
          setDragOverIndex(index)
        }}
        onDragLeave={() => {
          if (dragOverIndex === index) setDragOverIndex(null)
        }}
        onDrop={(e) => {
          e.preventDefault()
          handleDrop(index)
        }}
        onDragEnd={() => {
          setDragIndex(null)
          setDragOverIndex(null)
        }}
        className={`flex items-center gap-2 rounded-xl px-2 py-2 transition ${
          isCurrent
            ? 'bg-emerald-500/15 ring-1 ring-emerald-500/30'
            : isDropTarget
              ? 'bg-zinc-800 ring-1 ring-emerald-400/50'
              : 'hover:bg-zinc-900'
        }`}
      >
        {!isCurrent && (
          <span
            title="Drag to reorder"
            className="hidden cursor-grab text-zinc-600 active:cursor-grabbing sm:inline-flex"
          >
            <GripVertical className="h-3.5 w-3.5" />
          </span>
        )}

        <button
          type="button"
          onClick={() => playSong(song.id)}
          className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
        >
          <Artwork src={song.artworkUrl} alt={song.title} size="xs" />
          <div className="min-w-0 flex-1">
            <p
              className={`truncate text-xs font-semibold ${
                isCurrent ? 'text-emerald-400' : 'text-zinc-100'
              }`}
            >
              {song.title}
            </p>
            <p className="truncate text-[11px] text-zinc-400">{song.artist}</p>
          </div>
        </button>

        <div className="flex shrink-0 items-center gap-0.5">
          {!isCurrent && (
            <>
              <button
                type="button"
                disabled={index === 0}
                onClick={() => moveQueueItem(index, index - 1)}
                aria-label="Move up"
                className="rounded p-1 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200 disabled:opacity-30"
              >
                <ArrowUp className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={index === queueEntries.length - 1}
                onClick={() => moveQueueItem(index, index + 1)}
                aria-label="Move down"
                className="rounded p-1 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200 disabled:opacity-30"
              >
                <ArrowDown className="h-3.5 w-3.5" />
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => removeFromQueue(index)}
            aria-label={`Remove ${song.title} from queue`}
            className="rounded p-1 text-zinc-500 hover:bg-zinc-800 hover:text-rose-400"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    )
  }

  return (
    <aside
      className={`fixed inset-y-0 right-0 z-50 flex w-full max-w-sm flex-col border-l border-zinc-800/80 bg-zinc-950/95 shadow-2xl backdrop-blur-2xl ${
        overlayOnly ? '' : 'md:static md:z-20 md:w-84 md:shadow-none'
      }`}
    >
      <div className="flex items-center justify-between border-b border-zinc-800/80 px-4 py-4 pt-safe">
        <div className="flex items-center gap-2">
          <ListMusic className="h-4 w-4 text-emerald-400" />
          <h2 className="text-sm font-semibold text-white">Playback Queue</h2>
        </div>

        <div className="flex items-center gap-1.5">
          {upcomingEntries.length > 0 && (
            <button
              type="button"
              onClick={clearUpcomingQueue}
              className="rounded-lg px-2 py-1 text-[11px] text-zinc-400 transition hover:bg-zinc-800 hover:text-zinc-200"
            >
              Clear up next
            </button>
          )}
          {queueEntries.length > 0 && (
            <button
              type="button"
              onClick={clearQueue}
              className="rounded-lg px-2 py-1 text-[11px] text-rose-300/80 transition hover:bg-rose-500/10 hover:text-rose-300"
            >
              Clear all
            </button>
          )}
          <button
            type="button"
            onClick={() => setQueueOpen(false)}
            aria-label="Close queue"
            className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-zinc-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-3 pb-safe">
        {queueEntries.length === 0 ? (
          <EmptyState
            icon={ListMusic}
            title="Queue is empty"
            description="Play any song or tap Play Next / Add to Queue to build your lineup."
          />
        ) : (
          <>
            {currentEntry && (
              <section className="space-y-1.5">
                <p className="px-2 text-[11px] font-semibold tracking-wider text-zinc-500 uppercase">
                  Now Playing
                </p>
                {renderEntryRow(currentEntry, { isCurrent: true })}
              </section>
            )}

            {upcomingEntries.length > 0 && (
              <section className="space-y-1.5">
                <div className="flex items-center justify-between px-2">
                  <p className="text-[11px] font-semibold tracking-wider text-zinc-500 uppercase">
                    Up Next ({upcomingEntries.length})
                  </p>
                  <span className="font-mono text-[11px] text-zinc-500">
                    {formatDuration(upcomingDuration)}
                  </span>
                </div>
                <div className="space-y-1">
                  {upcomingEntries.map((entry) => renderEntryRow(entry))}
                </div>
              </section>
            )}

            {previousEntries.length > 0 && (
              <section className="space-y-1.5">
                <p className="px-2 text-[11px] font-semibold tracking-wider text-zinc-500 uppercase">
                  Earlier in Queue ({previousEntries.length})
                </p>
                <div className="space-y-1 opacity-75">
                  {previousEntries.map((entry) => renderEntryRow(entry))}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </aside>
  )
}
