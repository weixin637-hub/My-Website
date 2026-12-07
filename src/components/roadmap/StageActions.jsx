import { IconChevronLeft, IconChevronRight, IconEdit, IconTrash } from '../Icons'

/** Owner-only controls for a stage (R-5, R-6, R-7). */
export default function StageActions({ stage, index, total, onEdit, onDelete, onMove, vertical = false }) {
  const prevLabel = vertical ? 'Move up' : 'Move earlier'
  const nextLabel = vertical ? 'Move down' : 'Move later'
  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => onEdit(stage)}>
        <IconEdit className="h-4 w-4" />
        Edit
      </button>
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => onDelete(stage)}>
        <IconTrash className="h-4 w-4" />
        Delete
      </button>
      <button
        type="button"
        className="icon-btn h-9 w-9"
        onClick={() => onMove(stage.id, -1)}
        disabled={index === 0}
        aria-label={`${prevLabel}: ${stage.label}`}
        title={prevLabel}
      >
        <IconChevronLeft className={`h-4 w-4 ${vertical ? 'rotate-90' : ''}`} />
      </button>
      <button
        type="button"
        className="icon-btn h-9 w-9"
        onClick={() => onMove(stage.id, 1)}
        disabled={index === total - 1}
        aria-label={`${nextLabel}: ${stage.label}`}
        title={nextLabel}
      >
        <IconChevronRight className={`h-4 w-4 ${vertical ? 'rotate-90' : ''}`} />
      </button>
    </div>
  )
}
