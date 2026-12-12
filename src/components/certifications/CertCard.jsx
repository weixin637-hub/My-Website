import { motion } from 'framer-motion'
import { useAuth } from '../../store/AuthContext'
import { formatMonth } from '../../utils/format'
import { IconEdit, IconTrash } from '../Icons'
import Tilt from '../ui/Tilt'

/** One certificate in the Grid view (with Edit/Delete for the owner). */
export default function CertCard({ cert, onOpen, onEdit, onDelete, index }) {
  const { editing } = useAuth()
  return (
    <motion.li
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.4, delay: (index % 4) * 0.05 }}
      className="relative"
    >
      <Tilt className="relative h-full">
        <button
          type="button"
          onClick={onOpen}
          className="glass group flex h-full w-full flex-col overflow-hidden rounded-3xl text-left transition-all duration-300 hover:-translate-y-1 hover:border-accent-soft/40 hover:shadow-[0_24px_60px_-24px_color-mix(in_srgb,var(--color-accent)_80%,transparent)]"
        >
          <div className="aspect-[4/3] w-full overflow-hidden bg-space-950/80">
            <img
              src={cert.image}
              alt={cert.imageAlt || cert.name}
              loading="lazy"
              className="h-full w-full object-contain transition-transform duration-500 group-hover:scale-105"
            />
          </div>
          <div className="flex flex-1 flex-col gap-1 p-5">
            <h3 className="font-display text-lg font-semibold text-ink">{cert.name}</h3>
            <p className="text-sm text-haze">{[cert.issuer, formatMonth(cert.date)].filter(Boolean).join(' · ')}</p>
          </div>
        </button>
        {editing && (
          <div className="absolute right-3 top-3 flex gap-2">
            <button type="button" className="icon-btn glass-strong h-10 w-10" onClick={onEdit} aria-label={`Edit ${cert.name}`}>
              <IconEdit className="h-4 w-4" />
            </button>
            <button type="button" className="icon-btn glass-strong h-10 w-10" onClick={onDelete} aria-label={`Delete ${cert.name}`}>
              <IconTrash className="h-4 w-4" />
            </button>
          </div>
        )}
      </Tilt>
    </motion.li>
  )
}
