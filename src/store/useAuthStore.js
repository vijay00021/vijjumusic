import { create } from 'zustand'
import { isSupabaseConfigured, supabase } from '../lib/supabase'
import { clearUserOfflineTracks } from '../services/offlineStorageService'
import { useOfflineStore } from './useOfflineStore'
import { useUiStore } from './useUiStore'

let authSubscription = null
const RECOVERY_FLAG_KEY = 'vijjumusic_recovery_flow'

function setRecoveryFlag(active) {
  if (typeof window === 'undefined') return
  try {
    if (active) {
      window.sessionStorage.setItem(RECOVERY_FLAG_KEY, '1')
    } else {
      window.sessionStorage.removeItem(RECOVERY_FLAG_KEY)
    }
  } catch {
    // Ignore sessionStorage restrictions
  }
}

function getRecoveryFlag() {
  if (typeof window === 'undefined') return false
  try {
    return window.sessionStorage.getItem(RECOVERY_FLAG_KEY) === '1'
  } catch {
    return false
  }
}

function inspectInitialAuthUrl() {
  if (typeof window === 'undefined') {
    return { hasRecoveryParams: false, urlError: null, tokenHash: null }
  }

  const hashRaw = window.location.hash.startsWith('#')
    ? window.location.hash.slice(1)
    : window.location.hash
  const hashParams = new URLSearchParams(hashRaw)
  const searchParams = new URLSearchParams(window.location.search)

  const type = hashParams.get('type') || searchParams.get('type')
  const tokenHash = searchParams.get('token_hash')
  const hasCode = Boolean(searchParams.get('code'))
  const hasRecoveryTokens =
    type === 'recovery' ||
    (hasCode && window.location.pathname === '/reset-password') ||
    (window.location.pathname === '/reset-password' && getRecoveryFlag())

  const errorCode =
    hashParams.get('error_code') || searchParams.get('error_code')
  const errorDesc =
    hashParams.get('error_description') ||
    searchParams.get('error_description') ||
    hashParams.get('error') ||
    searchParams.get('error')

  let urlError = null
  if (errorCode || errorDesc) {
    urlError =
      errorCode === 'otp_expired'
        ? 'This password reset link has expired or has already been used. Please request a new one.'
        : errorDesc || 'Invalid or expired password recovery link.'
  }

  return {
    hasRecoveryParams: hasRecoveryTokens,
    urlError,
    tokenHash: type === 'recovery' ? tokenHash : null,
  }
}

