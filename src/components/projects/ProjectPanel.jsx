import { useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import ProjectDetails from './ProjectDetails'
import { IconClose } from '../Icons'

/** Slide-in details panel on the left of the vortex (the scene stays interactive beside it). */
export default function ProjectPanel({ project, onClose, onEdit, onDelete }) {
  const closeRef = useRef(null)

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <motion.aside
      key={project.id}
      initial={{ opacity: 0, x: -32 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -32 }}
      transition={{ duration: 0.3, ease: [0.2, 0.8, 0.2, 1] }}
      onAnimationComplete={() => closeRef.current?.focus({ preventScroll: true })}
      className="glass-strong absolute inset-x-3 bottom-20 z-10 max-h-[55%] overflow-y-auto rounded-3xl border-amber-200/20 p-5 sm:inset-x-6 lg:inset-x-auto lg:bottom-auto lg:left-6 lg:top-1/2 lg:max-h-[62%] lg:w-[420px] lg:-translate-y-[35%] lg:p-7"
      aria-labelledby="project-panel-title"
      aria-live="polite"
    >
      <div className="flex items-start justify-between gap-3">
        <p className="eyebrow !text-amber-200">Project</p>
        <button ref={closeRef} type="button" className="icon-btn -mr-2 -mt-2 h-10 w-10" onClick={onClose} aria-label="Close project details">
          <IconClose className="h-4 w-4" />
        </button>
      </div>
      <h2 id="project-panel-title" className="mt-2 font-display text-2xl font-semibold leading-tight text-ink sm:text-3xl">
        {project.name}
      </h2>
      <ProjectDetails project={project} onEdit={onEdit} onDelete={onDelete} variant="panel" />
    </motion.aside>
  )
}
