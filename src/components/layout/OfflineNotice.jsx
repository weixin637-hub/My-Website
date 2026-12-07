import { useState } from 'react'
import { useSiteData } from '../../store/SiteDataContext'

/** Small notice when the database couldn't be reached and the last saved copy is shown. */
export default function OfflineNotice() {
  const { offline, reload } = useSiteData()
  const [hidden, setHidden] = useState(false)
  if (!offline || hidden) return null
  return (
    <div
      role="status"
      className="glass-strong fixed bottom-4 left-1/2 z-[60] flex w-[min(92vw,560px)] -translate-x-1/2 items-center gap-3 rounded-2xl border-amber-300/30 px-4 py-3 text-sm text-amber-100"
    >
      <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-amber-300" aria-hidden="true" />
      <span className="flex-1">
        Couldn't load the latest content, so the last saved copy is shown. Editing is paused.
      </span>
      <button type="button" className="btn btn-ghost btn-sm" onClick={reload}>
        Retry
      </button>
      <button type="button" className="px-2 text-haze hover:text-ink" onClick={() => setHidden(true)} aria-label="Dismiss notice">
        ✕
      </button>
    </div>
  )
}
