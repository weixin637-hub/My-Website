/** Pulsing glow shown while a page or the site's content is loading. */
export default function PageLoader({ fullScreen = false }) {
  return (
    <div
      className={`flex items-center justify-center ${fullScreen ? 'h-dvh' : 'h-[calc(100dvh-var(--nav-h))]'}`}
      role="status"
    >
      <span className="relative flex h-12 w-12">
        <span className="animate-pulse-ring absolute inset-0 rounded-full border border-accent-soft/60" />
        <span className="m-auto h-3 w-3 rounded-full bg-accent-soft shadow-[0_0_20px_4px_color-mix(in_srgb,var(--color-accent)_80%,transparent)]" />
      </span>
      <span className="sr-only">Loading…</span>
    </div>
  )
}
