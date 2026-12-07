import { useEffect } from 'react'
import { registerSW } from 'virtual:pwa-register'
import { usePwaStore } from '../store/usePwaStore'

/**
 * Registers the VitePWA service worker in non-interruptive prompt mode,
 * tracks online/offline connectivity, standalone mode, and native install prompt.
 */
export function usePwaManager() {
  useEffect(() => {
    const store = usePwaStore.getState()

    const checkStandalone = () => {
      const standalone =
        window.matchMedia?.('(display-mode: standalone)').matches ||
        window.navigator.standalone === true
      store.setStandalone(Boolean(standalone))
    }

    checkStandalone()

    const mediaQuery = window.matchMedia?.('(display-mode: standalone)')
    mediaQuery?.addEventListener?.('change', checkStandalone)

    const handleOnline = () => usePwaStore.getState().setOnline(true)
    const handleOffline = () => usePwaStore.getState().setOnline(false)
    const handleBeforeInstall = (e) => {
      e.preventDefault()
      usePwaStore.getState().setDeferredPrompt(e)
    }
    const handleAppInstalled = () => {
      usePwaStore.getState().setDeferredPrompt(null)
      usePwaStore.getState().setStandalone(true)
    }

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    window.addEventListener('beforeinstallprompt', handleBeforeInstall)
    window.addEventListener('appinstalled', handleAppInstalled)

    const updateSW = registerSW({
      immediate: true,
      onNeedRefresh() {
        usePwaStore.getState().setUpdateAvailable(true, updateSW)
      },
      onOfflineReady() {
        // App shell precached cleanly; no intrusive alert needed
      },
    })

    return () => {
      mediaQuery?.removeEventListener?.('change', checkStandalone)
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall)
      window.removeEventListener('appinstalled', handleAppInstalled)
    }
  }, [])
}
