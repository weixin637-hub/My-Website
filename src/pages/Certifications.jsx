import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useSiteData } from '../store/SiteDataContext'
import { useAuth } from '../store/AuthContext'
import { useToast } from '../store/ToastContext'
import { formatMonth, plural } from '../lib/format'
import { hasWebGL, prefersReducedMotion } from '../lib/webgl'
import { usePageMeta } from '../lib/usePageMeta'
import { CertGalaxy } from '../three/CertGalaxy'
import Modal from '../components/Modal'
import ConfirmDialog from '../components/ConfirmDialog'
import CertForm from '../components/forms/CertForm'
import Footer from '../components/Footer'
import {
  IconEdit,
  IconExternal,
  IconGalaxy,
  IconGrid,
  IconMinus,
  IconPlus,
  IconReset,
  IconTrash,
} from '../components/Icons'

function sortCerts(certs, sort) {
  const dir = sort === 'oldest' ? 1 : -1
  return [...certs].sort((a, b) => {
    if (!a.date && !b.date) return 0
    if (!a.date) return 1
    if (!b.date) return -1
    return a.date < b.date ? -dir : a.date > b.date ? dir : 0
  })
}

function Toolbar({ view, setView, sort, setSort, issuer, setIssuer, issuers, count, onAdd, compact }) {
  const { editing } = useAuth()
  return (
    <div className={`flex flex-wrap items-center gap-2 ${compact ? '' : 'sm:gap-3'}`}>
      <div className="flex rounded-full border border-accent-soft/20 bg-space-950/50 p-1" role="group" aria-label="View">
        {[
          ['galaxy', 'Galaxy', IconGalaxy],
          ['grid', 'Grid', IconGrid],
        ].map(([v, label, Icon]) => (
          <button
            key={v}
            type="button"
            aria-pressed={view === v}
            onClick={() => setView(v)}
            className={`flex min-h-9 items-center gap-1.5 rounded-full px-3 text-sm font-medium transition-colors ${
              view === v ? 'bg-accent/30 text-ink' : 'text-mist hover:text-ink'
            }`}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>
      <label className="sr-only" htmlFor="cert-sort">
        Sort
      </label>
      <select id="cert-sort" className="field min-h-11 w-auto py-1.5 text-sm" value={sort} onChange={(e) => setSort(e.target.value)}>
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
            className="field min-h-11 w-auto py-1.5 text-sm"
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
        <button type="button" className="btn btn-primary btn-sm min-h-11" onClick={onAdd}>
          <IconPlus className="h-4 w-4" />
          Add certificate
        </button>
      )}
    </div>
  )
}

function EmptyState({ onAdd }) {
  const { editing } = useAuth()
  return (
    <div className="glass mx-auto max-w-md rounded-[2rem] p-8 text-center">
      <IconGalaxy className="mx-auto h-10 w-10 text-accent-soft" />
      <h2 className="mt-4 font-display text-2xl font-semibold">{editing ? 'Add your first certificate' : 'No certifications yet'}</h2>
      <p className="mt-2 text-mist">
        {editing ? 'Each certificate becomes a new star in your galaxy.' : 'Check back soon. New stars are on the way.'}
      </p>
      {editing && (
        <button type="button" className="btn btn-primary mt-6" onClick={onAdd}>
          <IconPlus className="h-4 w-4" />
          Add your first certificate
        </button>
      )}
    </div>
  )
}

function GalaxyView({ certs, paused, onSelect, header, empty }) {
  const containerRef = useRef(null)
  const labelsRef = useRef(null)
  const galaxyRef = useRef(null)
  const selectRef = useRef(onSelect)
  selectRef.current = onSelect

  useEffect(() => {
    const g = new CertGalaxy(containerRef.current, labelsRef.current, {
      onSelect: (id) => selectRef.current(id),
      reducedMotion: prefersReducedMotion(),
    })
    galaxyRef.current = g
    return () => {
      g.dispose()
      galaxyRef.current = null
    }
  }, [])

  useEffect(() => {
    galaxyRef.current?.setCerts(certs)
  }, [certs])

  useEffect(() => {
    galaxyRef.current?.setPaused(paused)
  }, [paused])

  return (
    <section className="relative h-[calc(100dvh-var(--nav-h))] overflow-hidden" aria-label="Certificate galaxy">
      <div ref={containerRef} className="absolute inset-0" />
      <div ref={labelsRef} className="pointer-events-none absolute inset-0" aria-label="Certificates in the galaxy" role="group" />

      {/* Vignette so overlays stay readable */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{ background: 'radial-gradient(ellipse at center, transparent 55%, rgb(5 3 12 / 0.75) 100%)' }}
        aria-hidden="true"
      />

      <div className="pointer-events-none absolute inset-x-0 top-0 p-3 sm:p-6">
        <div className="glass pointer-events-auto max-w-xl rounded-3xl p-4 sm:p-6">{header}</div>
      </div>

      {empty && <div className="absolute inset-0 flex items-center justify-center p-4">{empty}</div>}

      <div className="absolute bottom-4 right-4 flex flex-col gap-2 sm:bottom-6 sm:right-6">
        <button type="button" className="icon-btn glass" onClick={() => galaxyRef.current?.zoom(0.7)} aria-label="Zoom in">
          <IconPlus />
        </button>
        <button type="button" className="icon-btn glass" onClick={() => galaxyRef.current?.zoom(1.4)} aria-label="Zoom out">
          <IconMinus />
        </button>
        <button type="button" className="icon-btn glass" onClick={() => galaxyRef.current?.resetView()} aria-label="Reset view">
          <IconReset />
        </button>
      </div>

      <p className="pointer-events-none absolute bottom-5 left-1/2 hidden -translate-x-1/2 rounded-full border border-accent-soft/15 bg-space-950/60 px-4 py-2 text-xs text-mist backdrop-blur sm:block">
        Drag to orbit · Scroll to zoom · Right-drag to pan · Click a star to open it
      </p>
      <p className="pointer-events-none absolute bottom-5 left-4 rounded-full border border-accent-soft/15 bg-space-950/60 px-3 py-2 text-xs text-mist backdrop-blur sm:hidden">
        Drag · Pinch · Tap a star
      </p>
    </section>
  )
}

function CertCard({ cert, onOpen, onEdit, onDelete, index }) {
  const { editing } = useAuth()
  return (
    <motion.li
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.4, delay: (index % 4) * 0.05 }}
      className="relative"
    >
      <button
        type="button"
        onClick={onOpen}
        className="glass group flex h-full w-full flex-col overflow-hidden rounded-3xl text-left transition-all duration-300 hover:-translate-y-1 hover:border-accent-soft/40 hover:shadow-[0_24px_60px_-24px_rgb(139_92_246/0.8)]"
      >
        <div className="aspect-[4/3] w-full overflow-hidden bg-space-950/80">
          <img
            src={cert.image}
            alt={cert.imageAlt || cert.name}
            loading="lazy"
            className="h-full w-full object-contain transition-transform duration-500 group-hover:scale-105"
          />
        </div>
        <div className="flex flex-1 flex-col gap-1 p-5">
          <h3 className="font-display text-lg font-semibold text-ink">{cert.name}</h3>
          <p className="text-sm text-haze">{[cert.issuer, formatMonth(cert.date)].filter(Boolean).join(' · ')}</p>
        </div>
      </button>
      {editing && (
        <div className="absolute right-3 top-3 flex gap-2">
          <button type="button" className="icon-btn glass-strong h-10 w-10" onClick={onEdit} aria-label={`Edit ${cert.name}`}>
            <IconEdit className="h-4 w-4" />
          </button>
          <button type="button" className="icon-btn glass-strong h-10 w-10" onClick={onDelete} aria-label={`Delete ${cert.name}`}>
            <IconTrash className="h-4 w-4" />
          </button>
        </div>
      )}
    </motion.li>
  )
}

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
    return sortCerts(filtered, sort)
  }, [data.certs, issuer, sort])

  useEffect(() => {
    if (issuer !== 'all' && !issuers.includes(issuer)) setIssuer('all')
  }, [issuers, issuer])

  const open = data.certs.find((c) => c.id === openId) || null
  const openAdd = () => setForm({ open: true, cert: null })
  const openEdit = (cert) => setForm({ open: true, cert })

  const confirmDelete = async () => {
    try {
      await deleteCert(toDelete.id)
      toast.success('Certificate deleted.')
      if (openId === toDelete.id) setOpenId(null)
    } catch (err) {
      toast.error(err.message)
      throw err
    }
  }

  const empty = data.certs.length === 0 ? <EmptyState onAdd={openAdd} /> : null

  const header = (
    <>
      <p className="eyebrow">Certifications</p>
      <h1 className="mt-2 font-display text-2xl font-semibold text-ink sm:text-4xl">
        <span className="text-gradient">A galaxy of milestones</span>
      </h1>
      <p className="mt-1 text-sm text-mist sm:mt-2 sm:text-base">
        {plural(data.certs.length, 'certification')}
        {issuer !== 'all' && ` · showing ${list.length} from ${issuer}`}
      </p>
      <div className="mt-4">
        <Toolbar
          view={view}
          setView={setView}
          sort={sort}
          setSort={setSort}
          issuer={issuer}
          setIssuer={setIssuer}
          issuers={issuers}
          count={data.certs.length}
          onAdd={openAdd}
          compact
        />
      </div>
    </>
  )

  return (
    <>
      {view === 'galaxy' ? (
        <GalaxyView certs={list} paused={!!open || form.open} onSelect={setOpenId} header={header} empty={empty} />
      ) : (
        <>
          <div className="mx-auto max-w-[1200px] px-4 pt-10 sm:px-6 sm:pt-14">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <p className="eyebrow">Certifications</p>
                <h1 className="text-gradient mt-3 font-display text-4xl font-semibold sm:text-5xl">A galaxy of milestones</h1>
                <p className="mt-3 text-mist">
                  {plural(data.certs.length, 'certification')}
                  {issuer !== 'all' && ` · showing ${list.length} from ${issuer}`}
                </p>
              </div>
              <Toolbar
                view={view}
                setView={setView}
                sort={sort}
                setSort={setSort}
                issuer={issuer}
                setIssuer={setIssuer}
                issuers={issuers}
                count={data.certs.length}
                onAdd={openAdd}
              />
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

      {/* Lightbox (C-2) */}
      <Modal open={!!open} onClose={() => setOpenId(null)} title={open?.name || ''} size="lg">
        {open && (
          <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
            <div className="overflow-hidden rounded-2xl border border-accent-soft/15 bg-space-950">
              <img src={open.image} alt={open.imageAlt || open.name} className="max-h-[60dvh] w-full object-contain" />
            </div>
            <div className="flex flex-col gap-4">
              <dl className="grid gap-3 text-sm">
                {open.issuer && (
                  <div>
                    <dt className="text-haze">Issued by</dt>
                    <dd className="font-medium text-ink">{open.issuer}</dd>
                  </div>
                )}
                {open.date && (
                  <div>
                    <dt className="text-haze">Obtained</dt>
                    <dd className="font-medium text-ink">{formatMonth(open.date)}</dd>
                  </div>
                )}
              </dl>
              {open.description && <p className="leading-relaxed text-mist">{open.description}</p>}
              <div className="mt-auto flex flex-wrap gap-3">
                {open.link && (
                  <a href={open.link} target="_blank" rel="noopener noreferrer" className="btn btn-primary">
                    Verify
                    <IconExternal className="h-4 w-4" />
                  </a>
                )}
                {editing && (
                  <>
                    <button
                      type="button"
                      className="btn btn-ghost"
                      onClick={() => {
                        setOpenId(null)
                        openEdit(open)
                      }}
                    >
                      <IconEdit className="h-4 w-4" />
                      Edit
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost"
                      onClick={() => {
                        setOpenId(null)
                        setToDelete(open)
                      }}
                    >
                      <IconTrash className="h-4 w-4" />
                      Delete
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </Modal>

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
