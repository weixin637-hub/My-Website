import { Link } from 'react-router-dom'
import { usePageMeta } from '../hooks/usePageMeta'

export default function NotFound() {
  usePageMeta('Lost in space')
  return (
    <div className="flex min-h-[calc(100dvh-var(--nav-h))] flex-col items-center justify-center px-4 text-center">
      <p className="eyebrow">404</p>
      <h1 className="text-gradient mt-3 font-display text-5xl font-semibold">Lost in space</h1>
      <p className="mt-4 text-mist">This page drifted beyond the edge of the galaxy.</p>
      <Link to="/" className="btn btn-primary mt-8">
        Back home
      </Link>
    </div>
  )
}
