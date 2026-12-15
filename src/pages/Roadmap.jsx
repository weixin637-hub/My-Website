import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useSiteData } from '../store/SiteDataContext'
import { useAuth } from '../store/AuthContext'
import { useToast } from '../store/ToastContext'
import { plural } from '../utils/format'
import { hasWebGL } from '../utils/webgl'
import { usePageMeta } from '../hooks/usePageMeta'
import StageForm from '../components/forms/StageForm'
import ConfirmDialog from '../components/ConfirmDialog'
import { useConfirmDelete } from '../hooks/useConfirmDelete'
import ViewToggle from '../components/ui/ViewToggle'
import EmptyState from '../components/ui/EmptyState'
import JourneyView from '../components/roadmap/JourneyView'
import TimelineView from '../components/roadmap/TimelineView'
import RealisticStarfield from '../components/RealisticStarfield'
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
  const { target: toDelete, ask: setToDelete, dialog: deleteDialog } = useConfirmDelete(deleteStage, 'Stage deleted.')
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

  const journey = view === 'journey'
  // In the journey view on a phone held sideways (short:), the header shrinks to
  // a one-line pill so the stage details and the planet get the room.
  const header = (
    <div
      className={
        journey
          ? 'glass max-w-md rounded-3xl p-4 sm:p-5 short:flex short:max-w-none short:items-center short:gap-2 short:rounded-full short:py-1 short:pl-4 short:pr-1'
          : ''
      }
    >
      <p className={`eyebrow ${journey ? 'short:hidden' : ''}`}>Life roadmap</p>
      <h1
        className={`text-gradient mt-2 font-display font-semibold ${
          journey ? 'text-2xl sm:text-3xl short:mt-0 short:truncate short:text-sm' : 'text-4xl sm:text-5xl'
        }`}
      >
        My journey so far
      </h1>
      <p className={`mt-1 text-sm text-mist ${journey ? 'short:hidden' : ''}`}>
        {plural(stages.length, 'stage')} · past, present and future
      </p>
      <div className={`mt-3 flex flex-wrap items-center gap-2 ${journey ? 'short:ml-auto short:mt-0 short:flex-nowrap' : ''}`}>
        {webgl && <ViewToggle options={VIEW_OPTIONS} value={view} onChange={setView} compact={journey} />}
        {editing && stages.length > 0 && (
          <button type="button" className={`btn btn-primary btn-sm min-h-11 ${journey ? 'short:min-h-8' : ''}`} onClick={openAdd}>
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
        <>
          <RealisticStarfield />
          <TimelineView stages={stages} header={header} actions={actions} />
        </>
      )}
      <StageForm open={form.open} stage={form.stage} onClose={() => setForm({ open: false, stage: null })} />
      <ConfirmDialog
        {...deleteDialog}
        title="Delete stage?"
        message={toDelete ? `"${toDelete.label}" (${toDelete.school}) will be removed from your roadmap. This can't be undone.` : ''}
      />
    </>
  )
}
