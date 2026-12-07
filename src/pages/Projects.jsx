import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { useSiteData } from '../store/SiteDataContext'
import { useAuth } from '../store/AuthContext'
import { useToast } from '../store/ToastContext'
import { plural } from '../lib/format'
import { hasWebGL, prefersReducedMotion } from '../lib/webgl'
import { usePageMeta } from '../lib/usePageMeta'
import { ProjectVortex } from '../three/ProjectVortex'
import Modal from '../components/Modal'
import ConfirmDialog from '../components/ConfirmDialog'
import ProjectForm from '../components/forms/ProjectForm'
import Footer from '../components/Footer'
import {
  IconClose,
  IconEdit,
  IconExternal,
  IconList,
  IconMinus,
  IconPlanet,
  IconPlus,
  IconReset,
  IconTrash,
} from '../components/Icons'

function ViewToggle({ view, setView }) {
  return (
    <div className="flex rounded-full border border-accent-soft/20 bg-space-950/50 p-1" role="group" aria-label="View">
      {[
        ['vortex', 'Vortex', IconPlanet],
        ['list', 'List', IconList],
      ].map(([v, label, Icon]) => (
        <button
          key={v}
          type="button"
          aria-pressed={view === v}
          onClick={() => setView(v)}
          className={`flex min-h-9 items-center gap-1.5 rounded-full px-3 text-sm font-medium transition-colors ${
            view === v ? 'bg-amber-400/25 text-ink' : 'text-mist hover:text-ink'
          }`}
        >
          <Icon className="h-4 w-4" />
          {label}
        </button>
      ))}
    </div>
  )
}

function EmptyState({ onAdd }) {
  const { editing } = useAuth()
  return (
    <div className="glass mx-auto max-w-md rounded-[2rem] p-8 text-center">
      <IconPlanet className="mx-auto h-10 w-10 text-amber-300" />
      <h2 className="mt-4 font-display text-2xl font-semibold">{editing ? 'Add your first project' : 'No projects yet'}</h2>
      <p className="mt-2 text-mist">
        {editing ? 'Each project becomes a glowing node inside the core.' : 'Projects are still in the making. Check back soon.'}
      </p>
      {editing && (
        <button type="button" className="btn btn-primary mt-6" onClick={onAdd}>
          <IconPlus className="h-4 w-4" />
          Add your first project
        </button>
      )}
    </div>
  )
}

/** Slide-in details panel on the left of the vortex (the scene stays interactive beside it). */
function ProjectPanel({ project, onClose, onEdit, onDelete }) {
  const { editing } = useAuth()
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
      {project.description ? (
        <p className="mt-4 whitespace-pre-line leading-relaxed text-mist">{project.description}</p>
      ) : (
        <p className="mt-4 text-haze">No description yet.</p>
      )}
      {project.link && (
        <a href={project.link} target="_blank" rel="noopener noreferrer" className="btn btn-primary mt-6">
          View project
          <IconExternal className="h-4 w-4" />
        </a>
      )}
      {editing && (
        <div className="mt-5 flex flex-wrap gap-2 border-t border-white/10 pt-4">
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => onEdit(project)}>
            <IconEdit className="h-4 w-4" />
            Edit
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => onDelete(project)}>
            <IconTrash className="h-4 w-4" />
            Delete
          </button>
        </div>
      )}
    </motion.aside>
  )
}

function VortexView({ projects, paused, onSelect, header, empty, panel }) {
  const containerRef = useRef(null)
  const labelsRef = useRef(null)
  const sceneRef = useRef(null)
  const selectRef = useRef(onSelect)
  selectRef.current = onSelect

  useEffect(() => {
    const s = new ProjectVortex(containerRef.current, labelsRef.current, {
      onSelect: (id) => selectRef.current(id),
      reducedMotion: prefersReducedMotion(),
    })
    sceneRef.current = s
    return () => {
      s.dispose()
      sceneRef.current = null
    }
  }, [])

  useEffect(() => {
    sceneRef.current?.setProjects(projects)
  }, [projects])

  useEffect(() => {
    sceneRef.current?.setPaused(paused)
  }, [paused])

  return (
    <section className="relative h-[calc(100dvh-var(--nav-h))] overflow-hidden" aria-label="Projects vortex">
      <div ref={containerRef} className="absolute inset-0" />
      <div ref={labelsRef} className="pointer-events-none absolute inset-0" role="group" aria-label="Projects in the core" />

      <div
        className="pointer-events-none absolute inset-0"
        style={{ background: 'radial-gradient(ellipse at center, transparent 55%, rgb(4 3 2 / 0.8) 100%)' }}
        aria-hidden="true"
      />

      <div className="pointer-events-none absolute inset-x-0 top-0 p-3 sm:p-6">
        <div className="glass pointer-events-auto max-w-xl rounded-3xl p-4 sm:p-6">{header}</div>
      </div>

      {empty && <div className="absolute inset-0 flex items-center justify-center p-4">{empty}</div>}

      <AnimatePresence mode="wait">{panel}</AnimatePresence>

      <div className="absolute bottom-4 right-4 flex flex-col gap-2 sm:bottom-6 sm:right-6">
        <button type="button" className="icon-btn glass" onClick={() => sceneRef.current?.zoom(0.7)} aria-label="Zoom in">
          <IconPlus />
        </button>
        <button type="button" className="icon-btn glass" onClick={() => sceneRef.current?.zoom(1.4)} aria-label="Zoom out">
          <IconMinus />
        </button>
        <button type="button" className="icon-btn glass" onClick={() => sceneRef.current?.resetView()} aria-label="Reset view">
          <IconReset />
        </button>
      </div>

      <p className="pointer-events-none absolute bottom-5 left-1/2 hidden -translate-x-1/2 rounded-full border border-amber-200/15 bg-black/60 px-4 py-2 text-xs text-mist backdrop-blur sm:block">
        Drag to orbit · Scroll to zoom · Right-drag to pan · Click a node in the core to open a project
      </p>
      <p className="pointer-events-none absolute bottom-5 left-4 rounded-full border border-amber-200/15 bg-black/60 px-3 py-2 text-xs text-mist backdrop-blur sm:hidden">
        Drag · Pinch · Tap a node
      </p>
    </section>
  )
}

