import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { useSiteData } from '../store/SiteDataContext'
import { useAuth } from '../store/AuthContext'
import { useToast } from '../store/ToastContext'
import { PALETTE, STATUS_LABEL, formatPeriod, plural } from '../lib/format'
import { sanitizeHtml } from '../lib/sanitize'
import { hasWebGL, prefersReducedMotion } from '../lib/webgl'
import { usePageMeta } from '../lib/usePageMeta'
import { PlanetJourney } from '../three/PlanetJourney'
import { GLOBE_THEMES } from '../three/globeShaders'
import StageForm from '../components/forms/StageForm'
import ConfirmDialog from '../components/ConfirmDialog'
import Footer from '../components/Footer'
import {
  IconArrowLeft,
  IconArrowRight,
  IconChevronLeft,
  IconChevronRight,
  IconEdit,
  IconList,
  IconMinus,
  IconPlanet,
  IconPlus,
  IconTrash,
} from '../components/Icons'

function StatusBadge({ status }) {
  const styles = {
    completed: 'border-emerald-300/30 bg-emerald-300/10 text-emerald-200',
    current: 'border-accent-soft/50 bg-accent/25 text-ink',
    future: 'border-dashed border-accent-soft/50 bg-transparent text-accent-soft',
  }
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${styles[status]}`}>
      {status === 'current' && (
        <span className="relative flex h-2 w-2" aria-hidden="true">
          <span className="animate-pulse-ring absolute inset-0 rounded-full bg-accent-soft" />
          <span className="relative h-2 w-2 rounded-full bg-accent-soft" />
        </span>
      )}
      {STATUS_LABEL[status]}
    </span>
  )
}

/** Owner-only controls for a stage (R-5, R-6, R-7). */
function StageActions({ stage, index, total, onEdit, onDelete, onMove, vertical = false }) {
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

/** Stage background that "melts" into the page (R-4), cross-fading between stages. */
function StageBackdrop({ stage, index }) {
  const color = GLOBE_THEMES[index % GLOBE_THEMES.length].mid
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden="true">
      <AnimatePresence>
        <motion.div
          key={stage ? `${stage.id}-${stage.image ? 'img' : 'neb'}` : 'none'}
          className="absolute inset-0"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.9, ease: 'easeInOut' }}
        >
          {stage?.image ? (
            <img src={stage.image} alt="" className="h-full w-full scale-105 object-cover opacity-40 blur-[3px]" />
          ) : (
            <div
              className="h-full w-full"
              style={{
                background: `radial-gradient(60% 55% at 70% 45%, ${color}33, transparent 70%), radial-gradient(40% 40% at 20% 80%, ${color}1f, transparent 70%)`,
              }}
            />
          )}
        </motion.div>
      </AnimatePresence>
      {/* Overlays in the page background colour keep text readable (≥ 4.5:1). */}
      <div className="absolute inset-0 bg-gradient-to-b from-space-950/80 via-space-950/30 to-space-950/90" />
      <div className="absolute inset-0 bg-gradient-to-r from-space-950/85 via-space-950/20 to-transparent" />
    </div>
  )
}

function ViewToggle({ view, setView }) {
  return (
    <div className="flex rounded-full border border-accent-soft/20 bg-space-950/50 p-1" role="group" aria-label="View">
      {[
        ['journey', 'Journey', IconPlanet],
        ['timeline', 'Timeline', IconList],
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
  )
}

function EmptyState({ onAdd }) {
  const { editing } = useAuth()
  return (
    <div className="glass mx-auto max-w-md rounded-[2rem] p-8 text-center">
      <IconPlanet className="mx-auto h-10 w-10 text-accent-soft" />
      <h2 className="mt-4 font-display text-2xl font-semibold">{editing ? 'Add your first stage' : 'Roadmap coming soon'}</h2>
      <p className="mt-2 text-mist">
        {editing ? 'Every stage of your life becomes a planet on the journey.' : 'The planets are still forming. Check back soon.'}
      </p>
      {editing && (
        <button type="button" className="btn btn-primary mt-6" onClick={onAdd}>
          <IconPlus className="h-4 w-4" />
          Add your first stage
        </button>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Journey view: travel through planets horizontally                   */
/* ------------------------------------------------------------------ */

function JourneyView({ stages, header, actions, modalOpen }) {
  const containerRef = useRef(null)
  const labelsRef = useRef(null)
  const journeyRef = useRef(null)
  const [active, setActive] = useState(0)
  const [expanded, setExpanded] = useState(false)

  useEffect(() => {
    const j = new PlanetJourney(containerRef.current, labelsRef.current, {
      reducedMotion: prefersReducedMotion(),
      onActiveChange: (i) => {
        setActive(i)
        setExpanded(false)
      },
      onSelect: () => setExpanded(true),
    })
    journeyRef.current = j
    return () => {
      j.dispose()
      journeyRef.current = null
    }
  }, [])

  useEffect(() => {
    journeyRef.current?.setStages(stages)
  }, [stages])

  const go = useCallback((i) => journeyRef.current?.goTo(i), [])

  // Keyboard travel
  useEffect(() => {
    const onKey = (e) => {
      if (modalOpen) return
      const tag = document.activeElement?.tagName
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag) || document.activeElement?.isContentEditable) return
      if (e.key === 'ArrowRight') go(Math.min(stages.length - 1, active + 1))
      else if (e.key === 'ArrowLeft') go(Math.max(0, active - 1))
      else if (e.key === 'Home') go(0)
      else if (e.key === 'End') go(stages.length - 1)
      else if (e.key === '+' || e.key === '=') journeyRef.current?.zoomBy(-0.25)
      else if (e.key === '-' || e.key === '_') journeyRef.current?.zoomBy(0.25)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [active, stages.length, go, modalOpen])

  const stage = stages[active]

  return (
    <section className="relative h-[calc(100dvh-var(--nav-h))] overflow-hidden" aria-label="Life roadmap journey">
      <StageBackdrop stage={stage} index={active} />
      <div ref={containerRef} className="absolute inset-0" />
      <div ref={labelsRef} className="pointer-events-none absolute inset-0" role="group" aria-label="Planets" />

      {!stages.length && <div className="absolute inset-0 flex items-center justify-center p-4">{actions.empty}</div>}

      {/* Left column: header (with the Journey / Timeline toggle) on top and the detail
          panel below it. Being in one column, the panel can never cover the header;
          long descriptions scroll inside the panel instead. On small screens the panel
          sits at the bottom, above the stage navigator. */}
      <div className="pointer-events-none absolute inset-x-3 top-3 bottom-24 flex flex-col justify-between gap-3 sm:inset-x-6 sm:top-6 lg:bottom-6 lg:right-auto lg:w-[420px] lg:justify-start lg:gap-4">
        <div className="pointer-events-auto shrink-0">{header}</div>

        {/* Detail panel (R-2) */}
        <AnimatePresence mode="wait">
          {stage && (
            <motion.article
              key={stage.id}
              initial={{ opacity: 0, x: -24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 24 }}
              transition={{ duration: 0.35, ease: [0.2, 0.8, 0.2, 1] }}
              className="glass pointer-events-auto min-h-0 max-h-[46dvh] overflow-y-auto rounded-3xl p-5 lg:max-h-none lg:p-7"
              aria-live="polite"
            >
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={stage.status} />
              <span className="text-xs text-haze">
                Stage {active + 1} of {stages.length}
              </span>
            </div>
            <p className="eyebrow mt-4">{stage.label}</p>
            <h2 className="mt-2 font-display text-2xl font-semibold leading-tight text-ink sm:text-3xl">{stage.school}</h2>
            <p className="mt-1 text-sm text-haze">{formatPeriod(stage)}</p>

            <AnimatePresence initial={false}>
              {expanded && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.3 }}
                  className="overflow-hidden"
                >
                  {stage.course && <p className="mt-4 font-medium text-accent-soft">{stage.course}</p>}
                  {stage.description && (
                    <div className="prose-space mt-3 text-[0.95rem]" dangerouslySetInnerHTML={{ __html: sanitizeHtml(stage.description) }} />
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            <button
              type="button"
              className="btn btn-ghost btn-sm mt-5"
              onClick={() => setExpanded((e) => !e)}
              aria-expanded={expanded}
            >
              {expanded ? 'Show less' : 'Explore this planet'}
              <IconChevronRight className={`h-4 w-4 transition-transform ${expanded ? '-rotate-90' : 'rotate-90'}`} />
            </button>

            {actions.editing && (
              <div className="mt-5 border-t border-white/10 pt-4">
                <StageActions stage={stage} index={active} total={stages.length} {...actions} />
              </div>
            )}
            </motion.article>
          )}
        </AnimatePresence>
      </div>

      {/* Bottom navigator */}
      {stages.length > 0 && (
        <nav
          className="absolute inset-x-0 bottom-4 flex items-center justify-center gap-3 px-3 sm:bottom-6"
          aria-label="Roadmap stages"
        >
          <button type="button" className="icon-btn glass" onClick={() => go(active - 1)} disabled={active === 0} aria-label="Previous stage">
            <IconArrowLeft />
          </button>
          <ol className="glass flex items-center gap-1 rounded-full px-2 py-1.5">
            {stages.map((s, i) => (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => go(i)}
                  aria-label={`Go to ${s.label}`}
                  aria-current={i === active ? 'step' : undefined}
                  title={s.label}
                  className="group flex h-9 min-w-9 items-center justify-center rounded-full px-1.5"
                >
                  <span
                    className={`block rounded-full transition-all duration-300 ${
                      i === active ? 'h-2.5 w-7 bg-accent-soft shadow-[0_0_12px_2px_rgb(139_92_246/0.8)]' : 'h-2.5 w-2.5 group-hover:bg-mist'
                    } ${s.status === 'future' && i !== active ? 'border border-dashed border-accent-soft/70 bg-transparent' : i !== active ? 'bg-white/35' : ''}`}
                  />
                </button>
              </li>
            ))}
          </ol>
          <button
            type="button"
            className="icon-btn glass"
            onClick={() => go(active + 1)}
            disabled={active === stages.length - 1}
            aria-label="Next stage"
          >
            <IconArrowRight />
          </button>
        </nav>
      )}

      {stages.length > 0 && (
        <div className="absolute right-6 top-1/2 hidden -translate-y-1/2 flex-col gap-2 lg:flex">
          <button type="button" className="icon-btn glass" onClick={() => journeyRef.current?.zoomBy(-0.25)} aria-label="Zoom in">
            <IconPlus />
          </button>
          <button type="button" className="icon-btn glass" onClick={() => journeyRef.current?.zoomBy(0.25)} aria-label="Zoom out">
            <IconMinus />
          </button>
        </div>
      )}

      {stages.length > 0 && (
        <p className="pointer-events-none absolute bottom-20 right-6 hidden rounded-full border border-accent-soft/15 bg-space-950/60 px-4 py-2 text-xs text-mist backdrop-blur lg:block">
          Scroll to zoom in / out · Click and drag or ← → to travel · Click a planet to explore
        </p>
      )}
      {stages.length > 0 && (
        <p className="pointer-events-none absolute right-3 top-[calc(50%-1rem)] rounded-full border border-accent-soft/15 bg-space-950/60 px-3 py-1.5 text-[11px] text-mist backdrop-blur lg:hidden">
          Swipe to travel · Pinch to zoom
        </p>
      )}
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Timeline view: vertical list, also the no-WebGL fallback (R-1..R-4)  */
/* ------------------------------------------------------------------ */

function TimelineItem({ stage, index, total, actions }) {
  const [open, setOpen] = useState(false)
  const color = PALETTE[index % PALETTE.length]
  const isFuture = stage.status === 'future'
  const isCurrent = stage.status === 'current'
  return (
    <motion.li
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.5, ease: [0.2, 0.8, 0.2, 1] }}
      className="relative pl-12 sm:pl-16"
    >
      {/* node */}
      <span
        className={`absolute left-[7px] top-8 h-5 w-5 rounded-full sm:left-[15px] ${isFuture ? 'border-2 border-dashed' : ''}`}
        style={{
          background: isFuture ? 'transparent' : `radial-gradient(circle at 30% 30%, #fff, ${color} 45%, #120a2a)`,
          borderColor: isFuture ? color : undefined,
          boxShadow: isCurrent ? `0 0 0 6px ${color}33, 0 0 24px 4px ${color}` : `0 0 14px -2px ${color}`,
        }}
        aria-hidden="true"
      />
      <article className="glass relative overflow-hidden rounded-3xl">
        {stage.image && (
          <div className="pointer-events-none absolute inset-0" aria-hidden="true">
            <img src={stage.image} alt="" loading="lazy" className="h-full w-full object-cover opacity-35 blur-[2px]" />
            <div className="absolute inset-0 bg-gradient-to-r from-space-950/95 via-space-950/75 to-space-950/40" />
          </div>
        )}
        <div className="relative p-6 sm:p-8">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={stage.status} />
            <span className="text-sm text-haze">{formatPeriod(stage)}</span>
          </div>
          <p className="eyebrow mt-4">{stage.label}</p>
          <h3 className="mt-2 font-display text-2xl font-semibold text-ink">{stage.school}</h3>
          <button
            type="button"
            className="btn btn-ghost btn-sm mt-4"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
          >
            {open ? 'Show less' : 'Show details'}
          </button>
          <AnimatePresence initial={false}>
            {open && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden"
              >
                {stage.course && <p className="mt-4 font-medium text-accent-soft">{stage.course}</p>}
                {stage.description && (
                  <div className="prose-space mt-3" dangerouslySetInnerHTML={{ __html: sanitizeHtml(stage.description) }} />
                )}
              </motion.div>
            )}
          </AnimatePresence>
          {actions.editing && (
            <div className="mt-5 border-t border-white/10 pt-4">
              <StageActions stage={stage} index={index} total={total} vertical {...actions} />
            </div>
          )}
        </div>
      </article>
    </motion.li>
  )
}

