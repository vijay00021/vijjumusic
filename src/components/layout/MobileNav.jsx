import { Link, NavLink, useLocation } from 'react-router-dom'
import {
  DownloadCloud,
  History,
  Home,
  Library,
  ListMusic,
  Search,
  Settings,
  Upload,
} from 'lucide-react'
import BrandLogo from '../common/BrandLogo'

const MOBILE_TABS = [
  { to: '/', label: 'Home', icon: Home },
  { to: '/search', label: 'Search', icon: Search },
  { to: '/library', label: 'Library', icon: Library },
  { to: '/playlists', label: 'Playlists', icon: ListMusic },
  { to: '/upload', label: 'Upload', icon: Upload },
]

const PAGE_TITLES = {
  '/': 'Home',
  '/search': 'Search',
  '/library': 'Music Library',
  '/liked': 'Liked Songs',
  '/albums': 'Albums',
  '/artists': 'Artists',
  '/playlists': 'Playlists',
  '/history': 'History & Stats',
  '/offline': 'Offline Music',
  '/upload': 'Upload Music',
  '/settings': 'Settings',
}

export function MobileHeader() {
  const location = useLocation()
  const title =
    PAGE_TITLES[location.pathname] ||
    (location.pathname.startsWith('/playlists/') ? 'Playlist' : 'VijjuMusic')

  return (
    <header className="sticky top-0 z-30 flex items-center justify-between border-b border-zinc-800/70 bg-zinc-950/80 px-4 py-3 pt-safe backdrop-blur-xl md:hidden">
      <div className="flex items-center gap-2.5">
        <BrandLogo className="h-8 w-8 rounded-lg" />
        <h1 className="text-base font-semibold tracking-tight text-white">
          {title}
        </h1>
      </div>

      <div className="flex items-center gap-2">
        <Link
          to="/offline"
          aria-label="Offline Music"
          className="rounded-full border border-zinc-800 bg-zinc-900/90 p-2 text-zinc-300 transition hover:text-white"
        >
          <DownloadCloud className="h-4 w-4" />
        </Link>
        <Link
          to="/history"
          aria-label="Listening History and Stats"
          className="rounded-full border border-zinc-800 bg-zinc-900/90 p-2 text-zinc-300 transition hover:text-white"
        >
          <History className="h-4 w-4" />
        </Link>
        <Link
          to="/settings"
          aria-label="Settings"
          className="rounded-full border border-zinc-800 bg-zinc-900/90 p-2 text-zinc-300 transition hover:text-white"
        >
          <Settings className="h-4 w-4" />
        </Link>
      </div>
    </header>
  )
}

export function MobileBottomNav() {
  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed right-0 bottom-0 left-0 z-40 border-t border-zinc-800/80 bg-zinc-950/90 pb-safe backdrop-blur-xl md:hidden"
    >
      <div className="grid grid-cols-5">
        {MOBILE_TABS.map((tab) => {
          const Icon = tab.icon
          return (
            <NavLink
              key={tab.to}
              to={tab.to}
              end={tab.to === '/'}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-medium transition ${
                  isActive ? 'text-emerald-400' : 'text-zinc-400 hover:text-zinc-200'
                }`
              }
            >
              <Icon className="h-5 w-5" />
              <span>{tab.label}</span>
            </NavLink>
          )
        })}
      </div>
    </nav>
  )
}
