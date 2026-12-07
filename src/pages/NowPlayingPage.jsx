import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  DownloadCloud,
  FileText,
  Heart,
  ListMusic,
  Loader2,
  Moon,
  Music2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  WifiOff,
} from 'lucide-react'
import Artwork from '../components/common/Artwork'
import EmptyState from '../components/common/EmptyState'
import QueueDrawer from '../components/player/QueueDrawer'
import SleepTimerMenu, {
  SleepTimerBadge,
} from '../components/player/SleepTimerMenu'
import { isIOSDevice } from '../lib/audioElement'
import { useAuthStore } from '../store/useAuthStore'
import { useLibraryStore } from '../store/useLibraryStore'
import { useOfflineStore } from '../store/useOfflineStore'
import { usePlayerStore } from '../store/usePlayerStore'
import { usePwaStore } from '../store/usePwaStore'
import { useUiStore } from '../store/useUiStore'
import { formatDuration } from '../utils/formatters'

export default function NowPlayingPage() {
  const navigate = useNavigate()
  const [showLyrics, setShowLyrics] = useState(false)
  const [showSleepMenu, setShowSleepMenu] = useState(false)
  const [scrubTime, setScrubTime] = useState(null)

  const currentSongId = usePlayerStore((s) => s.currentSongId)
  const isPlaying = usePlayerStore((s) => s.isPlaying)
  const isBuffering = usePlayerStore((s) => s.isBuffering)
  const playbackError = usePlayerStore((s) => s.playbackError)
  const currentTime = usePlayerStore((s) => s.currentTime)
  const playerDuration = usePlayerStore((s) => s.duration)
  const shuffle = usePlayerStore((s) => s.shuffle)
  const repeatMode = usePlayerStore((s) => s.repeatMode)
  const volume = usePlayerStore((s) => s.volume)
  const isMuted = usePlayerStore((s) => s.isMuted)

  const togglePlay = usePlayerStore((s) => s.togglePlay)
  const nextSong = usePlayerStore((s) => s.nextSong)
  const prevSong = usePlayerStore((s) => s.prevSong)
  const seekTo = usePlayerStore((s) => s.seekTo)
  const toggleShuffle = usePlayerStore((s) => s.toggleShuffle)
  const cycleRepeat = usePlayerStore((s) => s.cycleRepeat)
  const toggleQueue = usePlayerStore((s) => s.toggleQueue)
  const setVolume = usePlayerStore((s) => s.setVolume)
  const toggleMute = usePlayerStore((s) => s.toggleMute)

  const userId = useAuthStore((s) => s.user?.id || null)
  const songs = useLibraryStore((s) => s.songs)
  const likedIds = useLibraryStore((s) => s.likedIds)
  const toggleLike = useLibraryStore((s) => s.toggleLike)
  const offlineSongIds = useOfflineStore((s) => s.offlineSongIds)
  const downloadingIds = useOfflineStore((s) => s.downloadingIds)
  const saveTrackOffline = useOfflineStore((s) => s.saveTrackOffline)
  const removeTrackOffline = useOfflineStore((s) => s.removeTrackOffline)
  const isOnline = usePwaStore((s) => s.isOnline)
  const sleepTimerMode = useUiStore((s) => s.sleepTimerMode)

  const song = songs.find((s) => s.id === currentSongId) || songs[0]

  if (!song) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-zinc-950 px-5 pt-safe pb-safe">
        <div className="w-full max-w-md">
          <EmptyState
            icon={Music2}
            title="Nothing playing yet"
            description="Upload MP3 songs or select a track from your library to start streaming."
            action={
              <Link
                to="/library"
                className="rounded-full bg-emerald-400 px-5 py-2 text-xs font-semibold text-zinc-950"
              >
                Go to Library
              </Link>
            }
          />
        </div>
      </div>
    )
  }

  const totalDuration = playerDuration || song.duration || 0
  const displayedTime = scrubTime !== null ? scrubTime : currentTime
  const isLiked = likedIds.includes(song.id)
  const isOffline = offlineSongIds.includes(song.id)
  const isDownloading = downloadingIds.includes(song.id)
  const progressPct = totalDuration
    ? Math.min(100, (displayedTime / totalDuration) * 100)
    : 0
  const hideIosVolume = isIOSDevice()

  const commitSeek = (val) => {
    setScrubTime(null)
    seekTo(val)
  }

  return (
    <div className="relative flex min-h-dvh flex-col justify-between overflow-hidden bg-zinc-950 px-5 pt-safe pb-safe text-white">
      {/* Blurred Ambient Artwork Backdrop */}
      {song.artworkUrl && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-35 blur-3xl"
          style={{
            backgroundImage: `url("${song.artworkUrl}")`,
            backgroundPosition: 'center',
            backgroundSize: 'cover',
          }}
        />
      )}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/50 via-zinc-950/75 to-black"
      />

      <div className="relative z-10 mx-auto flex w-full max-w-lg flex-1 flex-col justify-between py-5">
        {/* Top Bar */}
        <header className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => navigate(-1)}
            aria-label="Minimize Now Playing"
            className="rounded-full bg-white/10 p-2.5 text-white backdrop-blur transition hover:bg-white/20"
          >
            <ChevronDown className="h-5 w-5" />
          </button>

          <div className="min-w-0 flex-1 text-center">
            <p className="text-[11px] font-semibold tracking-widest text-zinc-400 uppercase">
              Playing from Library
            </p>
            <p className="truncate text-xs font-medium text-zinc-200">
              {song.album}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowSleepMenu((v) => !v)}
              aria-label="Sleep Timer"
              className={`inline-flex items-center gap-1 rounded-full p-2.5 backdrop-blur transition ${
                sleepTimerMode || showSleepMenu
                  ? 'bg-emerald-400/20 text-emerald-300 ring-1 ring-emerald-400/40'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <Moon className="h-4 w-4" />
              <SleepTimerBadge />
            </button>

            <button
              type="button"
              onClick={() => setShowLyrics((v) => !v)}
              aria-label="Toggle lyrics"
              className={`rounded-full p-2.5 backdrop-blur transition ${
                showLyrics
                  ? 'bg-emerald-400 text-zinc-950'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <FileText className="h-4 w-4" />
            </button>
          </div>
        </header>

        {showSleepMenu && (
          <div className="mt-3 rounded-2xl border border-white/10 bg-zinc-900/90 p-4 backdrop-blur-xl">
            <SleepTimerMenu onClose={() => setShowSleepMenu(false)} />
          </div>
        )}

        {playbackError && (
          <div className="mt-3 flex items-center gap-2 rounded-2xl border border-amber-500/30 bg-amber-500/15 px-3.5 py-2.5 text-xs text-amber-200 backdrop-blur">
            <AlertCircle className="h-4 w-4 shrink-0 text-amber-400" />
            <span>{playbackError}</span>
          </div>
        )}

        {/* Center Artwork or Lyrics */}
        <div className="my-6 flex flex-1 items-center justify-center">
          {showLyrics ? (
            <div className="h-72 w-full overflow-y-auto rounded-3xl border border-white/10 bg-black/40 p-6 backdrop-blur-xl sm:h-80">
              <p className="mb-3 text-xs font-semibold tracking-wider text-emerald-400 uppercase">
                Lyrics Preview
              </p>
              {song.lyrics ? (
                <pre className="whitespace-pre-wrap font-sans text-base leading-relaxed text-zinc-200">
                  {song.lyrics}
                </pre>
              ) : (
                <p className="text-sm text-zinc-400">
                  No LRC lyrics attached to this track.
                </p>
              )}
            </div>
          ) : (
            <div className="w-full max-w-[320px] sm:max-w-[360px]">
              <Artwork
                src={song.artworkUrl}
                alt={song.title}
                size="full"
                className="shadow-2xl shadow-black/80 transition duration-300"
              />
            </div>
          )}
        </div>

        {/* Metadata, Seek & Controls */}
        <div className="space-y-5 pb-4">
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0 flex-1">
              <h1 className="truncate text-xl font-bold tracking-tight text-white sm:text-2xl">
                {song.title}
              </h1>
              <p className="mt-0.5 truncate text-sm text-zinc-300">
                {song.artist}
              </p>
            </div>
            <div className="flex items-center gap-1">
              {!isOnline && (
                <span
                  title="Offline mode"
                  className="mr-1 inline-flex items-center gap-1 rounded-full bg-zinc-800/90 px-2 py-1 text-[10px] font-medium text-amber-300"
                >
                  <WifiOff className="h-3 w-3" />
                  Offline
                </span>
              )}
              {song.storagePath && userId && (
                <button
                  type="button"
                  disabled={isDownloading}
                  onClick={() =>
                    isOffline
                      ? removeTrackOffline(userId, song.id, song.title)
                      : saveTrackOffline(userId, song)
                  }
                  aria-label={
                    isOffline
                      ? 'Remove offline download'
                      : 'Save song for offline playback'
                  }
                  className={`rounded-full p-2.5 transition ${
                    isOffline
                      ? 'bg-emerald-500/15 text-emerald-400'
                      : 'text-zinc-300 hover:bg-white/10'
                  }`}
                >
                  {isDownloading ? (
                    <Loader2 className="h-5 w-5 animate-spin text-cyan-400" />
                  ) : isOffline ? (
                    <CheckCircle2 className="h-5 w-5" />
                  ) : (
                    <DownloadCloud className="h-5 w-5" />
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={() => toggleLike(song.id)}
                aria-label={isLiked ? 'Unlike song' : 'Like song'}
                className={`rounded-full p-2.5 transition ${
                  isLiked
                    ? 'bg-emerald-500/15 text-emerald-400'
                    : 'text-zinc-300 hover:bg-white/10'
                }`}
              >
                <Heart className={`h-6 w-6 ${isLiked ? 'fill-current' : ''}`} />
              </button>
            </div>
          </div>

          {/* Seek Bar */}
          <div className="space-y-1.5">
            <div className="relative flex items-center">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                <div
                  className="h-full rounded-full bg-white"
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
                aria-label="Seek song"
                className="player-range absolute inset-0 h-6 w-full opacity-0 hover:opacity-100"
              />
            </div>
            <div className="flex justify-between font-mono text-xs text-zinc-400 tabular-nums">
              <span>{formatDuration(displayedTime)}</span>
              <span>{formatDuration(totalDuration)}</span>
            </div>
          </div>

          {/* Playback Buttons */}
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={toggleShuffle}
              aria-label={`Shuffle ${shuffle ? 'on' : 'off'}`}
              className={`relative rounded-full p-2.5 transition ${
                shuffle
                  ? 'bg-emerald-500/15 text-emerald-400'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Shuffle className="h-5 w-5" />
              {shuffle && (
                <span className="absolute right-1/2 bottom-1 h-1 w-1 translate-x-1/2 rounded-full bg-emerald-400" />
              )}
            </button>

            <button
              type="button"
              onClick={prevSong}
              aria-label="Previous"
              className="rounded-full p-3 text-white transition active:scale-95"
            >
              <SkipBack className="h-7 w-7 fill-current" />
            </button>

            <button
              type="button"
              onClick={togglePlay}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className="flex h-16 w-16 items-center justify-center rounded-full bg-white text-zinc-950 shadow-xl transition hover:scale-105 active:scale-95"
            >
              {isBuffering ? (
                <Loader2 className="h-7 w-7 animate-spin" />
              ) : isPlaying ? (
                <Pause className="h-7 w-7 fill-current" />
              ) : (
                <Play className="ml-1 h-7 w-7 fill-current" />
              )}
            </button>

            <button
              type="button"
              onClick={() => nextSong()}
              aria-label="Next"
              className="rounded-full p-3 text-white transition active:scale-95"
            >
              <SkipForward className="h-7 w-7 fill-current" />
            </button>

            <button
              type="button"
              onClick={cycleRepeat}
              aria-label={`Repeat: ${repeatMode}`}
              className={`relative rounded-full p-2.5 transition ${
                repeatMode !== 'off'
                  ? 'bg-emerald-500/15 text-emerald-400'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              {repeatMode === 'one' ? (
                <Repeat1 className="h-5 w-5" />
              ) : (
                <Repeat className="h-5 w-5" />
              )}
              {repeatMode !== 'off' && (
                <span className="absolute right-1/2 bottom-1 h-1 w-1 translate-x-1/2 rounded-full bg-emerald-400" />
              )}
            </button>
          </div>

          {/* Bottom Utility Row */}
          <div className="flex items-center justify-between gap-4 pt-2">
            <div className="flex flex-1 items-center gap-2">
              <button
                type="button"
                onClick={toggleMute}
                aria-label={isMuted ? 'Unmute' : 'Mute'}
                className="text-zinc-400 hover:text-white"
              >
                {isMuted || (!hideIosVolume && volume === 0) ? (
                  <VolumeX className="h-4 w-4" />
                ) : (
                  <Volume2 className="h-4 w-4" />
                )}
              </button>
              {hideIosVolume ? (
                <span className="text-[11px] text-zinc-400">
                  Use iPhone buttons for volume
                </span>
              ) : (
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={isMuted ? 0 : volume}
                  onChange={(e) => setVolume(Number(e.target.value))}
                  aria-label="Volume"
                  className="h-1 w-28 accent-white"
                />
              )}
            </div>

            <button
              type="button"
              onClick={toggleQueue}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3.5 py-1.5 text-xs font-medium text-zinc-200 hover:bg-white/10"
            >
              <ListMusic className="h-3.5 w-3.5" />
              Queue
            </button>
          </div>
        </div>
      </div>

      {/* Overlay Queue Drawer directly inside Now Playing */}
      <QueueDrawer overlayOnly />
    </div>
  )
}
