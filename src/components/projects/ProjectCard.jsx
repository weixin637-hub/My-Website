import { motion } from 'framer-motion'
import { useAuth } from '../../store/AuthContext'
import { IconEdit, IconTrash } from '../Icons'
import Tilt from '../ui/Tilt'

/** One project in the List view (with Edit/Delete for the owner). */
export default function ProjectCard({ project, onOpen, onEdit, onDelete, index }) {
  const { editing } = useAuth()
  return (
    <motion.li
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.4, delay: (index % 3) * 0.05 }}
      className="relative"
    >
      <Tilt className="relative h-full">
        <button
          type="button"
          onClick={onOpen}
          className="glass group flex h-full w-full flex-col gap-3 rounded-3xl p-6 text-left transition-all duration-300 hover:-translate-y-1 hover:border-amber-200/40"
        >
          <span className="h-3 w-3 rounded-full bg-amber-300 shadow-[0_0_16px_4px_rgb(255_162_74/0.7)]" aria-hidden="true" />
          <h3 className="font-display text-xl font-semibold text-ink">{project.name}</h3>
          {project.description && <p className="line-clamp-3 text-sm text-mist">{project.description}</p>}
          {project.link && <span className="mt-auto text-sm font-semibold text-amber-200">Has a link →</span>}
        </button>
        {editing && (
          <div className="absolute right-3 top-3 flex gap-2">
            <button type="button" className="icon-btn glass-strong h-10 w-10" onClick={onEdit} aria-label={`Edit ${project.name}`}>
              <IconEdit className="h-4 w-4" />
            </button>
            <button type="button" className="icon-btn glass-strong h-10 w-10" onClick={onDelete} aria-label={`Delete ${project.name}`}>
              <IconTrash className="h-4 w-4" />
            </button>
          </div>
        )}
      </Tilt>
    </motion.li>
  )
}
