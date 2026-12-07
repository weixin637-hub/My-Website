import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useSiteData } from '../store/SiteDataContext'
import { useAuth } from '../store/AuthContext'
import { useToast } from '../store/ToastContext'
import { plural } from '../lib/format'
import { hasWebGL } from '../lib/webgl'
import { usePageMeta } from '../lib/usePageMeta'
import StageForm from '../components/forms/StageForm'
import ConfirmDialog from '../components/ConfirmDialog'
import ViewToggle from '../components/ui/ViewToggle'
import EmptyState from '../components/ui/EmptyState'
import JourneyView from '../components/roadmap/JourneyView'
import TimelineView from '../components/roadmap/TimelineView'
import { IconList, IconPlanet, IconPlus } from '../components/Icons'

const VIEW_OPTIONS = [
  { value: 'journey', label: 'Journey', icon: IconPlanet },
  { value: 'timeline', label: 'Timeline', icon: IconList },
]

export default function Roadmap() {
  const { data, deleteStage, moveStage } = useSiteData()
  const { editing } = useAuth()
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const webgl = useMemo(() => hasWebGL(), [])
  const view = !webgl ? 'timeline' : params.get('view') === 'timeline' ? 'timeline' : 'journey'
  const setView = (v) => setParams(v === 'journey' ? {} : { view: v }, { replace: true })

  const [form, setForm] = useState({ open: false, stage: null })
  const [toDelete, setToDelete] = useState(null)
  usePageMeta('Life Roadmap', "Travel planet by planet through Wei Xin's education journey, from primary school to future goals.")

  const stages = data.stages

  const onMove = async (id, dir) => {
    try {
      await moveStage(id, dir)
    } catch (err) {
      toast.error(err.message)
    }
  }

  // Errors are shown inside the confirm dialog, which stays open so you can retry.
  const confirmDelete = async () => {
    await deleteStage(toDelete.id)
    toast.success('Stage deleted.')
  }

  const openAdd = () => setForm({ open: true, stage: null })
  const actions = {
    editing,
    onEdit: (stage) => setForm({ open: true, stage }),
    onDelete: setToDelete,
    onMove,
    empty: (
      <EmptyState
        icon={IconPlanet}
        title={editing ? 'Add your first stage' : 'Roadmap coming soon'}
        message={editing ? 'Every stage of your life becomes a planet on the journey.' : 'The planets are still forming. Check back soon.'}
        actionLabel={editing ? 'Add your first stage' : undefined}
        onAction={openAdd}
      />
    ),
  }

  const header = (
    <div className={view === 'journey' ? 'glass max-w-md rounded-3xl p-4 sm:p-5' : ''}>
      <p className="eyebrow">Life roadmap</p>
      <h1
        className={`text-gradient mt-2 font-display font-semibold ${
          view === 'journey' ? 'text-2xl sm:text-3xl' : 'text-4xl sm:text-5xl'
        }`}
      >
        My journey so far
      </h1>
      <p className="mt-1 text-sm text-mist">{plural(stages.length, 'stage')} · past, present and future</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {webgl && <ViewToggle options={VIEW_OPTIONS} value={view} onChange={setView} />}
        {editing && stages.length > 0 && (
          <button type="button" className="btn btn-primary btn-sm min-h-11" onClick={openAdd}>
            <IconPlus className="h-4 w-4" />
            Add stage
          </button>
        )}
      </div>
    </div>
  )

  const modalOpen = form.open || !!toDelete

  return (
    <>
      {view === 'journey' ? (
        <JourneyView stages={stages} header={header} actions={actions} modalOpen={modalOpen} />
      ) : (
        <TimelineView stages={stages} header={header} actions={actions} />
      )}
      <StageForm open={form.open} stage={form.stage} onClose={() => setForm({ open: false, stage: null })} />
      <ConfirmDialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        onConfirm={confirmDelete}
        title="Delete stage?"
        message={toDelete ? `"${toDelete.label}" (${toDelete.school}) will be removed from your roadmap. This can't be undone.` : ''}
      />
    </>
  )
}
