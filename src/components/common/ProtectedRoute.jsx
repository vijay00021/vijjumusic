import { Navigate, useLocation } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { isSupabaseConfigured } from '../../lib/supabase'
import { useAuthStore } from '../../store/useAuthStore'

export default function ProtectedRoute({ children }) {
  const location = useLocation()
  const isInitialized = useAuthStore((s) => s.isInitialized)
  const user = useAuthStore((s) => s.user)
  const isRecoveryFlow = useAuthStore((s) => s.isRecoveryFlow)

  if (!isInitialized) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-zinc-950 text-zinc-300">
        <div className="flex items-center gap-3 text-sm">
          <Loader2 className="h-5 w-5 animate-spin text-emerald-400" />
          <span>Restoring session...</span>
        </div>
      </div>
    )
  }

  // Redirect recovery links that landed on `/` or another protected route
  if (isRecoveryFlow) {
    return <Navigate to="/reset-password" replace />
  }

  // Always enforce authentication in production or whenever Supabase is configured
  if ((import.meta.env.PROD || isSupabaseConfigured) && !user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />
  }

  return children
}
