import { Music2 } from 'lucide-react'

export default function EmptyState({
  icon,
  title,
  description,
  action = null,
}) {
  const Icon = icon || Music2

  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-zinc-800/70 bg-zinc-900/40 px-6 py-12 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-zinc-800/80 text-zinc-400 ring-1 ring-white/10">
        <Icon className="h-6 w-6" />
      </div>
      <h3 className="text-base font-semibold text-zinc-100">{title}</h3>
      {description && (
        <p className="mt-1.5 max-w-sm text-sm text-zinc-400">{description}</p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}
