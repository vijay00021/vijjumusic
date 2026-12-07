import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Download,
  DownloadCloud,
  Eye,
  EyeOff,
  HardDrive,
  KeyRound,
  Keyboard,
  Loader2,
  LogIn,
  LogOut,
  Palette,
  RefreshCw,
  Share,
  ShieldCheck,
  Smartphone,
} from 'lucide-react'
import BrandLogo from '../components/common/BrandLogo'
import SleepTimerMenu from '../components/player/SleepTimerMenu'
import { isIOSDevice } from '../lib/audioElement'
import { isSupabaseConfigured } from '../lib/supabase'
import { useAuthStore } from '../store/useAuthStore'
import { useLibraryStore } from '../store/useLibraryStore'
import { useOfflineStore } from '../store/useOfflineStore'
import { usePwaStore } from '../store/usePwaStore'
import { ACCENT_THEMES, useUiStore } from '../store/useUiStore'
import { formatBytes } from '../utils/formatters'

const SHORTCUTS = [
  ['Space / K', 'Play or Pause'],
  ['Left / Right (or J / L)', 'Seek -5s / +5s'],
  ['Shift + Left / Right', 'Previous / Next track'],
  ['Shift + Up / Down', 'Volume +5% / -5%'],
  ['M', 'Mute / Unmute'],
  ['S', 'Toggle Shuffle'],
  ['R', 'Cycle Repeat (Off / All / One)'],
  ['Q', 'Toggle Playback Queue'],
]

const MIN_PASSWORD_LENGTH = 8

function isIOSChrome() {
  if (typeof navigator === 'undefined') return false
  return isIOSDevice() && /CriOS/i.test(navigator.userAgent)
}

