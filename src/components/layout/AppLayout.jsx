import { AlertCircle, RefreshCw, WifiOff, X } from 'lucide-react'
import { Outlet } from 'react-router-dom'
import { usePlayerStore } from '../../store/usePlayerStore'
import { usePwaStore } from '../../store/usePwaStore'
import { MobileBottomNav, MobileHeader } from './MobileNav'
import Sidebar from './Sidebar'
import DesktopPlayerBar from '../player/DesktopPlayerBar'
import MobileMiniPlayer from '../player/MobileMiniPlayer'
import QueueDrawer from '../player/QueueDrawer'

export default function AppLayout() {
  const playbackError = usePlayerStore((s) => s.playbackError)
  const setPlaybackError = usePlayerStore((s) => s.setPlaybackError)
  const isOnline = usePwaStore((s) => s.isOnline)
  const needRefresh = usePwaStore((s) => s.needRefresh)
  const applyUpdate = usePwaStore((s) => s.applyUpdate)

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-zinc-950 text-zinc-100">
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <Sidebar />

        <div className="flex min-w-0 flex-1 flex-col overflow-hidden bg-gradient-to-b from-zinc-900/50 via-zinc-950 to-black">
          <MobileHeader />

          <main className="flex-1 overflow-y-auto px-4 pt-4 pb-38 sm:px-6 md:px-8 md:py-6">
            <div className="mx-auto max-w-6xl space-y-4">
              {!isOnline && (
                <div
                  role="status"
                  className="flex items-center gap-2.5 rounded-2xl border border-zinc-700/80 bg-zinc-900/90 px-4 py-2.5 text-xs text-zinc-300"
                >
                  <WifiOff className="h-4 w-4 shrink-0 text-amber-400" />
                  <span>
                    Offline mode — tracks saved in Offline Music remain playable.
                  </span>
                </div>
              )}

              {needRefresh && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200">
                  <span>A new update of VijjuMusic is ready.</span>
                  <button
                    type="button"
                    onClick={applyUpdate}
                    className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400 px-3 py-1 text-[11px] font-semibold text-zinc-950 hover:bg-emerald-300"
                  >
                    <RefreshCw className="h-3 w-3" />
                    Update Now
                  </button>
                </div>
              )}

              {playbackError && (
                <div
                  role="alert"
                  className="flex items-center justify-between gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200"
                >
                  <div className="flex items-center gap-2.5">
                    <AlertCircle className="h-4 w-4 shrink-0 text-amber-400" />
                    <span>{playbackError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPlaybackError(null)}
                    aria-label="Dismiss playback notice"
                    className="rounded-lg p-1 text-amber-300 hover:bg-amber-500/20"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              <Outlet />
            </div>
          </main>
        </div>

        <QueueDrawer />
      </div>

      <DesktopPlayerBar />
      <MobileMiniPlayer />
      <MobileBottomNav />
    </div>
  )
}
