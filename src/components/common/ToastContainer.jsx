import { AlertCircle, CheckCircle2, X } from 'lucide-react'
import { useToastStore } from '../../store/useToastStore'

export default function ToastContainer() {
  const toasts = useToastStore((s) => s.toasts)
  const dismissToast = useToastStore((s) => s.dismissToast)

  if (toasts.length === 0) return null

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed right-4 bottom-[calc(8.6rem+env(safe-area-inset-bottom,0px))] left-4 z-50 flex flex-col items-end gap-2 md:bottom-26"
    >
      {toasts.map((toast) => {
        const isError = toast.type === 'error'
        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex max-w-sm items-center gap-2.5 rounded-2xl border px-4 py-2.5 text-xs font-medium shadow-2xl backdrop-blur-xl ${
              isError
                ? 'border-rose-500/40 bg-rose-950/90 text-rose-100'
                : 'border-emerald-500/30 bg-zinc-900/95 text-zinc-100'
            }`}
          >
            {isError ? (
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            )}
            <span className="flex-1">{toast.message}</span>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="rounded p-0.5 text-zinc-400 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )
      })}
    </div>
  )
}
