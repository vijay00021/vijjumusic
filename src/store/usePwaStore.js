import { create } from 'zustand'

export const usePwaStore = create((set, get) => ({
  isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
  isStandalone: false,
  deferredPrompt: null,
  needRefresh: false,
  updateHandler: null,

  setOnline: (isOnline) => set({ isOnline }),
  setStandalone: (isStandalone) => set({ isStandalone }),
  setDeferredPrompt: (deferredPrompt) => set({ deferredPrompt }),
  setUpdateAvailable: (needRefresh, updateHandler = null) =>
    set({ needRefresh, updateHandler }),

  triggerInstallPrompt: async () => {
    const promptEvent = get().deferredPrompt
    if (!promptEvent) return false
    promptEvent.prompt()
    const choice = await promptEvent.userChoice.catch(() => null)
    set({ deferredPrompt: null })
    return choice?.outcome === 'accepted'
  },

  applyUpdate: async () => {
    const handler = get().updateHandler
    if (typeof handler === 'function') {
      await handler(true)
    }
    set({ needRefresh: false })
  },
}))
