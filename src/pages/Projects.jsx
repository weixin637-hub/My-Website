import { useCallback, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AnimatePresence } from 'framer-motion'
import { useSiteData } from '../store/SiteDataContext'
import { useAuth } from '../store/AuthContext'
import { plural } from '../utils/format'
import { hasWebGL } from '../utils/webgl'
import { usePageMeta } from '../hooks/usePageMeta'
import { ProjectVortex } from '../three/ProjectVortex'
import OrbitSceneView from '../components/scene/OrbitSceneView'
import ViewToggle from '../components/ui/ViewToggle'
import EmptyState from '../components/ui/EmptyState'
import ProjectPanel from '../components/projects/ProjectPanel'
import ProjectCard from '../components/projects/ProjectCard'
import ProjectDetails from '../components/projects/ProjectDetails'
import Modal from '../components/Modal'
import ConfirmDialog from '../components/ConfirmDialog'
import { useConfirmDelete } from '../hooks/useConfirmDelete'
import ProjectForm from '../components/forms/ProjectForm'
import Footer from '../components/Footer'
import { IconList, IconPlanet, IconPlus } from '../components/Icons'

const VIEW_OPTIONS = [
  { value: 'vortex', label: 'Vortex', icon: IconPlanet },
  { value: 'list', label: 'List', icon: IconList },
]

export default function Projects() {
  const { data, deleteProject } = useSiteData()
  const { editing } = useAuth()
  const [params, setParams] = useSearchParams()
  const webgl = useMemo(() => hasWebGL(), [])
  const view = !webgl ? 'list' : params.get('view') === 'list' ? 'list' : 'vortex'
  const setView = (v) => setParams(v === 'vortex' ? {} : { view: v }, { replace: true })

  const [openId, setOpenId] = useState(null)
  const [form, setForm] = useState({ open: false, project: null })
  const { target: toDelete, ask: setToDelete, dialog: deleteDialog } = useConfirmDelete(deleteProject, 'Project deleted.')

  usePageMeta('Projects', 'Projects Wei Xin has built, glowing inside a vortex of light: drag, zoom and click a node to explore.')

  const projects = data.projects
  const open = projects.find((p) => p.id === openId) || null
  const closePanel = useCallback(() => setOpenId(null), [])
  const openAdd = () => setForm({ open: true, project: null })
  const openEdit = (project) => setForm({ open: true, project })
  // Opening the edit form or delete dialog closes the details first.
  const editFromDetails = (project) => {
    setOpenId(null)
    openEdit(project)
  }
  const deleteFromDetails = (project) => {
    setOpenId(null)
    setToDelete(project)
  }

  // Errors are shown inside the confirm dialog, which stays open so you can retry.
  const empty =
    projects.length === 0 ? (
      <EmptyState
        icon={IconPlanet}
        iconClassName="text-amber-300"
        title={editing ? 'Add your first project' : 'No projects yet'}
        message={editing ? 'Each project becomes a glowing node inside the core.' : 'Projects are still in the making. Check back soon.'}
        actionLabel={editing ? 'Add your first project' : undefined}
        onAction={openAdd}
      />
    ) : null

  const headerControls = (
    <>
      {webgl && (
        <ViewToggle
          options={VIEW_OPTIONS}
          value={view}
          onChange={setView}
          activeClassName="bg-amber-400/25 text-ink"
          compact={view === 'vortex'}
        />
      )}
      {editing && projects.length > 0 && (
        <button type="button" className="btn btn-primary btn-sm min-h-11" onClick={openAdd}>
          <IconPlus className="h-4 w-4" />
          Add project
        </button>
      )}
    </>
  )

  const header = (
    <>
      <p className="eyebrow !text-amber-200">Projects</p>
      <h1
        className={`${view === 'vortex' ? 'mt-1 lg:mt-2' : 'mt-2'} font-display font-semibold text-ink ${view === 'vortex' ? 'text-xl lg:text-4xl' : 'text-4xl sm:text-5xl'}`}
      >
        <span className="bg-gradient-to-b from-white via-amber-100 to-amber-400 bg-clip-text text-transparent">
          Things I've built
        </span>
      </h1>
      <p className={view === 'vortex' ? 'mt-0.5 text-xs text-mist lg:mt-2 lg:text-base' : 'mt-1 text-sm text-mist sm:mt-2 sm:text-base'}>
        {plural(projects.length, 'project')}
      </p>
      <div className={`flex flex-wrap items-center gap-2 ${view === 'vortex' ? 'mt-2.5 lg:mt-4' : 'mt-4'}`}>
        {headerControls}
      </div>
    </>
  )

  return (
    <>
      {view === 'vortex' ? (
        <OrbitSceneView
          SceneClass={ProjectVortex}
          items={projects}
          paused={!!open || form.open}
          onSelect={setOpenId}
          ariaLabel="Projects vortex"
          labelsLabel="Projects in the core"
          vignetteRgb="4 3 2"
          vignetteAlpha={0.8}
          hint="Drag to orbit · Scroll to zoom · Right-drag to pan · Click a node in the core to open a project"
          mobileHint="Drag · Pinch · Tap a node"
          hintClassName="border-amber-200/15 bg-black/60"
          header={header}
          compact={{
            title: 'Projects',
            summary: plural(projects.length, 'project'),
            controls: <div className="flex flex-wrap items-center gap-2">{headerControls}</div>,
          }}
          empty={empty}
        >
          <AnimatePresence mode="wait">
            {open && (
              <ProjectPanel
                key={open.id}
                project={open}
                onClose={closePanel}
                onEdit={editFromDetails}
                onDelete={deleteFromDetails}
              />
            )}
          </AnimatePresence>
        </OrbitSceneView>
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
        {open && <ProjectDetails project={open} onEdit={editFromDetails} onDelete={deleteFromDetails} />}
      </Modal>

      <ProjectForm open={form.open} project={form.project} onClose={() => setForm({ open: false, project: null })} />
      <ConfirmDialog
        {...deleteDialog}
        title="Delete project?"
        message={toDelete ? `"${toDelete.name}" will be removed from your projects. This can't be undone.` : ''}
      />
    </>
  )
}
