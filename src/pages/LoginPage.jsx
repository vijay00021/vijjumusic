import { useEffect, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
} from 'lucide-react'
import BrandLogo from '../components/common/BrandLogo'
import { isSupabaseConfigured } from '../lib/supabase'
import { useAuthStore } from '../store/useAuthStore'

export default function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const redirectTo = location.state?.from || '/'
  const wasReset = searchParams.get('reset') === 'success'

  const user = useAuthStore((s) => s.user)
  const isRecoveryFlow = useAuthStore((s) => s.isRecoveryFlow)
  const isLoading = useAuthStore((s) => s.isLoading)
  const error = useAuthStore((s) => s.error)
  const signIn = useAuthStore((s) => s.signIn)
  const requestPasswordReset = useAuthStore((s) => s.requestPasswordReset)
  const clearError = useAuthStore((s) => s.clearError)

  const [mode, setMode] = useState('login') // 'login' | 'forgot'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  const [resetEmail, setResetEmail] = useState('')
  const [resetSending, setResetSending] = useState(false)
  const [resetError, setResetError] = useState('')
  const [resetSentNotice, setResetSentNotice] = useState('')

  useEffect(() => {
    if (isRecoveryFlow) {
      navigate('/reset-password', { replace: true })
      return
    }
    if (isSupabaseConfigured && user) {
      navigate(redirectTo, { replace: true })
    }
  }, [user, isRecoveryFlow, navigate, redirectTo])

  const handleSubmit = async (e) => {
    e.preventDefault()
    clearError()
    const res = await signIn(email, password)
    if (!res.error) {
      setPassword('')
      navigate(redirectTo, { replace: true })
    }
  }

  const handleForgotSubmit = async (e) => {
    e.preventDefault()
    setResetError('')
    setResetSentNotice('')
    setResetSending(true)

    const res = await requestPasswordReset(resetEmail)
    setResetSending(false)

    if (res.error) {
      setResetError(res.error)
      return
    }

    setResetSentNotice(
      'If an account is registered with this email address, a password recovery link has been sent. Please check your inbox and spam folder.',
    )
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-gradient-to-br from-zinc-900 via-zinc-950 to-black px-4 py-10 pt-safe pb-safe">
      <div className="w-full max-w-md rounded-3xl border border-zinc-800/80 bg-zinc-900/70 p-7 shadow-2xl shadow-black/60 backdrop-blur-2xl sm:p-8">
        <div className="flex flex-col items-center text-center">
          <BrandLogo className="h-14 w-14 rounded-2xl" />
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-white">
            {mode === 'forgot'
              ? 'Recover Your Password'
              : 'Sign in to VijjuMusic'}
          </h1>
          <p className="mt-1.5 text-sm text-zinc-400">
            {mode === 'forgot'
              ? 'We will email you a secure password recovery link'
              : 'Private, ad-free personal cloud music library'}
          </p>
        </div>

        {wasReset && mode === 'login' && (
          <div className="mt-5 flex items-start gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            <span>
              Password reset complete. Sign in with your new password.
            </span>
          </div>
        )}

        {!isSupabaseConfigured && (
          <div className="mt-5 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
            Supabase environment variables are not set in <code>.env</code> yet.
            Add <code>VITE_SUPABASE_URL</code> and{' '}
            <code>VITE_SUPABASE_ANON_KEY</code> to enable real login.
          </div>
        )}

        {mode === 'forgot' ? (
          <form onSubmit={handleForgotSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="reset-email"
                className="mb-1.5 block text-xs font-medium text-zinc-300"
              >
                Registered Email Address
              </label>
              <input
                id="reset-email"
                type="email"
                required
                autoComplete="email"
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                placeholder="owner@example.com"
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950/80 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 outline-none transition focus:border-emerald-500/60 focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>

            {resetError && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                <span>{resetError}</span>
              </div>
            )}

            {resetSentNotice && (
              <div className="flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-200">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                <span>{resetSentNotice}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={resetSending || !isSupabaseConfigured}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 px-4 py-2.5 text-sm font-semibold text-zinc-950 shadow-lg shadow-emerald-500/20 transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {resetSending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Mail className="h-4 w-4" />
              )}
              Send Recovery Email
            </button>

            <button
              type="button"
              onClick={() => {
                setMode('login')
                setResetError('')
                setResetSentNotice('')
              }}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-950/60 px-4 py-2.5 text-sm font-medium text-zinc-300 transition hover:bg-zinc-800 hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Sign In
            </button>
          </form>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="email"
                className="mb-1.5 block text-xs font-medium text-zinc-300"
              >
                Email Address
              </label>
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="owner@example.com"
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950/80 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 outline-none transition focus:border-emerald-500/60 focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="mb-1.5 block text-xs font-medium text-zinc-300"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-950/80 px-3.5 py-2.5 pr-10 text-sm text-white placeholder-zinc-500 outline-none transition focus:border-emerald-500/60 focus:ring-2 focus:ring-emerald-500/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-zinc-400 hover:text-zinc-200"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>

              <div className="mt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    clearError()
                    setResetEmail(email)
                    setResetError('')
                    setResetSentNotice('')
                    setMode('forgot')
                  }}
                  className="text-xs font-medium text-emerald-400 transition hover:text-emerald-300"
                >
                  Forgot password?
                </button>
              </div>
            </div>

            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading || !isSupabaseConfigured}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 px-4 py-2.5 text-sm font-semibold text-zinc-950 shadow-lg shadow-emerald-500/20 transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
              Sign In
            </button>

            {!isSupabaseConfigured && import.meta.env.DEV && (
              <button
                type="button"
                onClick={() => navigate('/')}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950/60 px-4 py-2.5 text-sm font-medium text-zinc-300 transition hover:bg-zinc-800 hover:text-white"
              >
                Continue Sample UI Preview
              </button>
            )}
          </form>
        )}

        <div className="mt-6 flex items-center justify-center gap-2 text-xs text-zinc-500">
          <Lock className="h-3.5 w-3.5" />
          <span>Public sign-ups disabled for private owner access</span>
        </div>
      </div>
    </div>
  )
}
