import { lazy, Suspense } from 'react'
import { Loader2 } from 'lucide-react'
import { Navigate, Route, Routes } from 'react-router-dom'
import ProtectedRoute from '../components/common/ProtectedRoute'
import AppLayout from '../components/layout/AppLayout'
import HomePage from '../pages/HomePage'
import LoginPage from '../pages/LoginPage'
import ResetPasswordPage from '../pages/ResetPasswordPage'

const AlbumsPage = lazy(() => import('../pages/AlbumsPage'))
const ArtistsPage = lazy(() => import('../pages/ArtistsPage'))
const HistoryStatsPage = lazy(() => import('../pages/HistoryStatsPage'))
const LibraryPage = lazy(() => import('../pages/LibraryPage'))
const LikedSongsPage = lazy(() => import('../pages/LikedSongsPage'))
const NowPlayingPage = lazy(() => import('../pages/NowPlayingPage'))
const OfflinePage = lazy(() => import('../pages/OfflinePage'))
const PlaylistDetailsPage = lazy(() => import('../pages/PlaylistDetailsPage'))
const PlaylistsPage = lazy(() => import('../pages/PlaylistsPage'))
const SearchPage = lazy(() => import('../pages/SearchPage'))
const SettingsPage = lazy(() => import('../pages/SettingsPage'))
const UploadPage = lazy(() => import('../pages/UploadPage'))

function PageFallback() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center text-zinc-400">
      <Loader2 className="h-5 w-5 animate-spin text-emerald-400" />
    </div>
  )
}

export default function AppRouter() {
  return (
    <Suspense fallback={<PageFallback />}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />

        <Route
          path="/now-playing"
          element={
            <ProtectedRoute>
              <NowPlayingPage />
            </ProtectedRoute>
          }
        />

        <Route
          element={
            <ProtectedRoute>
              <AppLayout />
            </ProtectedRoute>
          }
        >
          <Route path="/" element={<HomePage />} />
          <Route path="/search" element={<SearchPage />} />
          <Route path="/library" element={<LibraryPage />} />
          <Route path="/liked" element={<LikedSongsPage />} />
          <Route path="/albums" element={<AlbumsPage />} />
          <Route path="/artists" element={<ArtistsPage />} />
          <Route path="/playlists" element={<PlaylistsPage />} />
          <Route path="/playlists/:id" element={<PlaylistDetailsPage />} />
          <Route path="/history" element={<HistoryStatsPage />} />
          <Route path="/offline" element={<OfflinePage />} />
          <Route path="/upload" element={<UploadPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  )
}
