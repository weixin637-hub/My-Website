import { useState } from 'react'
import { useSiteData } from '../../store/SiteDataContext'

/** Shown when the content couldn't be loaded and this browser has no saved copy. */
export default function LoadError() {
  const { reload } = useSiteData()
  const [busy, setBusy] = useState(false)
  const retry = async () => {
    setBusy(true)
    await reload()
    setBusy(false)
  }
  return (
    <div className="flex h-dvh items-center justify-center px-4" role="alert">
      <div className="glass max-w-md rounded-[2rem] p-8 text-center">
        <p className="eyebrow">Temporarily unavailable</p>
        <h1 className="mt-3 font-display text-2xl font-semibold text-ink">The site's content couldn't be loaded</h1>
        <p className="mt-3 text-mist">This is usually a short connection problem. Please try again in a moment.</p>
        <button type="button" className="btn btn-primary mt-6" onClick={retry} disabled={busy}>
          {busy ? 'Trying again…' : 'Try again'}
        </button>
      </div>
    </div>
  )
}
