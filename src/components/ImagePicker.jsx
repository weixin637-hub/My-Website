import { useId, useRef, useState } from 'react'
import { ACCEPTED_IMAGE_TYPES, processImage, validateImageFile } from '../utils/image'
import { LIMITS } from '../utils/validation'
import { IconImage, IconTrash } from './Icons'

/**
 * Image upload with preview, type/size validation (A-4) and resize to WebP.
 * Also collects alt text, required for accessibility on every upload.
 */
export default function ImagePicker({
  label,
  value,
  onChange,
  alt,
  onAltChange,
  square = false,
  round = false,
  required = false,
  error,
  allowRemove = true,
}) {
  const inputId = useId()
  const altId = useId()
  const inputRef = useRef(null)
  const [busy, setBusy] = useState(false)
  const [localError, setLocalError] = useState('')

  const onFile = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const problem = validateImageFile(file)
    if (problem) {
      setLocalError(problem)
      return
    }
    setLocalError('')
    setBusy(true)
    try {
      const url = await processImage(file, { square, maxSize: square ? 800 : 2000 })
      onChange(url)
    } catch (err) {
      setLocalError(err.message || 'That image could not be processed.')
    } finally {
      setBusy(false)
    }
  }

  const shownError = localError || error

  return (
    <div>
      <span className="field-label">
        {label}
        {required && <span className="text-accent-soft"> *</span>}
      </span>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <div
          className={`relative flex shrink-0 items-center justify-center overflow-hidden border border-dashed border-accent-soft/30 bg-space-950/60 ${
            round ? 'h-28 w-28 rounded-full' : square ? 'h-28 w-28 rounded-2xl' : 'h-32 w-full rounded-2xl sm:w-48'
          }`}
        >
          {value ? (
            <img src={value} alt="" className={`h-full w-full ${square || round ? 'object-cover' : 'object-contain'}`} />
          ) : (
            <IconImage className="h-8 w-8 text-haze" />
          )}
          {busy && (
            <div className="absolute inset-0 flex items-center justify-center bg-space-950/70 text-xs text-mist">
              Processing…
            </div>
          )}
        </div>
        <div className="flex flex-1 flex-col gap-3">
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => inputRef.current?.click()} disabled={busy}>
              <IconImage className="h-4 w-4" />
              {value ? 'Replace image' : 'Upload image'}
            </button>
            {value && allowRemove && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => onChange(null)}>
                <IconTrash className="h-4 w-4" />
                Remove
              </button>
            )}
          </div>
          <input
            ref={inputRef}
            id={inputId}
            type="file"
            accept={ACCEPTED_IMAGE_TYPES.join(',')}
            className="sr-only"
            onChange={onFile}
            aria-label={`${label}: choose a JPG, PNG or WebP file up to 5 MB`}
          />
          <p className="text-xs text-haze">JPG, PNG or WebP, up to 5 MB.{square ? ' Cropped to a square automatically.' : ''}</p>
          {onAltChange && (
            <div>
              <label htmlFor={altId} className="field-label">
                Alt text (describe the image)
              </label>
              <input
                id={altId}
                className="field"
                value={alt || ''}
                onChange={(e) => onAltChange(e.target.value)}
                maxLength={LIMITS.imageAlt}
                placeholder="e.g. Certificate with a gold seal"
              />
            </div>
          )}
        </div>
      </div>
      {shownError && (
        <p className="field-error" role="alert">
          {shownError}
        </p>
      )}
    </div>
  )
}
