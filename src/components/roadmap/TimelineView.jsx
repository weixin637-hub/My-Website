import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { formatPeriod } from '../../utils/format'
import { stageColor } from '../../three/palettes'
import { stagePalette, usePagePalette } from '../../theme/palette'
import { STAGE_STATUS } from '../../types'
import { sanitizedMarkup } from '../../utils/sanitize'
import Footer from '../Footer'
import StatusBadge from './StatusBadge'
import StageActions from './StageActions'
import Tilt from '../ui/Tilt'

/* ------------------------------------------------------------------ */
/* Timeline view: vertical list, also the no-WebGL fallback (R-1..R-4)  */
/* ------------------------------------------------------------------ */

function TimelineItem({ stage, index, total, actions }) {
  const [open, setOpen] = useState(false)
  const color = stageColor(index)
  const isFuture = stage.status === STAGE_STATUS.FUTURE
  const isCurrent = stage.status === STAGE_STATUS.CURRENT
  return (
    <motion.li
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.5, ease: [0.2, 0.8, 0.2, 1] }}
      className="relative pl-12 sm:pl-16"
      data-stage-index={index}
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
      <Tilt max={2.5}>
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
                    <div className="prose-space mt-3" dangerouslySetInnerHTML={{ __html: sanitizedMarkup(stage.description) }} />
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
      </Tilt>
    </motion.li>
  )
}

export default function TimelineView({ stages, header, actions }) {
  const firstFuture = stages.findIndex((s) => s.status === STAGE_STATUS.FUTURE)
  const pct = firstFuture === -1 ? 100 : (firstFuture / Math.max(stages.length, 1)) * 100

  // The page palette follows the stage in the middle of the screen as you scroll.
  const listRef = useRef(/** @type {HTMLOListElement | null} */ (null))
  const [centred, setCentred] = useState(0)
  useEffect(() => {
    const items = listRef.current?.querySelectorAll('[data-stage-index]')
    if (!items?.length) return undefined
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setCentred(Number(/** @type {HTMLElement} */ (e.target).dataset.stageIndex))
      },
      { rootMargin: '-45% 0px -45% 0px' },
    )
    items.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [stages])
  usePagePalette(stages.length ? stagePalette(Math.min(centred, stages.length - 1)) : null)
  return (
    <>
      <div className="mx-auto max-w-[900px] px-4 pt-10 sm:px-6 sm:pt-14">
        {header}
        <div className="mt-12">
          {stages.length === 0 ? (
            actions.empty
          ) : (
            <ol ref={listRef} className="relative flex flex-col gap-8">
              {/* Solid line for the past, dashed into the future (R-9) */}
              <span
                className="absolute bottom-0 left-4 top-0 w-px sm:left-6"
                style={{
                  background: `linear-gradient(to bottom, color-mix(in srgb, var(--color-accent-soft) 70%, transparent) 0, color-mix(in srgb, var(--color-accent-soft) 70%, transparent) ${pct}%, transparent ${pct}%)`,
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
