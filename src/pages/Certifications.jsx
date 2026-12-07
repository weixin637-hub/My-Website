import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useSiteData } from '../store/SiteDataContext'
import { useAuth } from '../store/AuthContext'
import { useToast } from '../store/ToastContext'
import { plural } from '../lib/format'
import { sortByDate } from '../lib/siteRules'
import { hasWebGL } from '../lib/webgl'
import { usePageMeta } from '../lib/usePageMeta'
import { CertGalaxy } from '../three/CertGalaxy'
import OrbitSceneView from '../components/scene/OrbitSceneView'
import EmptyState from '../components/ui/EmptyState'
import CertToolbar from '../components/certifications/CertToolbar'
import CertCard from '../components/certifications/CertCard'
import CertLightbox from '../components/certifications/CertLightbox'
import ConfirmDialog from '../components/ConfirmDialog'
import CertForm from '../components/forms/CertForm'
import Footer from '../components/Footer'
import { IconGalaxy } from '../components/Icons'

export default function Certifications() {
  const { data, deleteCert } = useSiteData()
  const { editing } = useAuth()
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const webgl = useMemo(() => hasWebGL(), [])
  const view = !webgl ? 'grid' : params.get('view') === 'grid' ? 'grid' : 'galaxy'
  const setView = (v) => setParams(v === 'galaxy' ? {} : { view: v }, { replace: true })

  const [sort, setSort] = useState('newest')
  const [issuer, setIssuer] = useState('all')
  const [openId, setOpenId] = useState(null)
  const [form, setForm] = useState({ open: false, cert: null })
  const [toDelete, setToDelete] = useState(null)

  usePageMeta('Certifications', 'A galaxy of the certificates Wei Xin has earned: drag, zoom and click a star to explore.')

  const issuers = useMemo(() => [...new Set(data.certs.map((c) => c.issuer).filter(Boolean))].sort(), [data.certs])
  const list = useMemo(() => {
    const filtered = issuer === 'all' ? data.certs : data.certs.filter((c) => c.issuer === issuer)
    return sortByDate(filtered, sort)
  }, [data.certs, issuer, sort])

  useEffect(() => {
    if (issuer !== 'all' && !issuers.includes(issuer)) setIssuer('all')
  }, [issuers, issuer])

  const open = data.certs.find((c) => c.id === openId) || null
  const openAdd = () => setForm({ open: true, cert: null })
  const openEdit = (cert) => setForm({ open: true, cert })

  // Errors are shown inside the confirm dialog, which stays open so you can retry.
  const confirmDelete = async () => {
    await deleteCert(toDelete.id)
    toast.success('Certificate deleted.')
    if (openId === toDelete.id) setOpenId(null)
  }

  const empty =
    data.certs.length === 0 ? (
      <EmptyState
        icon={IconGalaxy}
        title={editing ? 'Add your first certificate' : 'No certifications yet'}
        message={editing ? 'Each certificate becomes a new star in your galaxy.' : 'Check back soon. New stars are on the way.'}
        actionLabel={editing ? 'Add your first certificate' : undefined}
        onAction={openAdd}
      />
    ) : null

  const toolbarProps = { view, setView, sort, setSort, issuer, setIssuer, issuers, count: data.certs.length, onAdd: openAdd }
  const countLine = (
    <>
      {plural(data.certs.length, 'certification')}
      {issuer !== 'all' && ` · showing ${list.length} from ${issuer}`}
    </>
  )

  return (
    <>
      {view === 'galaxy' ? (
        <OrbitSceneView
          SceneClass={CertGalaxy}
          items={list}
          paused={!!open || form.open}
          onSelect={setOpenId}
          ariaLabel="Certificate galaxy"
          labelsLabel="Certificates in the galaxy"
          vignetteRgb="5 3 12"
          hint="Drag to orbit · Scroll to zoom · Right-drag to pan · Click a star to open it"
          mobileHint="Drag · Pinch · Tap a star"
          empty={empty}
          header={
            <>
              <p className="eyebrow">Certifications</p>
              <h1 className="mt-2 font-display text-2xl font-semibold text-ink sm:text-4xl">
                <span className="text-gradient">A galaxy of milestones</span>
              </h1>
              <p className="mt-1 text-sm text-mist sm:mt-2 sm:text-base">{countLine}</p>
              <div className="mt-4">
                <CertToolbar {...toolbarProps} compact />
              </div>
            </>
          }
        />
      ) : (
        <>
          <div className="mx-auto max-w-[1200px] px-4 pt-10 sm:px-6 sm:pt-14">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <p className="eyebrow">Certifications</p>
                <h1 className="text-gradient mt-3 font-display text-4xl font-semibold sm:text-5xl">A galaxy of milestones</h1>
                <p className="mt-3 text-mist">{countLine}</p>
              </div>
              <CertToolbar {...toolbarProps} />
            </div>
            <div className="mt-10">
              {empty || (
                <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {list.map((cert, i) => (
                    <CertCard
                      key={cert.id}
                      index={i}
                      cert={cert}
                      onOpen={() => setOpenId(cert.id)}
                      onEdit={() => openEdit(cert)}
                      onDelete={() => setToDelete(cert)}
                    />
                  ))}
                </ul>
              )}
            </div>
          </div>
          <Footer />
        </>
      )}

      <CertLightbox
        cert={open}
        onClose={() => setOpenId(null)}
        onEdit={(cert) => {
          setOpenId(null)
          openEdit(cert)
        }}
        onDelete={(cert) => {
          setOpenId(null)
          setToDelete(cert)
        }}
      />

      <CertForm open={form.open} cert={form.cert} onClose={() => setForm({ open: false, cert: null })} />
      <ConfirmDialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        onConfirm={confirmDelete}
        title="Delete certificate?"
        message={toDelete ? `"${toDelete.name}" will be removed from your galaxy. This can't be undone.` : ''}
      />
    </>
  )
}
