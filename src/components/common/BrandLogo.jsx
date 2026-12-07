export default function BrandLogo({ className = 'h-9 w-9' }) {
  return (
    <img
      src="/favicon.svg"
      alt="VijjuMusic"
      className={`${className} shrink-0 rounded-xl shadow-lg shadow-emerald-500/15`}
    />
  )
}