function ProjectCard({ project, onOpen, onEdit, onDelete, index }) {
  const { editing } = useAuth()
  return (
    <motion.li
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.4, delay: (index % 3) * 0.05 }}
      className="relative"
    >
      <button
        type="button"
        onClick={onOpen}
        className="glass group flex h-full w-full flex-col gap-3 rounded-3xl p-6 text-left transition-all duration-300 hover:-translate-y-1 hover:border-amber-200/40"
      >
        <span
          className="h-3 w-3 rounded-full bg-amber-300 shadow-[0_0_16px_4px_rgb(255_162_74/0.7)]"
          aria-hidden="true"
        />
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
    </motion.li>
  )
}

export default function Projects() {
  const { data, deleteProject } = useSiteData()
  const { editing } = useAuth()
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const webgl = useMemo(() => hasWebGL(), [])
  const view = !webgl ? 'list' : params.get('view') === 'list' ? 'list' : 'vortex'
  const setView = (v) => setParams(v === 'vortex' ? {} : { view: v }, { replace: true })

  const [openId, setOpenId] = useState(null)
  const [form, setForm] = useState({ open: false, project: null })
  const [toDelete, setToDelete] = useState(null)

  usePageMeta('Projects', 'Projects Wei Xin has built, glowing inside a vortex of light: drag, zoom and click a node to explore.')

  const projects = data.projects
  const open = projects.find((p) => p.id === openId) || null
  const closePanel = useCallback(() => setOpenId(null), [])
  const openAdd = () => setForm({ open: true, project: null })
  const openEdit = (project) => setForm({ open: true, project })

  const confirmDelete = async () => {
    try {
      await deleteProject(toDelete.id)
      toast.success('Project deleted.')
    } catch (err) {
      toast.error(err.message)
      throw err
    }
  }

  const empty = projects.length === 0 ? <EmptyState onAdd={openAdd} /> : null

  const header = (
    <>
      <p className="eyebrow !text-amber-200">Projects</p>
      <h1
        className={`mt-2 font-display font-semibold text-ink ${view === 'vortex' ? 'text-2xl sm:text-4xl' : 'text-4xl sm:text-5xl'}`}
      >
        <span className="bg-gradient-to-b from-white via-amber-100 to-amber-400 bg-clip-text text-transparent">
          Things I've built
        </span>
      </h1>
      <p className="mt-1 text-sm text-mist sm:mt-2 sm:text-base">{plural(projects.length, 'project')}</p>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {webgl && <ViewToggle view={view} setView={setView} />}
        {editing && projects.length > 0 && (
          <button type="button" className="btn btn-primary btn-sm min-h-11" onClick={openAdd}>
            <IconPlus className="h-4 w-4" />
            Add project
          </button>
        )}
      </div>
    </>
  )

  return (
    <>
      {view === 'vortex' ? (
        <VortexView
          projects={projects}
          paused={!!open || form.open}
          onSelect={setOpenId}
          header={header}
          empty={empty}
          panel={
            open && (
              <ProjectPanel
                key={open.id}
                project={open}
                onClose={closePanel}
                onEdit={(p) => {
                  setOpenId(null)
                  openEdit(p)
                }}
                onDelete={(p) => {
                  setOpenId(null)
                  setToDelete(p)
                }}
              />
            )
          }
        />
      ) : (
        <>
          <div className="mx-auto max-w-[1200px] px-4 pt-10 sm:px-6 sm:pt-14">
            {header}
            <div className="mt-10">
              {empty || (
                <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {projects.map((project, i) => (
                    <ProjectCard
                      key={project.id}
                      index={i}
                      project={project}
                      onOpen={() => setOpenId(project.id)}
                      onEdit={() => openEdit(project)}
                      onDelete={() => setToDelete(project)}
                    />
                  ))}
                </ul>
              )}
            </div>
          </div>
          <Footer />
        </>
      )}

      {/* Project details pop-up (List view only; the vortex uses the side panel) */}
      <Modal open={view === 'list' && !!open} onClose={closePanel} title={open?.name || ''}>
        {open && (
          <div className="flex flex-col gap-5">
            {open.description ? (
              <p className="whitespace-pre-line leading-relaxed text-mist">{open.description}</p>
            ) : (
              <p className="text-haze">No description yet.</p>
            )}
            <div className="flex flex-wrap gap-3">
              {open.link && (
                <a href={open.link} target="_blank" rel="noopener noreferrer" className="btn btn-primary">
                  View project
                  <IconExternal className="h-4 w-4" />
                </a>
              )}
              {editing && (
                <>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => {
                      setOpenId(null)
                      openEdit(open)
                    }}
                  >
                    <IconEdit className="h-4 w-4" />
                    Edit
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => {
                      setOpenId(null)
                      setToDelete(open)
                    }}
                  >
                    <IconTrash className="h-4 w-4" />
                    Delete
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </Modal>

      <ProjectForm open={form.open} project={form.project} onClose={() => setForm({ open: false, project: null })} />
      <ConfirmDialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        onConfirm={confirmDelete}
        title="Delete project?"
        message={toDelete ? `"${toDelete.name}" will be removed from your projects. This can't be undone.` : ''}
      />
    </>
  )
}