export const useAuthStore = create((set, get) => ({
  session: null,
  user: null,
  profile: null,
  isInitialized: false,
  isLoading: false,
  error: null,
  demoMode: !isSupabaseConfigured,
  isRecoveryFlow: false,
  recoveryUrlError: null,

  initialize: async () => {
    if (get().isInitialized) return

    if (!isSupabaseConfigured || !supabase) {
      set({
        isInitialized: true,
        demoMode: true,
      })
      return
    }

    const { hasRecoveryParams, urlError, tokenHash } = inspectInitialAuthUrl()
    if (hasRecoveryParams) setRecoveryFlag(true)
    if (urlError) setRecoveryFlag(false)

    set({
      isLoading: true,
      error: null,
      isRecoveryFlow: hasRecoveryParams,
      recoveryUrlError: urlError,
    })

    try {
      if (!authSubscription) {
        const { data: listener } = supabase.auth.onAuthStateChange(
          async (event, nextSession) => {
            if (event === 'PASSWORD_RECOVERY') {
              setRecoveryFlag(true)
            } else if (event === 'SIGNED_OUT') {
              setRecoveryFlag(false)
            }
            set((state) => ({
              session: nextSession,
              user: nextSession?.user || null,
              profile: nextSession?.user ? state.profile : null,
              isRecoveryFlow:
                event === 'PASSWORD_RECOVERY'
                  ? true
                  : event === 'SIGNED_OUT'
                    ? false
                    : state.isRecoveryFlow,
            }))
            if (nextSession?.user && event !== 'PASSWORD_RECOVERY') {
              await get().fetchProfile(nextSession.user.id)
            }
          },
        )
        authSubscription = listener?.subscription || null
      }

      if (tokenHash) {
        const { data: otpData, error: otpError } = await supabase.auth.verifyOtp({
          token_hash: tokenHash,
          type: 'recovery',
        })
        if (otpError) {
          set({
            recoveryUrlError:
              'This password reset link is invalid or has expired. Please request a new one.',
            isRecoveryFlow: false,
            isInitialized: true,
            isLoading: false,
          })
          return
        }
        set({
          session: otpData.session,
          user: otpData.user,
          isRecoveryFlow: true,
          isInitialized: true,
          isLoading: false,
        })
        return
      }

      const { data, error } = await supabase.auth.getSession()
      if (error) throw error

      const session = data?.session || null
      set({
        session,
        user: session?.user || null,
        demoMode: false,
        isInitialized: true,
        isLoading: false,
      })

      if (session?.user && !get().isRecoveryFlow) {
        await get().fetchProfile(session.user.id)
      }
    } catch (err) {
      set({
        error: err.message || 'Failed to restore session.',
        isInitialized: true,
        isLoading: false,
      })
    }
  },

  fetchProfile: async (userId) => {
    if (!supabase || !userId) return null
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle()

    if (!error && data) {
      set({ profile: data })
      if (data.accent_color) {
        useUiStore.getState().setAccentKey(data.accent_color)
      }
      return data
    }
    return null
  },

  updateProfile: async (updates) => {
    const user = get().user
    if (!supabase || !user) return { error: 'Not signed in.' }

    const { data, error } = await supabase
      .from('profiles')
      .update(updates)
      .eq('id', user.id)
      .select()
      .single()

    if (!error && data) {
      set({ profile: data })
    }
    return { data, error: error?.message || null }
  },

  signIn: async (email, password) => {
    if (!isSupabaseConfigured || !supabase) {
      return {
        error:
          'Supabase is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env.',
      }
    }

    set({ isLoading: true, error: null })
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    })

    if (error) {
      set({ isLoading: false, error: error.message })
      return { error: error.message }
    }

    setRecoveryFlag(false)
    set({
      session: data.session,
      user: data.user,
      demoMode: false,
      isRecoveryFlow: false,
      recoveryUrlError: null,
      isLoading: false,
      error: null,
    })

    if (data.user) {
      await get().fetchProfile(data.user.id)
    }

    return { error: null }
  },

  requestPasswordReset: async (email) => {
    if (!isSupabaseConfigured || !supabase) {
      return { error: 'Supabase authentication is not configured.' }
    }

    const trimmedEmail = email.trim()
    if (!trimmedEmail) {
      return { error: 'Please enter your email address.' }
    }

    const redirectTo = `${window.location.origin}/reset-password`
    const { error } = await supabase.auth.resetPasswordForEmail(trimmedEmail, {
      redirectTo,
    })

    if (error) {
      return { error: error.message || 'Unable to send recovery email.' }
    }

    return { error: null }
  },

  changePassword: async ({ currentPassword, newPassword }) => {
    const user = get().user
    if (!isSupabaseConfigured || !supabase || !user?.email) {
      return { error: 'You must be signed in to change your password.' }
    }

    const { error: verifyError } = await supabase.auth.signInWithPassword({
      email: user.email,
      password: currentPassword,
    })

    if (verifyError) {
      return { error: 'Current password is incorrect.' }
    }

    const { error: updateError } = await supabase.auth.updateUser({
      password: newPassword,
    })

    if (updateError) {
      return { error: updateError.message || 'Failed to update password.' }
    }

    // Revoke other devices' refresh-token sessions while keeping this session active
    const { error: revokeError } = await supabase.auth.signOut({
      scope: 'others',
    })

    return {
      error: null,
      revokedOthers: !revokeError,
    }
  },

  completePasswordReset: async (newPassword) => {
    if (!isSupabaseConfigured || !supabase) {
      return { error: 'Supabase authentication is not configured.' }
    }

    const { data: sessionData } = await supabase.auth.getSession()
    if (!sessionData?.session) {
      return {
        error:
          'Recovery session is missing or expired. Please request a new password reset link.',
      }
    }

    const { error: updateError } = await supabase.auth.updateUser({
      password: newPassword,
    })

    if (updateError) {
      return { error: updateError.message || 'Failed to reset password.' }
    }

    const currentUserId = get().user?.id || sessionData.session.user?.id
    if (currentUserId) {
      await clearUserOfflineTracks(currentUserId).catch(() => {})
    }
    useOfflineStore.getState().resetOfflineMemory()

    // Revoke refresh tokens across sessions and return to /login
    const { error: globalSignOutError } = await supabase.auth.signOut({
      scope: 'global',
    })
    if (globalSignOutError) {
      await supabase.auth.signOut({ scope: 'local' }).catch(() => {})
    }

    setRecoveryFlag(false)
    set({
      session: null,
      user: null,
      profile: null,
      isRecoveryFlow: false,
      recoveryUrlError: null,
      error: null,
    })

    return { error: null }
  },

  clearRecoveryState: () => {
    setRecoveryFlag(false)
    set({ isRecoveryFlow: false, recoveryUrlError: null })
  },

  signOut: async () => {
    setRecoveryFlag(false)
    const currentUserId = get().user?.id
    if (currentUserId) {
      await clearUserOfflineTracks(currentUserId).catch(() => {})
    }
    useOfflineStore.getState().resetOfflineMemory()
    if (!supabase) return
    set({ isLoading: true })
    const { error } = await supabase.auth.signOut({ scope: 'local' })
    if (error) {
      await supabase.auth.signOut().catch(() => {})
    }
    set({
      session: null,
      user: null,
      profile: null,
      isRecoveryFlow: false,
      recoveryUrlError: null,
      isLoading: false,
      error: null,
    })
  },

  clearError: () => set({ error: null }),
}))
