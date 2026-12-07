import { create } from 'zustand'
import { isSupabaseConfigured, supabase } from '../lib/supabase'
import { clearUserOfflineTracks } from '../services/offlineStorageService'
import { useOfflineStore } from './useOfflineStore'
import { useUiStore } from './useUiStore'

let authSubscription = null

export const useAuthStore = create((set, get) => ({
  session: null,
  user: null,
  profile: null,
  isInitialized: false,
  isLoading: false,
  error: null,
  demoMode: !isSupabaseConfigured,

  initialize: async () => {
    if (get().isInitialized) return

    if (!isSupabaseConfigured || !supabase) {
      set({
        isInitialized: true,
        demoMode: true,
      })
      return
    }

    set({ isLoading: true, error: null })
    try {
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

      if (session?.user) {
        await get().fetchProfile(session.user.id)
      }

      if (!authSubscription) {
        const { data: listener } = supabase.auth.onAuthStateChange(
          async (_event, nextSession) => {
            set({
              session: nextSession,
              user: nextSession?.user || null,
              profile: nextSession?.user ? get().profile : null,
            })
            if (nextSession?.user) {
              await get().fetchProfile(nextSession.user.id)
            }
          },
        )
        authSubscription = listener?.subscription || null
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

    set({
      session: data.session,
      user: data.user,
      demoMode: false,
      isLoading: false,
      error: null,
    })

    if (data.user) {
      await get().fetchProfile(data.user.id)
    }

    return { error: null }
  },

  signOut: async () => {
    const currentUserId = get().user?.id
    if (currentUserId) {
      await clearUserOfflineTracks(currentUserId).catch(() => {})
    }
    useOfflineStore.getState().resetOfflineMemory()
    if (!supabase) return
    set({ isLoading: true })
    await supabase.auth.signOut()
    set({
      session: null,
      user: null,
      profile: null,
      isLoading: false,
      error: null,
    })
  },

  clearError: () => set({ error: null }),
}))
