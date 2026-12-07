import { STATUS_LABEL } from '../../utils/format'
import { STAGE_STATUS } from '../../types'

/** Coloured pill showing a stage's status (current one gently pulses). */
export default function StatusBadge({ status }) {
  const styles = {
    completed: 'border-emerald-300/30 bg-emerald-300/10 text-emerald-200',
    current: 'border-accent-soft/50 bg-accent/25 text-ink',
    future: 'border-dashed border-accent-soft/50 bg-transparent text-accent-soft',
  }
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${styles[status]}`}>
      {status === STAGE_STATUS.CURRENT && (
        <span className="relative flex h-2 w-2" aria-hidden="true">
          <span className="animate-pulse-ring absolute inset-0 rounded-full bg-accent-soft" />
          <span className="relative h-2 w-2 rounded-full bg-accent-soft" />
        </span>
      )}
      {STATUS_LABEL[status]}
    </span>
  )
}
