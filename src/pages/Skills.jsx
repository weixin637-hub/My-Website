import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useSiteData } from '../store/SiteDataContext'
import { useAuth } from '../store/AuthContext'
import { useToast } from '../store/ToastContext'
import { plural } from '../utils/format'
import { hasWebGL } from '../utils/webgl'
import { usePageMeta } from '../hooks/usePageMeta'
import { useMediaQuery } from '../hooks/useMediaQuery'
import { useConfirmDelete } from '../hooks/useConfirmDelete'
import { categoryName, skillCategories } from '../data/skillColors'
import { GoldenGalaxy } from '../three/GoldenGalaxy'
import OrbitSceneView from '../components/scene/OrbitSceneView'
import ViewToggle from '../components/ui/ViewToggle'
import ResumeActions, { NEW_TAB_PDF_QUERY } from '../components/skills/ResumeActions'
import ResumeViewer from '../components/skills/ResumeViewer'
import SkillList from '../components/skills/SkillList'
import SkillForm from '../components/forms/SkillForm'
import ConfirmDialog from '../components/ConfirmDialog'
import Footer from '../components/Footer'
import { IconList, IconPlus, IconStar } from '../components/Icons'

const VIEW_OPTIONS = [
  { value: 'galaxy', label: 'Supernova', icon: IconStar },
  { value: 'list', label: 'List', icon: IconList },
]

/** "Wei Xin" -> "Wei-Xin-Resume.pdf" */
const resumeFileName = (name) => `${name.trim().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'My'}-Resume.pdf`

