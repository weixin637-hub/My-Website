import { useEffect, useState } from 'react'
import Modal from './Modal'

/**
 * "Are you sure?" dialog for destructive actions. If `onConfirm` fails, the
 * dialog stays open and shows the error, so a failed delete is never silent.
 */
export default function ConfirmDialog({ open, onClose, onConfirm, title, message, confirmLabel = 'Delete' }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  // Start each opening without a stale error from a previous attempt.
  useEffect(() => {
    if (open) setError('')
  }, [open])

  const handle = async () => {
    setBusy(true)
    setError('')
    try {
      await onConfirm()
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={title} size="sm">
      <p className="text-mist">{message}</p>
      {error && (
        <p className="field-error mt-4" role="alert">
          {error}
        </p>
      )}
      <div className="mt-6 flex justify-end gap-3">
        <button type="button" className="btn btn-ghost" onClick={onClose}>
          Cancel
        </button>
        <button type="button" className="btn btn-danger" onClick={handle} disabled={busy}>
          {busy ? 'Deleting…' : error ? 'Try again' : confirmLabel}
        </button>
      </div>
    </Modal>
  )
}