export default function SettingsPage() {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const profile = useAuthStore((s) => s.profile)
  const signOut = useAuthStore((s) => s.signOut)
  const updateProfile = useAuthStore((s) => s.updateProfile)
  const changePassword = useAuthStore((s) => s.changePassword)

  const songs = useLibraryStore((s) => s.songs)
  const offlineSongIds = useOfflineStore((s) => s.offlineSongIds)
  const totalOfflineBytes = useOfflineStore((s) => s.totalOfflineBytes)

  const isStandalone = usePwaStore((s) => s.isStandalone)
  const deferredPrompt = usePwaStore((s) => s.deferredPrompt)
  const needRefresh = usePwaStore((s) => s.needRefresh)
  const triggerInstallPrompt = usePwaStore((s) => s.triggerInstallPrompt)
  const applyUpdate = usePwaStore((s) => s.applyUpdate)

  const accentKey = useUiStore((s) => s.accentKey)
  const setAccentKey = useUiStore((s) => s.setAccentKey)

  const [displayName, setDisplayName] = useState(
    profile?.display_name || user?.email?.split('@')[0] || 'Owner',
  )
  const [savedNotice, setSavedNotice] = useState('')

  // Change password state
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showCurrentPw, setShowCurrentPw] = useState(false)
  const [showNewPw, setShowNewPw] = useState(false)
  const [showConfirmPw, setShowConfirmPw] = useState(false)
  const [pwLoading, setPwLoading] = useState(false)
  const [pwError, setPwError] = useState('')
  const [pwSuccess, setPwSuccess] = useState('')

  const totalBytes = songs.reduce((sum, s) => sum + (s.fileSize || 0), 0)
  const freeTierLimit = 1024 ** 3 // 1 GB
  const pct = Math.min(100, (totalBytes / freeTierLimit) * 100)
  const ios = isIOSDevice()
  const iosChrome = isIOSChrome()

  const handleAccentSelect = async (key) => {
    setAccentKey(key)
    if (user) {
      await updateProfile({ accent_color: key })
    }
  }

  const handleSaveName = async (e) => {
    e.preventDefault()
    if (!user) return
    const res = await updateProfile({
      display_name: displayName.trim() || 'Owner',
    })
    if (!res.error) {
      setSavedNotice('Profile updated')
      window.setTimeout(() => setSavedNotice(''), 2500)
    }
  }

  const handleChangePassword = async (e) => {
    e.preventDefault()
    setPwError('')
    setPwSuccess('')

    if (!currentPassword) {
      setPwError('Please enter your current password.')
      return
    }
    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      setPwError(
        `New password must be at least ${MIN_PASSWORD_LENGTH} characters long.`,
      )
      return
    }
    if (newPassword !== confirmPassword) {
      setPwError('New password and confirmation do not match.')
      return
    }
    if (newPassword === currentPassword) {
      setPwError('New password must be different from your current password.')
      return
    }

    setPwLoading(true)
    const res = await changePassword({ currentPassword, newPassword })
    setPwLoading(false)

    if (res.error) {
      setPwError(res.error)
      return
    }

    setCurrentPassword('')
    setNewPassword('')
    setConfirmPassword('')
    setPwSuccess(
      res.revokedOthers
        ? 'Password updated. Other devices’ refresh-token sessions were revoked (any existing short-lived access tokens remain valid until expiry).'
        : 'Password updated successfully.',
    )
  }

  const handleSignOut = async () => {
    await signOut()
    navigate('/login', { replace: true })
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="hidden text-2xl font-bold tracking-tight text-white md:block">
          Settings
        </h2>
        <p className="text-sm text-zinc-400">
          Account security, VijjuMusic installation, offline storage, and player
          preferences
        </p>
      </div>

      {/* Account & Security Card */}
      <section className="space-y-5 rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-white">
                Account &amp; Security
              </h3>
              <p className="text-xs text-zinc-400">
                {user
                  ? user.email
                  : isSupabaseConfigured
                    ? 'Not signed in'
                    : 'Sample UI Preview Mode'}
              </p>
            </div>
          </div>

          {user ? (
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs font-medium text-rose-200 transition hover:bg-rose-500/20"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          ) : (
            <Link
              to="/login"
              className="inline-flex items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
            >
              <LogIn className="h-3.5 w-3.5" />
              Open Login Page
            </Link>
          )}
        </div>

        {user && (
          <>
            <form
              onSubmit={handleSaveName}
              className="flex flex-wrap items-center gap-2.5 border-t border-zinc-800/80 pt-4"
            >
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Display name"
                className="w-56 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs text-white outline-none focus:border-emerald-500/60"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-400 px-3.5 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-300"
              >
                <Check className="h-3.5 w-3.5" />
                Save Name
              </button>
              {savedNotice && (
                <span className="text-xs text-emerald-400">{savedNotice}</span>
              )}
            </form>

            {/* Change Password Sub-Section */}
            <form
              onSubmit={handleChangePassword}
              className="space-y-3 border-t border-zinc-800/80 pt-4"
            >
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-emerald-400" />
                <h4 className="text-xs font-semibold tracking-wider text-zinc-300 uppercase">
                  Change Password
                </h4>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="current-password"
                    className="mb-1 block text-[11px] text-zinc-400"
                  >
                    Current Password
                  </label>
                  <div className="relative">
                    <input
                      id="current-password"
                      type={showCurrentPw ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="Current password"
                      className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 pr-9 text-xs text-white outline-none focus:border-emerald-500/60"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCurrentPw((v) => !v)}
                      aria-label={
                        showCurrentPw
                          ? 'Hide current password'
                          : 'Show current password'
                      }
                      className="absolute inset-y-0 right-0 flex items-center px-2.5 text-zinc-400 hover:text-zinc-200"
                    >
                      {showCurrentPw ? (
                        <EyeOff className="h-3.5 w-3.5" />
                      ) : (
                        <Eye className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="new-password"
                    className="mb-1 block text-[11px] text-zinc-400"
                  >
                    New Password (min 8 chars)
                  </label>
                  <div className="relative">
                    <input
                      id="new-password"
                      type={showNewPw ? 'text' : 'password'}
                      required
                      minLength={MIN_PASSWORD_LENGTH}
                      autoComplete="new-password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Min 8 characters"
                      className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 pr-9 text-xs text-white outline-none focus:border-emerald-500/60"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPw((v) => !v)}
                      aria-label={
                        showNewPw ? 'Hide new password' : 'Show new password'
                      }
                      className="absolute inset-y-0 right-0 flex items-center px-2.5 text-zinc-400 hover:text-zinc-200"
                    >
                      {showNewPw ? (
                        <EyeOff className="h-3.5 w-3.5" />
                      ) : (
                        <Eye className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="confirm-password"
                    className="mb-1 block text-[11px] text-zinc-400"
                  >
                    Confirm New Password
                  </label>
                  <div className="relative">
                    <input
                      id="confirm-password"
                      type={showConfirmPw ? 'text' : 'password'}
                      required
                      minLength={MIN_PASSWORD_LENGTH}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Confirm password"
                      className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 pr-9 text-xs text-white outline-none focus:border-emerald-500/60"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPw((v) => !v)}
                      aria-label={
                        showConfirmPw
                          ? 'Hide confirm password'
                          : 'Show confirm password'
                      }
                      className="absolute inset-y-0 right-0 flex items-center px-2.5 text-zinc-400 hover:text-zinc-200"
                    >
                      {showConfirmPw ? (
                        <EyeOff className="h-3.5 w-3.5" />
                      ) : (
                        <Eye className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              {pwError && (
                <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
                  <span>{pwError}</span>
                </div>
              )}

              {pwSuccess && (
                <div className="flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  <span>{pwSuccess}</span>
                </div>
              )}

              <div className="flex items-center justify-between gap-3">
                <span className="text-[11px] text-zinc-500">
                  Verifies current password before updating and revokes other
                  sessions&apos; refresh tokens.
                </span>
                <button
                  type="submit"
                  disabled={pwLoading}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-emerald-400 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-300 disabled:opacity-50"
                >
                  {pwLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Update Password
                </button>
              </div>
            </form>
          </>
        )}
      </section>

      {/* Install VijjuMusic PWA */}
      <section className="space-y-3 rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Smartphone className="h-4 w-4 text-emerald-400" />
            <h3 className="text-sm font-semibold text-white">
              Install VijjuMusic App
            </h3>
          </div>

          {isStandalone && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-medium text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Installed (Standalone Mode)
            </span>
          )}
        </div>

        {isStandalone ? (
          <p className="text-xs text-zinc-400">
            VijjuMusic is running as an installed Home Screen / standalone app.
          </p>
        ) : deferredPrompt ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-zinc-400">
              Install VijjuMusic on this device for an instant app-like window
              and media experience.
            </p>
            <button
              type="button"
              onClick={triggerInstallPrompt}
              className="inline-flex items-center gap-2 rounded-full bg-emerald-400 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-300"
            >
              <Download className="h-3.5 w-3.5" />
              Install VijjuMusic
            </button>
          </div>
        ) : ios ? (
          <div className="space-y-2 rounded-xl border border-zinc-800 bg-zinc-950/60 p-4 text-xs text-zinc-300">
            {iosChrome ? (
              <p className="text-amber-200">
                iPhone Chrome does not support Home Screen PWA installation
                directly. Open this website in <strong>Safari</strong> to
                install VijjuMusic to your Home Screen.
              </p>
            ) : (
              <>
                <p className="font-medium text-white">
                  Install on iPhone (Safari):
                </p>
                <ol className="list-inside list-decimal space-y-1 text-zinc-400">
                  <li>
                    Tap the{' '}
                    <span className="inline-flex items-center gap-1 text-zinc-200">
                      <Share className="inline h-3.5 w-3.5" /> Share
                    </span>{' '}
                    button in Safari&apos;s toolbar.
                  </li>
                  <li>
                    Scroll down and tap{' '}
                    <strong className="text-zinc-200">
                      Add to Home Screen
                    </strong>
                    .
                  </li>
                  <li>
                    Confirm the name <strong className="text-white">VijjuMusic</strong>{' '}
                    and tap <strong className="text-zinc-200">Add</strong>.
                  </li>
                </ol>
              </>
            )}
          </div>
        ) : (
          <p className="text-xs text-zinc-400">
            On desktop Chrome or Edge (over HTTPS), use the install icon in the
            address bar to install VijjuMusic as a standalone app.
          </p>
        )}

        {needRefresh && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200">
            <span>An updated build of VijjuMusic is available.</span>
            <button
              type="button"
              onClick={applyUpdate}
              className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400 px-3 py-1 text-[11px] font-semibold text-zinc-950"
            >
              <RefreshCw className="h-3 w-3" />
              Apply Update
            </button>
          </div>
        )}
      </section>

      {/* Offline Music Summary */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
            <DownloadCloud className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white">Offline Music</h3>
            <p className="text-xs text-zinc-400">
              {offlineSongIds.length} saved tracks •{' '}
              {formatBytes(totalOfflineBytes)} used on this device
            </p>
          </div>
        </div>
        <Link
          to="/offline"
          className="rounded-full border border-zinc-700 bg-zinc-950 px-4 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
        >
          Manage Offline
        </Link>
      </section>

      {/* Cloud Storage Usage */}
      <section className="space-y-3 rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <HardDrive className="h-4 w-4 text-emerald-400" />
            <h3 className="text-sm font-semibold text-white">
              Cloud Storage Usage
            </h3>
          </div>
          <span className="font-mono text-xs text-zinc-300">
            {formatBytes(totalBytes)} / 1.0 GB
          </span>
        </div>

        <div className="h-2 overflow-hidden rounded-full bg-zinc-800">
          <div
            className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400"
            style={{ width: `${totalBytes > 0 ? Math.max(3, pct) : 0}%` }}
          />
        </div>

        <p className="text-xs text-zinc-400">
          Supabase Free Tier includes 1 GB total storage, 50 MB max single file
          size, and 10 GB monthly egress (5 GB uncached + 5 GB cached).
        </p>
      </section>

      {/* Sleep Timer */}
      <section className="rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-5">
        <SleepTimerMenu />
      </section>

      {/* Accent Color Picker */}
      <section className="space-y-3 rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-5">
        <div className="flex items-center gap-2.5">
          <Palette className="h-4 w-4 text-emerald-400" />
          <h3 className="text-sm font-semibold text-white">Accent Color</h3>
        </div>
        <div className="flex flex-wrap gap-2.5">
          {Object.entries(ACCENT_THEMES).map(([key, theme]) => (
            <button
              key={key}
              type="button"
              onClick={() => handleAccentSelect(key)}
              className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium transition ${
                accentKey === key
                  ? 'border-white/40 bg-zinc-800 text-white'
                  : 'border-zinc-800 bg-zinc-950/70 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <span
                className="h-3 w-3 rounded-full"
                style={{ backgroundColor: theme.hex }}
              />
              {theme.label}
            </button>
          ))}
        </div>
      </section>

      {/* Desktop Keyboard Shortcuts */}
      <section className="hidden space-y-3 rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-5 md:block">
        <div className="flex items-center gap-2.5">
          <Keyboard className="h-4 w-4 text-emerald-400" />
          <h3 className="text-sm font-semibold text-white">
            Desktop Keyboard Shortcuts
          </h3>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {SHORTCUTS.map(([keys, desc]) => (
            <div
              key={keys}
              className="flex items-center justify-between rounded-xl border border-zinc-800/80 bg-zinc-950/60 px-3 py-2 text-xs"
            >
              <span className="text-zinc-400">{desc}</span>
              <kbd className="rounded-md border border-zinc-700 bg-zinc-900 px-2 py-0.5 font-mono text-[11px] text-zinc-200">
                {keys}
              </kbd>
            </div>
          ))}
        </div>
      </section>

      {/* About VijjuMusic */}
      <section className="flex items-center gap-3.5 rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-5">
        <BrandLogo className="h-11 w-11" />
        <div>
          <h3 className="text-sm font-semibold text-white">VijjuMusic</h3>
          <p className="text-xs text-zinc-400">
            Private, ad-free personal cloud music streaming PWA built with React,
            Supabase, and Netlify.
          </p>
        </div>
      </section>
    </div>
  )
}
