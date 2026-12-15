import { useEffect, useId, useRef, useState } from 'react'
import { sanitizeHtml, sanitizedMarkup } from '../utils/sanitize'
import { IconBold, IconItalic, IconLink, IconList } from './Icons'

/**
 * "Rich-ish" text editor: paragraphs, bold, italics, bullet lists and links.
 * Output is sanitised HTML.
 */
export default function RichTextEditor({ label, value, onChange, maxLength, error, minHeight = 160 }) {
  const ref = useRef(null)
  const labelId = useId()
  const [count, setCount] = useState(0)

  // Initialise content once; afterwards the DOM is the source of truth while typing.
  useEffect(() => {
    if (ref.current) {
      ref.current.innerHTML = sanitizedMarkup(value || '')
      setCount((ref.current.textContent || '').trim().length)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const emit = () => {
    const el = ref.current
    if (!el) return
    setCount((el.textContent || '').trim().length)
    onChange(sanitizeHtml(el.innerHTML))
  }

  const exec = (cmd, arg) => {
    ref.current?.focus()
    document.execCommand(cmd, false, arg)
    emit()
  }

  const addLink = () => {
    const url = window.prompt('Link URL (https://…)')
    if (!url) return
    if (!/^(https?:\/\/|mailto:)/i.test(url.trim())) {
      window.alert('Links must start with https://, http:// or mailto:')
      return
    }
    exec('createLink', url.trim())
  }

  const tools = [
    { label: 'Bold', icon: IconBold, run: () => exec('bold') },
    { label: 'Italic', icon: IconItalic, run: () => exec('italic') },
    { label: 'Bullet list', icon: IconList, run: () => exec('insertUnorderedList') },
    { label: 'Insert link', icon: IconLink, run: addLink },
  ]

  const over = maxLength && count > maxLength

  return (
    <div>
      <span id={labelId} className="field-label">
        {label}
      </span>
      <div
        className={`overflow-hidden rounded-xl border bg-space-950/60 focus-within:border-accent-soft focus-within:shadow-[0_0_0_3px_color-mix(in_srgb,var(--color-accent)_30%,transparent)] ${
          error || over ? 'border-rose-400' : 'border-accent-soft/25'
        }`}
      >
        <div className="flex gap-1 border-b border-accent-soft/15 p-1.5" role="toolbar" aria-label="Formatting">
          {tools.map(({ label: l, icon: Icon, run }) => (
            <button
              key={l}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={run}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-mist hover:bg-accent/20 hover:text-ink"
              aria-label={l}
              title={l}
            >
              <Icon className="h-4 w-4" />
            </button>
          ))}
        </div>
        <div
          ref={ref}
          role="textbox"
          aria-multiline="true"
          aria-labelledby={labelId}
          contentEditable
          suppressContentEditableWarning
          onInput={emit}
          onBlur={emit}
          className="prose-space max-w-none px-4 py-3 outline-none"
          style={{ minHeight }}
        />
      </div>
      <div className="mt-1.5 flex justify-between text-xs">
        <span className="text-rose-300">{error}</span>
        {maxLength && (
          <span className={over ? 'text-rose-300' : 'text-haze'}>
            {count} / {maxLength}
          </span>
        )}
      </div>
    </div>
  )
}
