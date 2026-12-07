import { IconPlus } from '../Icons'

/**
 * Friendly "nothing here yet" box. Pass `actionLabel` + `onAction` to show an
 * add button (the pages only do that for the signed-in owner in edit mode).
 *
 * @param {object} props
 * @param {(p: { className?: string }) => any} props.icon
 * @param {string} [props.iconClassName]
 * @param {string} props.title
 * @param {string} props.message
 * @param {string} [props.actionLabel]
 * @param {() => void} [props.onAction]
 */
export default function EmptyState({ icon: Icon, iconClassName = 'text-accent-soft', title, message, actionLabel, onAction }) {
  return (
    <div className="glass mx-auto max-w-md rounded-[2rem] p-8 text-center">
      <Icon className={`mx-auto h-10 w-10 ${iconClassName}`} />
      <h2 className="mt-4 font-display text-2xl font-semibold">{title}</h2>
      <p className="mt-2 text-mist">{message}</p>
      {actionLabel && onAction && (
        <button type="button" className="btn btn-primary mt-6" onClick={onAction}>
          <IconPlus className="h-4 w-4" />
          {actionLabel}
        </button>
      )}
    </div>
  )
}
