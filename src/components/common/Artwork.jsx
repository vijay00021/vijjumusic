import { Music2 } from 'lucide-react'

const SIZE_CLASSES = {
  xs: 'h-9 w-9 rounded-lg',
  sm: 'h-11 w-11 rounded-xl',
  md: 'h-14 w-14 rounded-xl',
  lg: 'h-24 w-24 rounded-2xl',
  xl: 'h-44 w-44 rounded-2xl',
  full: 'aspect-square w-full rounded-3xl',
}

export default function Artwork({
  src,
  alt = 'Album artwork',
  size = 'sm',
  className = '',
}) {
  const sizeClass = SIZE_CLASSES[size] || SIZE_CLASSES.sm

  if (src) {
    return (
      <img
        src={src}
        alt={alt}
        loading="lazy"
        className={`${sizeClass} shrink-0 object-cover bg-zinc-900 ring-1 ring-white/10 ${className}`}
      />
    )
  }

  return (
    <div
      aria-label={alt}
      className={`${sizeClass} flex shrink-0 items-center justify-center bg-gradient-to-br from-zinc-800 to-zinc-900 ring-1 ring-white/10 ${className}`}
    >
      <Music2 className="h-1/3 w-1/3 text-zinc-500" />
    </div>
  )
}
