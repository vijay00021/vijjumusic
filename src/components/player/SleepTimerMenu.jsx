import { Moon, X } from 'lucide-react'
import { useUiStore } from '../../store/useUiStore'
import { formatDuration } from '../../utils/formatters'

const SLEEP_TIMER_OPTIONS = [
  { value: 15, label: '15 min' },
  { value: 30, label: '30 min' },
  { value: 45, label: '45 min' },
  { value: 60, label: '60 min' },
  { value: 'end_of_song', label: 'End of song' },
]

export function SleepTimerBadge() {
  const sleepTimerMode = useUiStore((s) => s.sleepTimerMode)
  const remainingSec = useUiStore((s) => s.sleepTimerRemainingSec)

  if (!sleepTimerMode) return null

  return (
    <span className="font-mono text-[11px] font-medium text-emerald-300 tabular-nums">
      {sleepTimerMode === 'end_of_song'
        ? 'End of track'
        : formatDuration(remainingSec)}
    </span>
  )
}

export default function SleepTimerMenu({ onClose = null }) {
  const sleepTimerMode = useUiStore((s) => s.sleepTimerMode)
  const sleepTimerMinutes = useUiStore((s) => s.sleepTimerMinutes)
  const remainingSec = useUiStore((s) => s.sleepTimerRemainingSec)
  const setSleepTimer = useUiStore((s) => s.setSleepTimer)
  const cancelSleepTimer = useUiStore((s) => s.cancelSleepTimer)

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Moon className="h-4 w-4 text-emerald-400" />
          <span className="text-xs font-semibold text-white">Sleep Timer</span>
        </div>

        <div className="flex items-center gap-2">
          {sleepTimerMode && (
            <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[11px] text-emerald-300 tabular-nums">
              {sleepTimerMode === 'end_of_song'
                ? 'Stops after track'
                : formatDuration(remainingSec)}
            </span>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close sleep timer"
              className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {SLEEP_TIMER_OPTIONS.map((opt) => {
          const isActive = sleepTimerMinutes === opt.value
          return (
            <button
              key={String(opt.value)}
              type="button"
              onClick={() => {
                setSleepTimer(opt.value)
                onClose?.()
              }}
              className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                isActive
                  ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-300'
                  : 'border-zinc-800 bg-zinc-950/70 text-zinc-300 hover:bg-zinc-800 hover:text-white'
              }`}
            >
              {opt.label}
            </button>
          )
        })}

        {sleepTimerMode && (
          <button
            type="button"
            onClick={() => {
              cancelSleepTimer()
              onClose?.()
            }}
            className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-200 hover:bg-rose-500/20"
          >
            Cancel Timer
          </button>
        )}
      </div>
    </div>
  )
}
