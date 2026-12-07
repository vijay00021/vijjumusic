import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
} from 'lucide-react'
import BrandLogo from '../components/common/BrandLogo'
import { isSupabaseConfigured } from '../lib/supabase'
import { useAuthStore } from '../store/useAuthStore'

const MIN_PASSWORD_LENGTH = 8

export default function ResetPasswordPage() {
  const navigate = useNavigate()

  const isInitialized = useAuthStore((s) => s.isInitialized)
  const session = useAuthStore((s) => s.session)
  const isRecoveryFlow = useAuthStore((s) => s.isRecoveryFlow)
  const recoveryUrlError = useAuthStore((s) => s.recoveryUrlError)
  const completePasswordReset = useAuthStore((s) => s.completePasswordReset)
  const clearRecoveryState = useAuthStore((s) => s.clearRecoveryState)

  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showNew, setShowNew] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [formError, setFormError] = useState('')
  const [isSuccess, setIsSuccess] = useState(false)

  const hasValidRecoverySession =
    isSupabaseConfigured && Boolean(session) && isRecoveryFlow && !recoveryUrlError

  const handleSubmit = async (e) => {
    e.preventDefault()
    setFormError('')

    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      setFormError(
        `Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`,
      )
      return
    }

    if (newPassword !== confirmPassword) {
      setFormError('New password and confirmation do not match.')
      return
    }

    setIsSubmitting(true)
    const res = await completePasswordReset(newPassword)
    setIsSubmitting(false)

    if (res.error) {
      setFormError(res.error)
      return
    }

    setNewPassword('')
    setConfirmPassword('')
    setIsSuccess(true)
    window.setTimeout(() => {
      navigate('/login?reset=success', { replace: true })
    }, 1200)
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-gradient-to-br from-zinc-900 via-zinc-950 to-black px-4 py-10 pt-safe pb-safe">
      <div className="w-full max-w-md rounded-3xl border border-zinc-800/80 bg-zinc-900/70 p-7 shadow-2xl shadow-black/60 backdrop-blur-2xl sm:p-8">
        <div className="flex flex-col items-center text-center">
          <BrandLogo className="h-14 w-14 rounded-2xl" />
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-white">
            Reset Password
          </h1>
          <p className="mt-1.5 text-sm text-zinc-400">
            Choose a new password for your VijjuMusic account
          </p>
        </div>

        {!isInitialized ? (
          <div className="mt-8 flex items-center justify-center gap-2.5 py-6 text-sm text-zinc-300">
            <Loader2 className="h-5 w-5 animate-spin text-emerald-400" />
            <span>Validating recovery link...</span>
          </div>
        ) : isSuccess ? (
          <div className="mt-6 space-y-4">
            <div className="flex items-start gap-2.5 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3.5 text-xs text-emerald-200">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <div className="space-y-1">
                <p className="font-semibold text-emerald-100">
                  Password updated successfully
                </p>
                <p>
                  Other sessions&apos; refresh tokens have been revoked.
                  Redirecting you to Sign In...
                </p>
              </div>
            </div>
          </div>
        ) : !hasValidRecoverySession ? (
          <div className="mt-6 space-y-4">
            <div className="flex items-start gap-2.5 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3.5 text-xs text-rose-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>
                {recoveryUrlError ||
                  'This password recovery session is invalid or has expired. Please request a new reset email from the Login page.'}
              </span>
            </div>

            <Link
              to="/login"
              onClick={() => clearRecoveryState()}
              className="inline-flex w-full items-center justify-center rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 px-4 py-2.5 text-sm font-semibold text-zinc-950 transition hover:brightness-105"
            >
              Back to Login
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="reset-new-password"
                className="mb-1.5 block text-xs font-medium text-zinc-300"
              >
                New Password
              </label>
              <div className="relative">
                <input
                  id="reset-new-password"
                  type={showNew ? 'text' : 'password'}
                  required
                  minLength={MIN_PASSWORD_LENGTH}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="At least 8 characters"
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-950/80 px-3.5 py-2.5 pr-10 text-sm text-white placeholder-zinc-500 outline-none transition focus:border-emerald-500/60 focus:ring-2 focus:ring-emerald-500/20"
                />
                <button
                  type="button"
                  onClick={() => setShowNew((v) => !v)}
                  aria-label={showNew ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-zinc-400 hover:text-zinc-200"
                >
                  {showNew ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="reset-confirm-password"
                className="mb-1.5 block text-xs font-medium text-zinc-300"
              >
                Confirm New Password
              </label>
              <div className="relative">
                <input
                  id="reset-confirm-password"
                  type={showConfirm ? 'text' : 'password'}
                  required
                  minLength={MIN_PASSWORD_LENGTH}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-950/80 px-3.5 py-2.5 pr-10 text-sm text-white placeholder-zinc-500 outline-none transition focus:border-emerald-500/60 focus:ring-2 focus:ring-emerald-500/20"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((v) => !v)}
                  aria-label={
                    showConfirm
                      ? 'Hide confirm password'
                      : 'Show confirm password'
                  }
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-zinc-400 hover:text-zinc-200"
                >
                  {showConfirm ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {formError && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                <span>{formError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 px-4 py-2.5 text-sm font-semibold text-zinc-950 shadow-lg shadow-emerald-500/20 transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <KeyRound className="h-4 w-4" />
              )}
              Update Password
            </button>

            <p className="text-center text-[11px] text-zinc-500">
              Other sessions&apos; refresh tokens will be revoked. Short-lived
              access tokens already issued on other devices remain valid until
              they expire.
            </p>
          </form>
        )}

        <div className="mt-6 flex items-center justify-center gap-2 text-xs text-zinc-500">
          <Lock className="h-3.5 w-3.5" />
          <span>Protected by Supabase Auth</span>
        </div>
      </div>
    </div>
  )
}
