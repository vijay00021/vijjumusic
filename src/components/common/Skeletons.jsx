export function SongRowSkeleton({ count = 5 }) {
  return (
    <div className="space-y-2" aria-busy="true" aria-label="Loading tracks">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="flex animate-pulse items-center gap-3 rounded-xl bg-zinc-900/50 px-3 py-2.5"
        >
          <div className="h-11 w-11 shrink-0 rounded-xl bg-zinc-800" />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="h-3.5 w-2/5 rounded bg-zinc-800" />
            <div className="h-3 w-1/4 rounded bg-zinc-800/70" />
          </div>
          <div className="h-3 w-10 rounded bg-zinc-800/70" />
        </div>
      ))}
    </div>
  )
}

export function CardGridSkeleton({ count = 4 }) {
  return (
    <div
      className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4"
      aria-busy="true"
      aria-label="Loading cards"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="animate-pulse rounded-2xl border border-zinc-800/60 bg-zinc-900/40 p-3.5"
        >
          <div className="aspect-square w-full rounded-xl bg-zinc-800" />
          <div className="mt-3 h-4 w-3/4 rounded bg-zinc-800" />
          <div className="mt-2 h-3 w-1/2 rounded bg-zinc-800/70" />
        </div>
      ))}
    </div>
  )
}
