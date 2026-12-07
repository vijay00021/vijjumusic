import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Heart,
  ListMusic,
  Loader2,
  Maximize2,
  Moon,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { isIOSDevice } from '../../lib/audioElement'
import { useLibraryStore } from '../../store/useLibraryStore'
import { usePlayerStore } from '../../store/usePlayerStore'
import { useUiStore } from '../../store/useUiStore'
import { formatDuration } from '../../utils/formatters'
import Artwork from '../common/Artwork'
import SleepTimerMenu, { SleepTimerBadge } from './SleepTimerMenu'

export default function DesktopPlayerBar() {
  const currentSongId = usePlayerStore((s) => s.currentSongId)
  const isPlaying = usePlayerStore((s) => s.isPlaying)
  const isBuffering = usePlayerStore((s) => s.isBuffering)
  const currentTime = usePlayerStore((s) => s.currentTime)
  const playerDuration = usePlayerStore((s) => s.duration)
  const volume = usePlayerStore((s) => s.volume)
  const isMuted = usePlayerStore((s) => s.isMuted)
  const shuffle = usePlayerStore((s) => s.shuffle)
  const repeatMode = usePlayerStore((s) => s.repeatMode)
  const queueOpen = usePlayerStore((s) => s.queueOpen)

  const togglePlay = usePlayerStore((s) => s.togglePlay)
  const nextSong = usePlayerStore((s) => s.nextSong)
  const prevSong = usePlayerStore((s) => s.prevSong)
  const seekTo = usePlayerStore((s) => s.seekTo)
  const setVolume = usePlayerStore((s) => s.setVolume)
  const toggleMute = usePlayerStore((s) => s.toggleMute)
  const toggleShuffle = usePlayerStore((s) => s.toggleShuffle)
  const cycleRepeat = usePlayerStore((s) => s.cycleRepeat)
  const toggleQueue = usePlayerStore((s) => s.toggleQueue)

  const songs = useLibraryStore((s) => s.songs)
  const likedIds = useLibraryStore((s) => s.likedIds)
  const toggleLike = useLibraryStore((s) => s.toggleLike)

  const sleepTimerMode = useUiStore((s) => s.sleepTimerMode)

  const [scrubTime, setScrubTime] = useState(null)
  const [sleepPopoverOpen, setSleepPopoverOpen] = useState(false)

  const song = songs.find((s) => s.id === currentSongId) || songs[0]
  if (!song) return null

  const totalDuration = playerDuration || song.duration || 0
  const displayedTime = scrubTime !== null ? scrubTime : currentTime
  const isLiked = likedIds.includes(song.id)
  const progressPct = totalDuration
    ? Math.min(100, (displayedTime / totalDuration) * 100)
    : 0
  const hideIosVolume = isIOSDevice()

  const commitSeek = (val) => {
    setScrubTime(null)
    seekTo(val)
  }

  return (
    <footer className="relative hidden h-22 shrink-0 items-center justify-between gap-4 border-t border-zinc-800/80 bg-zinc-950/95 px-5 backdrop-blur-xl md:flex">
      {/* Track Info */}
      <div className="flex w-72 min-w-0 items-center gap-3">
        <Link to="/now-playing" className="shrink-0 transition hover:scale-105">
          <Artwork src={song.artworkUrl} alt={song.title} size="md" />
        </Link>
        <div className="min-w-0 flex-1">
          <Link
            to="/now-playing"
            className="block truncate text-sm font-semibold text-white hover:underline"
          >
            {song.title}
          </Link>
          <p className="truncate text-xs text-zinc-400">{song.artist}</p>
        </div>
        <button
          type="button"
          onClick={() => toggleLike(song.id)}
          aria-label={isLiked ? 'Unlike song' : 'Like song'}
          className={`rounded-lg p-1.5 transition ${
            isLiked
              ? 'text-emerald-400 hover:bg-emerald-500/10'
              : 'text-zinc-400 hover:text-white'
          }`}
        >
          <Heart className={`h-4 w-4 ${isLiked ? 'fill-current' : ''}`} />
        </button>
      </div>

      {/* Transport + Seek Bar */}
      <div className="flex max-w-xl flex-1 flex-col items-center gap-1.5">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={toggleShuffle}
            title="Shuffle (S)"
            aria-label={`Shuffle ${shuffle ? 'on' : 'off'}`}
            className={`relative rounded-lg p-1.5 transition ${
              shuffle
                ? 'bg-emerald-500/15 text-emerald-400'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Shuffle className="h-4 w-4" />
            {shuffle && (
              <span className="absolute right-1/2 -bottom-0.5 h-1 w-1 translate-x-1/2 rounded-full bg-emerald-400" />
            )}
          </button>

          <button
            type="button"
            onClick={prevSong}
            title="Previous (Shift + Left)"
            aria-label="Previous track"
            className="rounded-lg p-1.5 text-zinc-300 transition hover:text-white"
          >
            <SkipBack className="h-5 w-5 fill-current" />
          </button>

          <button
            type="button"
            onClick={togglePlay}
            title="Play / Pause (Space)"
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-zinc-950 shadow transition hover:scale-105"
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
            title="Next (Shift + Right)"
            aria-label="Next track"
            className="rounded-lg p-1.5 text-zinc-300 transition hover:text-white"
          >
            <SkipForward className="h-5 w-5 fill-current" />
          </button>

          <button
            type="button"
            onClick={cycleRepeat}
            title={`Repeat: ${repeatMode} (R)`}
            aria-label={`Repeat mode: ${repeatMode}`}
            className={`relative rounded-lg p-1.5 transition ${
              repeatMode !== 'off'
                ? 'bg-emerald-500/15 text-emerald-400'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            {repeatMode === 'one' ? (
              <Repeat1 className="h-4 w-4" />
            ) : (
              <Repeat className="h-4 w-4" />
            )}
            {repeatMode !== 'off' && (
              <span className="absolute right-1/2 -bottom-0.5 h-1 w-1 translate-x-1/2 rounded-full bg-emerald-400" />
            )}
          </button>
        </div>

        <div className="flex w-full items-center gap-2.5">
          <span className="w-10 text-right font-mono text-[11px] text-zinc-400 tabular-nums">
            {formatDuration(displayedTime)}
          </span>
          <div className="relative flex flex-1 items-center">
            <div className="h-1 w-full overflow-hidden rounded-full bg-zinc-800">
              <div
                className="h-full rounded-full bg-emerald-400"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <input
              type="range"
              min={0}
              max={totalDuration || 1}
              value={displayedTime}
              onChange={(e) => setScrubTime(Number(e.target.value))}
              onMouseUp={(e) => commitSeek(Number(e.currentTarget.value))}
              onTouchEnd={(e) => commitSeek(Number(e.currentTarget.value))}
              onKeyUp={(e) => commitSeek(Number(e.currentTarget.value))}
              aria-label="Seek audio position"
              className="player-range absolute inset-0 h-full w-full opacity-0 hover:opacity-100"
            />
          </div>
          <span className="w-10 font-mono text-[11px] text-zinc-400 tabular-nums">
            {formatDuration(totalDuration)}
          </span>
        </div>
      </div>

      {/* Sleep Timer, Queue, Volume & Expand */}
      <div className="relative flex w-72 items-center justify-end gap-1.5">
        <button
          type="button"
          onClick={() => setSleepPopoverOpen((v) => !v)}
          title="Sleep Timer"
          aria-label="Sleep Timer"
          className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 transition ${
            sleepTimerMode
              ? 'bg-emerald-500/15 text-emerald-400'
              : 'text-zinc-400 hover:bg-zinc-800 hover:text-white'
          }`}
        >
          <Moon className="h-4 w-4" />
          <SleepTimerBadge />
        </button>

        <button
          type="button"
          onClick={toggleQueue}
          title="Playback Queue (Q)"
          aria-label="Toggle queue"
          className={`rounded-lg p-2 transition ${
            queueOpen
              ? 'bg-emerald-500/15 text-emerald-400'
              : 'text-zinc-400 hover:bg-zinc-800 hover:text-white'
          }`}
        >
          <ListMusic className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={toggleMute}
          title="Mute / Unmute (M)"
          aria-label={isMuted ? 'Unmute' : 'Mute'}
          className="rounded-lg p-2 text-zinc-400 transition hover:bg-zinc-800 hover:text-white"
        >
          {isMuted || (!hideIosVolume && volume === 0) ? (
            <VolumeX className="h-4 w-4" />
          ) : (
            <Volume2 className="h-4 w-4" />
          )}
        </button>

        {!hideIosVolume && (
          <div className="relative flex w-22 items-center">
            <div className="h-1 w-full overflow-hidden rounded-full bg-zinc-800">
              <div
                className="h-full rounded-full bg-zinc-200"
                style={{ width: `${(isMuted ? 0 : volume) * 100}%` }}
              />
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={isMuted ? 0 : volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              aria-label="Volume"
              className="player-range absolute inset-0 h-full w-full opacity-0 hover:opacity-100"
            />
          </div>
        )}

        <Link
          to="/now-playing"
          aria-label="Open Now Playing"
          className="rounded-lg p-2 text-zinc-400 transition hover:bg-zinc-800 hover:text-white"
        >
          <Maximize2 className="h-4 w-4" />
        </Link>

        {sleepPopoverOpen && (
          <div className="absolute right-0 bottom-20 z-50 w-72 rounded-2xl border border-zinc-800 bg-zinc-900/95 p-4 shadow-2xl backdrop-blur-xl">
            <SleepTimerMenu onClose={() => setSleepPopoverOpen(false)} />
          </div>
        )}
      </div>
    </footer>
  )
}
