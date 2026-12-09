import Modal from '../Modal'
import { downloadUrl } from '../../services/storage'
import { IconDownload, IconExternal } from '../Icons'

/**
 * The resume PDF shown in a window on the site, using the browser's own PDF
 * viewer (it comes from the site's Supabase storage, which the
 * Content-Security-Policy allows in frames: see vercel.json).
 *
 * @param {object} props
 * @param {boolean} props.open
 * @param {() => void} props.onClose
 * @param {string | null} props.url
 * @param {string} props.fileName
 */
export default function ResumeViewer({ open, onClose, url, fileName }) {
  return (
    <Modal open={open && !!url} onClose={onClose} title="My Resume" size="lg">
      {url && (
        <div className="flex flex-col gap-4">
          <iframe
            src={`${url}#view=FitH`}
            title="Resume (PDF)"
            className="h-[68dvh] w-full rounded-2xl border border-amber-200/20 bg-white"
          />
          <div className="flex flex-wrap justify-end gap-3">
            <a href={url} target="_blank" rel="noopener noreferrer" className="btn btn-ghost">
              <IconExternal className="h-4 w-4" />
              Open in new tab
            </a>
            <a href={downloadUrl(url, fileName)} download={fileName} className="btn btn-primary">
              <IconDownload className="h-4 w-4" />
              Download PDF
            </a>
          </div>
        </div>
      )}
    </Modal>
  )
}
