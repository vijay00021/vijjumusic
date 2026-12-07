import { create } from 'zustand'

export const ACCENT_THEMES = {
  emerald: {
    label: 'Emerald',
    hex: '#10b981',
    badgeClass: 'bg-emerald-500 text-zinc-950',
    textClass: 'text-emerald-400',
    ringClass: 'ring-emerald-500/40',
    softBgClass: 'bg-emerald-500/15',
  },
  cyan: {
    label: 'Cyan',
    hex: '#06b6d4',
    badgeClass: 'bg-cyan-400 text-zinc-950',
    textClass: 'text-cyan-400',
    ringClass: 'ring-cyan-400/40',
    softBgClass: 'bg-cyan-400/15',
  },
  violet: {
    label: 'Violet',
    hex: '#8b5cf6',
    badgeClass: 'bg-violet-500 text-white',
    textClass: 'text-violet-400',
    ringClass: 'ring-violet-500/40',
    softBgClass: 'bg-violet-500/15',
  },
  rose: {
    label: 'Rose',
    hex: '#f43f5e',
    badgeClass: 'bg-rose-500 text-white',
    textClass: 'text-rose-400',
    ringClass: 'ring-rose-500/40',
    softBgClass: 'bg-rose-500/15',
  },
  amber: {
    label: 'Amber',
    hex: '#f59e0b',
    badgeClass: 'bg-amber-400 text-zinc-950',
    textClass: 'text-amber-400',
    ringClass: 'ring-amber-400/40',
    softBgClass: 'bg-amber-400/15',
  },
}

export const useUiStore = create((set, get) => ({
  accentKey: 'emerald',
  setAccentKey: (accentKey) => {
    if (!ACCENT_THEMES[accentKey]) return
    document.documentElement.style.setProperty(
      '--accent-color',
      ACCENT_THEMES[accentKey].hex,
    )
    set({ accentKey })
  },

  // Sleep Timer: null | 'duration' | 'end_of_song'
  sleepTimerMode: null,
  sleepTimerMinutes: null,
  sleepTimerEndsAt: null,
  sleepTimerRemainingSec: 0,

  setSleepTimer: (option) => {
    if (!option) {
      set({
        sleepTimerMode: null,
        sleepTimerMinutes: null,
        sleepTimerEndsAt: null,
        sleepTimerRemainingSec: 0,
      })
      return
    }

    if (option === 'end_of_song') {
      set({
        sleepTimerMode: 'end_of_song',
        sleepTimerMinutes: 'end_of_song',
        sleepTimerEndsAt: null,
        sleepTimerRemainingSec: 0,
      })
      return
    }

    const minutes = Number(option)
    if (!Number.isFinite(minutes) || minutes <= 0) return
    const totalSec = Math.round(minutes * 60)
    set({
      sleepTimerMode: 'duration',
      sleepTimerMinutes: minutes,
      sleepTimerEndsAt: Date.now() + totalSec * 1000,
      sleepTimerRemainingSec: totalSec,
    })
  },

  cancelSleepTimer: () => {
    set({
      sleepTimerMode: null,
      sleepTimerMinutes: null,
      sleepTimerEndsAt: null,
      sleepTimerRemainingSec: 0,
    })
  },

  refreshSleepTimerRemaining: () => {
    const { sleepTimerMode, sleepTimerEndsAt } = get()
    if (sleepTimerMode !== 'duration' || !sleepTimerEndsAt) return false
    const remainingMs = sleepTimerEndsAt - Date.now()
    if (remainingMs <= 0) {
      set({
        sleepTimerMode: null,
        sleepTimerMinutes: null,
        sleepTimerEndsAt: null,
        sleepTimerRemainingSec: 0,
      })
      return true // Timer expired
    }
    set({ sleepTimerRemainingSec: Math.ceil(remainingMs / 1000) })
    return false
  },
}))
