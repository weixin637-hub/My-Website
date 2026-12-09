import { downloadUrl } from '../../services/storage'
import { useMediaQuery } from '../../hooks/useMediaQuery'
import { IconDownload, IconExternal, IconTrash, IconUpload } from '../Icons'

/** Phones and tablets show PDFs poorly inside a page, so there "View" opens a new tab. */
export const NEW_TAB_PDF_QUERY = '(max-width: 767px), (pointer: coarse)'

/**
 * Resume buttons. Visitors get View + Download (`visitor`); the owner in edit
 * mode gets Upload / Replace / Remove (`owner`).
 *
 * @param {object} props
 * @param {string | null} props.url        Public URL of the PDF, or null.
 * @param {string} props.fileName          Download name, e.g. "Wei-Xin-Resume.pdf".
 * @param {boolean} props.visitor          Show View + Download.
 * @param {boolean} props.owner            Show Upload / Replace / Remove.
 * @param {boolean} props.busy             An upload or removal is in progress.
 * @param {() => void} props.onView
 * @param {() => void} props.onPick       Opens the file picker (the page owns the file input).
 * @param {() => void} props.onRemove
 * @param {string} [props.size]            Extra button classes.
 */
export default function ResumeActions({ url, fileName, visitor, owner, busy, onView, onPick, onRemove, size = '' }) {
  const newTab = useMediaQuery(NEW_TAB_PDF_QUERY)

  return (
    <>
      {visitor && url && (
        <>
          {newTab ? (
            <a href={url} target="_blank" rel="noopener noreferrer" className={`resume-btn ${size}`}>
              <IconExternal className="h-3.5 w-3.5" />
              View resume
            </a>
          ) : (
            <button type="button" className={`resume-btn ${size}`} onClick={onView}>
              View resume
            </button>
          )}
          <a href={downloadUrl(url, fileName)} download={fileName} className={`resume-btn resume-btn--solid ${size}`}>
            <IconDownload className="h-3.5 w-3.5" />
            Download
          </a>
        </>
      )}
      {owner && (
        <>
          <button type="button" className={`resume-btn ${size}`} onClick={onPick} disabled={busy}>
            <IconUpload className="h-3.5 w-3.5" />
            {busy ? 'Working…' : url ? 'Replace resume' : 'Upload resume (PDF)'}
          </button>
          {url && (
            <button type="button" className={`resume-btn ${size}`} onClick={onRemove} disabled={busy} aria-label="Remove resume">
              <IconTrash className="h-3.5 w-3.5" />
            </button>
          )}
        </>
      )}
    </>
  )
}
