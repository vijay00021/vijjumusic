import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  DownloadCloud,
  HardDrive,
  Info,
  Play,
  Shuffle,
  Trash2,
} from 'lucide-react'
import EmptyState from '../components/common/EmptyState'
import SongRow from '../components/library/SongRow'
import { useAuthStore } from '../store/useAuthStore'
import { useLibraryStore } from '../store/useLibraryStore'
import { useOfflineStore } from '../store/useOfflineStore'
import { usePlayerStore } from '../store/usePlayerStore'
import { formatBytes } from '../utils/formatters'

export default function OfflinePage() {
  const userId = useAuthStore((s) => s.user?.id || null)
  const songs = useLibraryStore((s) => s.songs)
  const offlineSongIds = useOfflineStore((s) => s.offlineSongIds)
  const offlineSizesById = useOfflineStore((s) => s.offlineSizesById)
  const totalOfflineBytes = useOfflineStore((s) => s.totalOfflineBytes)
  const storageEstimate = useOfflineStore((s) => s.storageEstimate)
  const removeTrackOffline = useOfflineStore((s) => s.removeTrackOffline)
  const clearAllOffline = useOfflineStore((s) => s.clearAllOffline)
  const playList = usePlayerStore((s) => s.playList)

  const [confirmClearOpen, setConfirmClearOpen] = useState(false)

  const offlineSongs = offlineSongIds
    .map((id) => songs.find((s) => s.id === id))
    .filter(Boolean)

  const validIds = offlineSongs.map((s) => s.id)

  const handleConfirmClear = async () => {
    await clearAllOffline(userId)
    setConfirmClearOpen(false)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="hidden text-2xl font-bold tracking-tight text-white md:block">
            Offline Music
          </h2>
          <p className="text-sm text-zinc-400">
            Selected tracks stored locally on this device for offline playback
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {offlineSongs.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => playList(validIds, { shuffle: false })}
                className="inline-flex items-center gap-2 rounded-full bg-emerald-400 px-4 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-300"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                Play All
              </button>
              <button
                type="button"
                onClick={() => playList(validIds, { shuffle: true })}
                className="inline-flex items-center gap-2 rounded-full border border-zinc-800 bg-zinc-900 px-4 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
              >
                <Shuffle className="h-3.5 w-3.5" />
                Shuffle
              </button>
              <button
                type="button"
                onClick={() => setConfirmClearOpen(true)}
                className="inline-flex items-center gap-2 rounded-full border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs font-medium text-rose-200 hover:bg-rose-500/20"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear Offline Music
              </button>
            </>
          )}
        </div>
      </div>

      {/* Offline Storage Card */}
      <section className="space-y-3 rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <HardDrive className="h-4 w-4 text-emerald-400" />
            <h3 className="text-sm font-semibold text-white">
              Device Offline Storage
            </h3>
          </div>
          <span className="font-mono text-xs text-zinc-200">
            {formatBytes(totalOfflineBytes)} ({offlineSongs.length}{' '}
            {offlineSongs.length === 1 ? 'track' : 'tracks'})
          </span>
        </div>

        {storageEstimate?.quota && (
          <p className="text-xs text-zinc-400">
            Estimated browser origin usage: {formatBytes(storageEstimate.usage || 0)}{' '}
            of {formatBytes(storageEstimate.quota)} quota.
          </p>
        )}

        <div className="flex items-start gap-2.5 rounded-xl border border-zinc-800 bg-zinc-950/70 p-3 text-xs text-zinc-400">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-cyan-400" />
          <p>
            Offline songs are saved only when you choose{' '}
            <strong className="text-zinc-200">Save Offline</strong>, are isolated
            to your account, and are automatically cleared when you sign out. On
            iPhone Safari, Apple may evict cached website storage if device storage
            runs low or if the app is unused for extended periods.
          </p>
        </div>
      </section>

      {offlineSongs.length === 0 ? (
        <EmptyState
          icon={DownloadCloud}
          title="No offline songs saved"
          description="Open the three-dot menu on any cloud track and select Save Offline to listen without internet."
          action={
            <Link
              to="/library"
              className="rounded-full bg-emerald-400 px-5 py-2 text-xs font-semibold text-zinc-950"
            >
              Browse Music Library
            </Link>
          }
        />
      ) : (
        <div className="rounded-2xl border border-zinc-800/70 bg-zinc-900/40 p-2">
          {offlineSongs.map((song, idx) => (
            <SongRow
              key={song.id}
              song={song}
              index={idx}
              contextSongIds={validIds}
              trailingAction={
                <div className="flex items-center gap-1.5 pl-1">
                  <span className="hidden font-mono text-[11px] text-zinc-500 sm:inline">
                    {formatBytes(offlineSizesById[song.id] || song.fileSize || 0)}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeTrackOffline(userId, song.id, song.title)}
                    aria-label={`Remove ${song.title} from offline`}
                    title="Remove offline download"
                    className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-zinc-800 hover:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              }
            />
          ))}
        </div>
      )}

      {confirmClearOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-3xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl">
            <h3 className="text-base font-semibold text-white">
              Clear All Offline Music?
            </h3>
            <p className="mt-2 text-xs text-zinc-400">
              Removes locally cached offline audio files from this device. Your
              cloud songs in VijjuMusic remain untouched.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmClearOpen(false)}
                className="rounded-xl border border-zinc-800 px-4 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmClear}
                className="rounded-xl bg-rose-500 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-400"
              >
                Clear Offline
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
