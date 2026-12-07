import { Component } from 'react'

// Browsers word a failed lazy-loaded chunk differently; all mean "this part of
// the site couldn't be downloaded" (often because a new version was deployed).
const CHUNK_ERROR = /dynamically imported module|Importing a module script failed|Loading chunk|ChunkLoadError/i

/**
 * Catches errors thrown while rendering its children, so one broken part shows
 * a friendly message instead of blanking the whole site. Pass a changing
 * `resetKey` (e.g. the route) to clear the error when the visitor navigates.
 */
export default class ErrorBoundary extends Component {
  state = { error: null }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error, info) {
    console.error('[ErrorBoundary]', error, info?.componentStack)
  }

  componentDidUpdate(prevProps) {
    if (this.state.error && prevProps.resetKey !== this.props.resetKey) this.setState({ error: null })
  }

  render() {
    const { error } = this.state
    if (!error) return this.props.children

    const chunkFailed = CHUNK_ERROR.test(String(error?.message ?? error))
    return (
      <div className="flex min-h-[calc(100dvh-var(--nav-h))] items-center justify-center px-4" role="alert">
        <div className="glass max-w-md rounded-[2rem] p-8 text-center">
          <p className="eyebrow">{chunkFailed ? 'Update available' : 'Something went wrong'}</p>
          <h1 className="mt-3 font-display text-2xl font-semibold text-ink">
            {chunkFailed ? 'This page needs a refresh' : "This part of the site couldn't load"}
          </h1>
          <p className="mt-3 text-mist">
            {chunkFailed
              ? 'A newer version of the site was published, or your connection dropped. Reloading fixes it.'
              : 'Please reload the page. If it keeps happening, try again later.'}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
              Reload page
            </button>
            <a href="/" className="btn btn-ghost">
              Go home
            </a>
          </div>
        </div>
      </div>
    )
  }
}