function TimelineView({ stages, header, actions }) {
  const firstFuture = stages.findIndex((s) => s.status === 'future')
  const pct = firstFuture === -1 ? 100 : (firstFuture / Math.max(stages.length, 1)) * 100
  return (
    <>
      <div className="mx-auto max-w-[900px] px-4 pt-10 sm:px-6 sm:pt-14">
        {header}
        <div className="mt-12">
          {stages.length === 0 ? (
            actions.empty
          ) : (
            <ol className="relative flex flex-col gap-8">
              {/* Solid line for the past, dashed into the future (R-9) */}
              <span
                className="absolute bottom-0 left-4 top-0 w-px sm:left-6"
                style={{
                  background: `linear-gradient(to bottom, rgb(185 161 255 / 0.7) 0, rgb(185 161 255 / 0.7) ${pct}%, transparent ${pct}%)`,
                }}
                aria-hidden="true"
              />
              {firstFuture !== -1 && (
                <span
                  className="absolute bottom-0 left-4 w-px border-l border-dashed border-accent-soft/50 sm:left-6"
                  style={{ top: `${pct}%` }}
                  aria-hidden="true"
                />
              )}
              {stages.map((s, i) => (
                <TimelineItem key={s.id} stage={s} index={i} total={stages.length} actions={actions} />
              ))}
            </ol>
          )}
        </div>
      </div>
      <Footer />
    </>
  )
}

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

  const confirmDelete = async () => {
    try {
      await deleteStage(toDelete.id)
      toast.success('Stage deleted.')
    } catch (err) {
      toast.error(err.message)
      throw err
    }
  }

  const openAdd = () => setForm({ open: true, stage: null })
  const actions = {
    editing,
    onEdit: (stage) => setForm({ open: true, stage }),
    onDelete: setToDelete,
    onMove,
    empty: <EmptyState onAdd={openAdd} />,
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
        {webgl && <ViewToggle view={view} setView={setView} />}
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