export default function Skills() {
  const { data, deleteSkill, setResume, removeResume } = useSiteData()
  const { editing } = useAuth()
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const webgl = useMemo(() => hasWebGL(), [])
  const view = !webgl ? 'list' : params.get('view') === 'list' ? 'list' : 'galaxy'
  const setView = (v) => setParams(v === 'galaxy' ? {} : { view: v }, { replace: true })

  const skills = data.skills
  const resume = data.profile.resume
  const fileName = resumeFileName(data.profile.name)
  const { categories, colorOf } = useMemo(() => skillCategories(skills), [skills])

  const [filter, setFilter] = useState(/** @type {string | null} */ (null))
  const [form, setForm] = useState({ open: false, skill: null })
  const [viewing, setViewing] = useState(false)
  const [resumeBusy, setResumeBusy] = useState(false)
  const [confirmRemove, setConfirmRemove] = useState(false)
  const { target: toDelete, ask: askDelete, dialog: deleteDialog } = useConfirmDelete(deleteSkill, 'Skill deleted.')

  const newTab = useMediaQuery(NEW_TAB_PDF_QUERY)
  const sceneRef = useRef(null)
  const fileRef = useRef(/** @type {HTMLInputElement | null} */ (null))
  // The scene calls this when the resume node is clicked (kept current with a ref,
  // because the scene is created once).
  const resumeClickRef = useRef(() => {})
  const sceneStateRef = useRef({ resume: { show: false }, filter: null })
  const sceneOptions = useMemo(
    () => ({ onResume: () => resumeClickRef.current(), getState: () => sceneStateRef.current }),
    [],
  )

  usePageMeta('Skills', "Wei Xin's skills, floating around a golden galaxy, with the resume at its heart to view or download.")

  // A filter for a category that no longer exists (deleted or renamed) is dropped.
  const activeFilter = filter !== null && categories.includes(filter) ? filter : null
  useEffect(() => {
    sceneRef.current?.setFilter(activeFilter)
  }, [activeFilter, skills, view])

  const openAdd = () => setForm({ open: true, skill: null })
  const openEdit = (skill) => setForm({ open: true, skill })
  const closeForm = () => setForm({ open: false, skill: null })
  const deleteFromForm = (skill) => {
    closeForm()
    askDelete(skill)
  }

  // Clicking a skill in the galaxy: the owner edits it; visitors see its whole category.
  const onSelect = useCallback(
    (id) => {
      const skill = skills.find((s) => s.id === id)
      if (!skill) return
      if (editing) setForm({ open: true, skill })
      else setFilter((f) => (f === skill.category.trim() ? null : skill.category.trim()))
    },
    [skills, editing],
  )

  const upload = async (file) => {
    setResumeBusy(true)
    try {
      await setResume(file)
      toast.success(resume ? 'Resume replaced.' : 'Resume uploaded to the heart of the galaxy.')
    } catch (err) {
      toast.error(err.message)
    } finally {
      setResumeBusy(false)
    }
  }

  const pickFile = () => fileRef.current?.click()
  resumeClickRef.current = () => {
    if (resume) {
      if (newTab) window.open(resume, '_blank', 'noopener,noreferrer')
      else setViewing(true)
    } else if (editing && !resumeBusy) {
      pickFile()
    }
  }

  // What the node in the globe says: open the resume, upload one (owner), or "coming soon".
  const resumeNode = useMemo(() => {
    if (resume) {
      return {
        show: true,
        title: 'My Resume',
        subtitle: newTab ? 'Tap to open the PDF' : 'View · Download',
        ariaLabel: 'Open my resume (PDF)',
      }
    }
    if (editing) {
      return {
        show: true,
        title: resumeBusy ? 'Uploading…' : 'Upload resume',
        subtitle: 'PDF, max 10 MB',
        ariaLabel: 'Upload your resume (PDF)',
        disabled: resumeBusy,
      }
    }
    return { show: true, title: 'Resume coming soon', ariaLabel: 'Resume coming soon', disabled: true }
  }, [resume, editing, resumeBusy, newTab])
  // A new scene reads this when it's created; an existing one is told about changes.
  sceneStateRef.current = { resume: resumeNode, filter: activeFilter }
  useEffect(() => {
    sceneRef.current?.setResume(resumeNode)
  }, [resumeNode, view])

  const resumeActions = (visitor) => (
    <ResumeActions
      url={resume}
      fileName={fileName}
      visitor={visitor}
      owner={editing}
      busy={resumeBusy}
      onView={() => setViewing(true)}
      onPick={pickFile}
      onRemove={() => setConfirmRemove(true)}
      size={view === 'galaxy' ? 'min-h-9 lg:min-h-11 lg:text-sm' : 'min-h-11 text-sm'}
    />
  )

  const summary = skills.length
    ? `${plural(skills.length, 'skill')}${categories.length > 1 ? ` · ${plural(categories.length, 'category', 'categories')}` : ''}`
    : editing
      ? 'No skills yet'
      : 'Skills coming soon'

  const controls = (
    <>
      {webgl && (
        <ViewToggle
          options={VIEW_OPTIONS}
          value={view}
          onChange={setView}
          activeClassName="bg-amber-400/25 text-ink"
          compact={view === 'galaxy'}
        />
      )}
      {view === 'galaxy' && categories.length > 1 && (
        <>
          <label className="sr-only" htmlFor="skill-filter">
            Highlight a category
          </label>
          <select
            id="skill-filter"
            className="field w-auto min-h-9 py-1 text-xs lg:min-h-11 lg:py-1.5 lg:text-sm"
            value={activeFilter ?? '__all'}
            onChange={(e) => setFilter(e.target.value === '__all' ? null : e.target.value)}
          >
            <option value="__all">All categories</option>
            {categories.map((c) => (
              <option key={c || '__none'} value={c}>
                {categoryName(c)}
              </option>
            ))}
          </select>
        </>
      )}
      {editing && (
        <button
          type="button"
          className={`btn btn-primary btn-sm ${view === 'galaxy' ? 'min-h-9 lg:min-h-11' : 'min-h-11'}`}
          onClick={openAdd}
        >
          <IconPlus className="h-4 w-4" />
          Add skill
        </button>
      )}
      {/* In the galaxy, visitors open the resume from its node; the owner manages it here. */}
      {editing && view === 'galaxy' && resumeActions(false)}
    </>
  )

  const header = (
    <>
      <p className="eyebrow !text-amber-200">Skills</p>
      <h1
        className={`${view === 'galaxy' ? 'mt-1 lg:mt-2' : 'mt-2'} font-display font-semibold text-ink ${view === 'galaxy' ? 'text-xl lg:text-4xl' : 'text-4xl sm:text-5xl'}`}
      >
        <span className="bg-gradient-to-b from-white via-amber-100 to-amber-400 bg-clip-text text-transparent">What I bring</span>
      </h1>
      <p className={view === 'galaxy' ? 'mt-0.5 text-xs text-mist lg:mt-2 lg:text-base' : 'mt-1 text-sm text-mist sm:mt-2 sm:text-base'}>
        {summary}
      </p>
      <div className={`flex flex-wrap items-center gap-2 ${view === 'galaxy' ? 'mt-2.5 lg:mt-4' : 'mt-4'}`}>{controls}</div>
    </>
  )

  const anyDialog = form.open || viewing || confirmRemove || toDelete !== null

  return (
    <>
      {view === 'galaxy' ? (
        <OrbitSceneView
          SceneClass={GoldenGalaxy}
          items={skills}
          paused={anyDialog}
          onSelect={onSelect}
          sceneOptions={sceneOptions}
          sceneRef={sceneRef}
          ariaLabel="Skills galaxy"
          labelsLabel="Skills orbiting the galaxy"
          vignetteRgb="4 2 1"
          vignetteAlpha={0.8}
          hint={
            editing
              ? 'Drag to orbit · Scroll to zoom · Click a skill to edit it · Upload your resume from the node in the globe'
              : 'Drag to orbit · Scroll to zoom · Click a skill to see its category · Click the node in the globe for my resume'
          }
          mobileHint="Drag · Pinch · Tap the resume"
          hintClassName="border-amber-200/15 bg-black/60"
          header={header}
          compact={{ title: 'Skills', summary, controls: <div className="flex flex-wrap items-center gap-2">{controls}</div> }}
        >
        </OrbitSceneView>
      ) : (
        <>
          <div className="mx-auto max-w-[1200px] px-4 pt-10 sm:px-6 sm:pt-14">
            {header}
            <section className="resume-panel mt-8 flex flex-wrap items-center justify-between gap-4 rounded-[2rem] px-6 py-6" aria-label="Resume">
              <div>
                <h2 className="font-display text-xl font-semibold text-amber-50">My Resume</h2>
                <p className="mt-1 text-sm text-mist">{resume ? 'View it here or download the PDF.' : editing ? 'Upload a PDF (max 10 MB).' : 'Coming soon.'}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">{resumeActions(true)}</div>
            </section>
            <div className="mt-8">
              {skills.length ? (
                <SkillList skills={skills} categories={categories} colorOf={colorOf} editing={editing} onEdit={openEdit} />
              ) : (
                <p className="glass rounded-3xl p-8 text-center text-mist">
                  {editing ? 'Add your first skill with the button above.' : 'Skills are on their way. Check back soon.'}
                </p>
              )}
            </div>
          </div>
          <Footer />
        </>
      )}

      <input
        ref={fileRef}
        type="file"
        accept="application/pdf,.pdf"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = '' // picking the same file again still triggers a change
          if (file) upload(file)
        }}
      />
      <ResumeViewer open={viewing} onClose={() => setViewing(false)} url={resume} fileName={fileName} />
      <SkillForm open={form.open} skill={form.skill} categories={categories} onClose={closeForm} onDelete={deleteFromForm} />
      <ConfirmDialog
        {...deleteDialog}
        title="Delete skill?"
        message={toDelete ? `"${toDelete.name}" will be removed from your skills. This can't be undone.` : ''}
      />
      <ConfirmDialog
        open={confirmRemove}
        onClose={() => setConfirmRemove(false)}
        onConfirm={async () => {
          setResumeBusy(true)
          try {
            await removeResume()
            toast.success('Resume removed.')
          } finally {
            setResumeBusy(false)
          }
        }}
        title="Remove your resume?"
        message="The PDF will be deleted and visitors won't be able to view or download it until you upload a new one."
        confirmLabel="Remove"
      />
    </>
  )
}
