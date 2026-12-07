import { useAuth } from '../../store/AuthContext'
import ViewToggle from '../ui/ViewToggle'
import { IconGalaxy, IconGrid, IconPlus } from '../Icons'

const VIEW_OPTIONS = [
  { value: 'galaxy', label: 'Galaxy', icon: IconGalaxy },
  { value: 'grid', label: 'Grid', icon: IconGrid },
]

/** View switch, sort and issuer filter for the Certifications page (+ Add for the owner). */
export default function CertToolbar({ view, setView, sort, setSort, issuer, setIssuer, issuers, count, onAdd, compact }) {
  const { editing } = useAuth()
  // Inside the galaxy header the controls shrink on phones and tablets.
  const control = compact ? 'min-h-9 py-1 text-xs lg:min-h-11 lg:py-1.5 lg:text-sm' : 'min-h-11 py-1.5 text-sm'
  return (
    <div className={`flex flex-wrap items-center gap-2 ${compact ? '' : 'sm:gap-3'}`}>
      <ViewToggle options={VIEW_OPTIONS} value={view} onChange={setView} compact={compact} />
      <label className="sr-only" htmlFor="cert-sort">
        Sort
      </label>
      <select id="cert-sort" className={`field w-auto ${control}`} value={sort} onChange={(e) => setSort(e.target.value)}>
        <option value="newest">Newest first</option>
        <option value="oldest">Oldest first</option>
      </select>
      {issuers.length > 1 && (
        <>
          <label className="sr-only" htmlFor="cert-issuer">
            Filter by issuer
          </label>
          <select
            id="cert-issuer"
            className={`field w-auto ${control}`}
            value={issuer}
            onChange={(e) => setIssuer(e.target.value)}
          >
            <option value="all">All issuers</option>
            {issuers.map((i) => (
              <option key={i} value={i}>
                {i}
              </option>
            ))}
          </select>
        </>
      )}
      {editing && count > 0 && (
        <button type="button" className={`btn btn-primary btn-sm ${compact ? 'min-h-9 lg:min-h-11' : 'min-h-11'}`} onClick={onAdd}>
          <IconPlus className="h-4 w-4" />
          Add certificate
        </button>
      )}
    </div>
  )
}
