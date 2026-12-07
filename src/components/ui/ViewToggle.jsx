/**
 * Pill-shaped switch between two (or more) views of a page,
 * e.g. Galaxy / Grid, Vortex / List, Journey / Timeline.
 *
 * @param {object} props
 * @param {{ value: string, label: string, icon: (p: { className?: string }) => any }[]} props.options
 * @param {string} props.value             Currently selected view.
 * @param {(value: string) => void} props.onChange
 * @param {string} [props.activeClassName] Colours for the selected option.
 */
export default function ViewToggle({ options, value, onChange, activeClassName = 'bg-accent/30 text-ink' }) {
  return (
    <div className="flex rounded-full border border-accent-soft/20 bg-space-950/50 p-1" role="group" aria-label="View">
      {options.map(({ value: v, label, icon: Icon }) => (
        <button
          key={v}
          type="button"
          aria-pressed={value === v}
          onClick={() => onChange(v)}
          className={`flex min-h-9 items-center gap-1.5 rounded-full px-3 text-sm font-medium transition-colors ${
            value === v ? activeClassName : 'text-mist hover:text-ink'
          }`}
        >
          <Icon className="h-4 w-4" />
          {label}
        </button>
      ))}
    </div>
  )
}
