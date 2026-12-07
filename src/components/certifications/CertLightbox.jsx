import { useAuth } from '../../store/AuthContext'
import { formatMonth } from '../../utils/format'
import Modal from '../Modal'
import { IconEdit, IconExternal, IconTrash } from '../Icons'

/** Full-size certificate with its details (PRD C-2); Edit/Delete for the owner. */
export default function CertLightbox({ cert, onClose, onEdit, onDelete }) {
  const { editing } = useAuth()
  return (
    <Modal open={!!cert} onClose={onClose} title={cert?.name || ''} size="lg">
      {cert && (
        <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
          <div className="overflow-hidden rounded-2xl border border-accent-soft/15 bg-space-950">
            <img src={cert.image} alt={cert.imageAlt || cert.name} className="max-h-[60dvh] w-full object-contain" />
          </div>
          <div className="flex flex-col gap-4">
            <dl className="grid gap-3 text-sm">
              {cert.issuer && (
                <div>
                  <dt className="text-haze">Issued by</dt>
                  <dd className="font-medium text-ink">{cert.issuer}</dd>
                </div>
              )}
              {cert.date && (
                <div>
                  <dt className="text-haze">Obtained</dt>
                  <dd className="font-medium text-ink">{formatMonth(cert.date)}</dd>
                </div>
              )}
            </dl>
            {cert.description && <p className="leading-relaxed text-mist">{cert.description}</p>}
            <div className="mt-auto flex flex-wrap gap-3">
              {cert.link && (
                <a href={cert.link} target="_blank" rel="noopener noreferrer" className="btn btn-primary">
                  Verify
                  <IconExternal className="h-4 w-4" />
                </a>
              )}
              {editing && (
                <>
                  <button type="button" className="btn btn-ghost" onClick={() => onEdit(cert)}>
                    <IconEdit className="h-4 w-4" />
                    Edit
                  </button>
                  <button type="button" className="btn btn-ghost" onClick={() => onDelete(cert)}>
                    <IconTrash className="h-4 w-4" />
                    Delete
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </Modal>
  )
}
