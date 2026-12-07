import { useEffect } from 'react'
import { BrowserRouter } from 'react-router-dom'
import ToastContainer from './components/common/ToastContainer'
import { useAudioStream } from './hooks/useAudioStream'
import { useCloudSync } from './hooks/useCloudSync'
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts'
import { useMediaSession } from './hooks/useMediaSession'
import { usePlaybackSync } from './hooks/usePlaybackSync'
import { usePwaManager } from './hooks/usePwaManager'
import AppRouter from './routes/AppRouter'
import { useAuthStore } from './store/useAuthStore'
import { useLibraryStore } from './store/useLibraryStore'
import { useOfflineStore } from './store/useOfflineStore'

function RootEffects() {
  const initializeAuth = useAuthStore((s) => s.initialize)
  const user = useAuthStore((s) => s.user)
  const isRecoveryFlow = useAuthStore((s) => s.isRecoveryFlow)
  const loadCloudLibrary = useLibraryStore((s) => s.loadCloudLibrary)
  const resetLibrary = useLibraryStore((s) => s.resetLibrary)
  const loadOfflineIndex = useOfflineStore((s) => s.loadOfflineIndex)
  const resetOfflineMemory = useOfflineStore((s) => s.resetOfflineMemory)

  usePwaManager()
  useAudioStream()
  useMediaSession()
  usePlaybackSync()
  useCloudSync()
  useKeyboardShortcuts()

  useEffect(() => {
    initializeAuth()
  }, [initializeAuth])

  useEffect(() => {
    if (user?.id && !isRecoveryFlow) {
      loadCloudLibrary(user.id)
      loadOfflineIndex(user.id)
    } else if (!user?.id) {
      resetLibrary()
      resetOfflineMemory()
    }
  }, [
    user?.id,
    isRecoveryFlow,
    loadCloudLibrary,
    resetLibrary,
    loadOfflineIndex,
    resetOfflineMemory,
  ])

  return null
}

export default function App() {
  return (
    <BrowserRouter>
      <RootEffects />
      <AppRouter />
      <ToastContainer />
    </BrowserRouter>
  )
}
