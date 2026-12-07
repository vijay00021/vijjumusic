import { NavLink } from 'react-router-dom'
import {
  Disc3,
  DownloadCloud,
  Heart,
  History,
  Home,
  Library,
  ListMusic,
  Mic2,
  Search,
  Settings,
  Upload,
} from 'lucide-react'
import { isSupabaseConfigured } from '../../lib/supabase'
import { useLibraryStore } from '../../store/useLibraryStore'
import { formatBytes } from '../../utils/formatters'
import BrandLogo from '../common/BrandLogo'

const PRIMARY_NAV = [
  { to: '/', label: 'Home', icon: Home },
  { to: '/search', label: 'Search', icon: Search },
  { to: '/library', label: 'Music Library', icon: Library },
]

const COLLECTION_NAV = [
  { to: '/liked', label: 'Liked Songs', icon: Heart },
  { to: '/albums', label: 'Albums', icon: Disc3 },
  { to: '/artists', label: 'Artists', icon: Mic2 },
  { to: '/playlists', label: 'Playlists', icon: ListMusic },
  { to: '/history', label: 'History & Stats', icon: History },
  { to: '/offline', label: 'Offline Music', icon: DownloadCloud },
]

const MANAGE_NAV = [
  { to: '/upload', label: 'Upload Music', icon: Upload },
  { to: '/settings', label: 'Settings', icon: Settings },
]

function NavItem({ to, label, icon }) {
  const Icon = icon
  return (
    <NavLink
      to={to}
      end={to === '/'}
      className={({ isActive }) =>
        `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
          isActive
            ? 'bg-zinc-800/90 text-white shadow-sm ring-1 ring-white/10'
            : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100'
        }`
      }
    >
      <Icon className="h-4 w-4 shrink-0" />
      <span className="truncate">{label}</span>
    </NavLink>
  )
}

export default function Sidebar() {
  const songs = useLibraryStore((s) => s.songs)
  const playlists = useLibraryStore((s) => s.playlists)
  const totalBytes = songs.reduce((sum, s) => sum + (s.fileSize || 0), 0)
  const appName = import.meta.env.VITE_APP_NAME || 'VijjuMusic'

  return (
    <aside className="hidden w-64 shrink-0 flex-col border-r border-zinc-800/80 bg-black/70 px-3 py-5 md:flex">
      <div className="mb-6 flex items-center gap-3 px-2.5">
        <BrandLogo className="h-9 w-9" />
        <div className="min-w-0">
          <p className="truncate text-base font-semibold tracking-tight text-white">
            {appName}
          </p>
          <p className="text-[11px] text-zinc-500">Private Cloud Audio</p>
        </div>
      </div>

      <div className="flex-1 space-y-6 overflow-y-auto pr-1">
        <nav className="space-y-1">
          {PRIMARY_NAV.map((item) => (
            <NavItem key={item.to} {...item} />
          ))}
        </nav>

        <div>
          <p className="mb-2 px-3 text-[11px] font-semibold tracking-wider text-zinc-500 uppercase">
            Your Collection
          </p>
          <nav className="space-y-1">
            {COLLECTION_NAV.map((item) => (
              <NavItem key={item.to} {...item} />
            ))}
          </nav>
        </div>

        <div>
          <p className="mb-2 px-3 text-[11px] font-semibold tracking-wider text-zinc-500 uppercase">
            Playlists
          </p>
          <nav className="space-y-1">
            {playlists.map((pl) => (
              <NavLink
                key={pl.id}
                to={`/playlists/${pl.id}`}
                className={({ isActive }) =>
                  `flex items-center justify-between rounded-xl px-3 py-2 text-sm transition ${
                    isActive
                      ? 'bg-zinc-800/80 text-white'
                      : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'
                  }`
                }
              >
                <span className="truncate">{pl.name}</span>
                <span className="ml-2 text-xs text-zinc-500">
                  {pl.songIds.length}
                </span>
              </NavLink>
            ))}
          </nav>
        </div>

        <div>
          <p className="mb-2 px-3 text-[11px] font-semibold tracking-wider text-zinc-500 uppercase">
            Workspace
          </p>
          <nav className="space-y-1">
            {MANAGE_NAV.map((item) => (
              <NavItem key={item.to} {...item} />
            ))}
          </nav>
        </div>
      </div>

      <div className="mt-4 rounded-xl border border-zinc-800/80 bg-zinc-900/60 p-3">
        <div className="flex items-center justify-between text-xs">
          <span className="text-zinc-400">
            {isSupabaseConfigured ? 'Cloud Storage' : 'Sample Library'}
          </span>
          <span className="font-mono text-zinc-200">
            {formatBytes(totalBytes)}
          </span>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-zinc-800">
          <div
            className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400"
            style={{
              width: `${
                totalBytes > 0
                  ? Math.min(100, Math.max(3, (totalBytes / 1024 ** 3) * 100))
                  : 0
              }%`,
            }}
          />
        </div>
        <p className="mt-1.5 text-[11px] text-zinc-500">
          {songs.length} tracks • 1 GB free tier cap
        </p>
      </div>
    </aside>
  )
}
