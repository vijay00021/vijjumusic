import { Play } from 'lucide-react'
import Artwork from '../common/Artwork'

export default function MediaCard({
  title,
  subtitle,
  artworkUrl,
  customArtwork = null,
  onClick,
  onPlay,
}) {
  return (
    <div
      onClick={onClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onClick?.()
        }
      }}
      className="group relative cursor-pointer rounded-2xl border border-zinc-800/70 bg-zinc-900/50 p-3.5 transition duration-200 hover:border-zinc-700/80 hover:bg-zinc-900"
    >
      <div className="relative overflow-hidden rounded-xl">
        <div className="transition duration-300 group-hover:scale-[1.03]">
          {customArtwork || (
            <Artwork
              src={artworkUrl}
              alt={title}
              size="full"
              className="rounded-xl"
            />
          )}
        </div>
        {onPlay && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onPlay()
            }}
            aria-label={`Play ${title}`}
            className="absolute right-2.5 bottom-2.5 flex h-10 w-10 translate-y-2 items-center justify-center rounded-full bg-emerald-500 text-zinc-950 opacity-0 shadow-lg shadow-black/50 transition duration-200 group-hover:translate-y-0 group-hover:opacity-100 hover:scale-105"
          >
            <Play className="ml-0.5 h-5 w-5 fill-current" />
          </button>
        )}
      </div>

      <div className="mt-3 min-w-0">
        <p className="truncate text-sm font-semibold text-zinc-100">{title}</p>
        {subtitle && (
          <p className="mt-0.5 truncate text-xs text-zinc-400">{subtitle}</p>
        )}
      </div>
    </div>
  )
}
