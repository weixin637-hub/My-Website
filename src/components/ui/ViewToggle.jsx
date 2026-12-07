/**
 * Pill-shaped switch between two (or more) views of a page,
 * e.g. Galaxy / Grid, Vortex / List, Journey / Timeline.
 *
 * @param {object} props
 * @param {{ value: string, label: string, icon: (p: { className?: string }) => any }[]} props.options
 * @param {string} props.value             Currently selected view.
 * @param {(value: string) => void} props.onChange
 * @param {string} [props.activeClassName] Colours for the selected option.
 * @param {boolean} [props.compact]        Smaller on phones and tablets (inside a scene header).
 */
export default function ViewToggle({ options, value, onChange, activeClassName = 'bg-accent/30 text-ink', compact = false }) {
  const size = compact ? 'min-h-8 px-2.5 text-xs lg:min-h-9 lg:px-3 lg:text-sm' : 'min-h-9 px-3 text-sm'
  return (
    <div className="flex rounded-full border border-accent-soft/20 bg-space-950/50 p-1" role="group" aria-label="View">
      {options.map(({ value: v, label, icon: Icon }) => (
        <button
          key={v}
          type="button"
          aria-pressed={value === v}
          onClick={() => onChange(v)}
          className={`flex items-center gap-1.5 rounded-full font-medium transition-colors ${size} ${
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
