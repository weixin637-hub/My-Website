import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { formatPeriod } from '../../utils/format'
import { STAGE_STATUS } from '../../types'
import { sanitizedMarkup } from '../../utils/sanitize'
import { prefersReducedMotion } from '../../utils/webgl'
import { PlanetJourney } from '../../three/PlanetJourney'
import { stagePalette, usePagePalette } from '../../theme/palette'
import StatusBadge from './StatusBadge'
import StageActions from './StageActions'
import StageBackdrop from './StageBackdrop'
import Tilt from '../ui/Tilt'
import { IconArrowLeft, IconArrowRight, IconChevronRight, IconMinus, IconPlus } from '../Icons'

/* ------------------------------------------------------------------ */
/* Journey view: travel through planets horizontally                   */
/* ------------------------------------------------------------------ */

export default function JourneyView({ stages, header, actions, modalOpen }) {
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

  // When a stage is added, travel to it, so the page shows its planet and colours.
  const knownIds = useRef(/** @type {string[] | null} */ (null))
  useEffect(() => {
    journeyRef.current?.setStages(stages)
    const ids = stages.map((s) => s.id)
    const before = knownIds.current
    knownIds.current = ids
    if (!before || ids.length <= before.length) return
    const added = ids.findIndex((id) => !before.includes(id))
    if (added !== -1) journeyRef.current?.goTo(added)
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

  // Keep the current stage's dot in view when the dots scroll (many stages on a phone).
  const dotsRef = useRef(/** @type {HTMLOListElement | null} */ (null))
  useEffect(() => {
    const list = dotsRef.current
    const dot = /** @type {HTMLElement | null | undefined} */ (list?.children[active])
    if (!list || !dot || list.scrollWidth <= list.clientWidth) return
    const left = dot.getBoundingClientRect().left - list.getBoundingClientRect().left + list.scrollLeft
    list.scrollTo({ left: left - (list.clientWidth - dot.offsetWidth) / 2, behavior: 'smooth' })
  }, [active, stages.length])

  const stage = stages[active]
  // The page palette is the colours of the planet in front.
  usePagePalette(stage ? stagePalette(active) : null)

  return (
    <section className="relative h-[calc(100dvh-var(--nav-h))] overflow-hidden" aria-label="Life roadmap journey">
      <StageBackdrop stage={stage} index={active} />
      <div ref={containerRef} className="absolute inset-0" />
      {/* The stage's palette glowing in from the corners (see scene-labels.css). */}
      <div className="scene-palette-glow pointer-events-none absolute inset-0" aria-hidden="true" />
      {/* Planet name labels are hidden below desktop width and on a phone held sideways:
          there the details panel sits over the planet, so its label would show through
          the panel's text, and the panel and the stage dots already show the same names. */}
      <div ref={labelsRef} className="pointer-events-none absolute inset-0 max-lg:hidden short:hidden" role="group" aria-label="Planets" />

      {!stages.length && <div className="absolute inset-0 flex items-center justify-center p-4">{actions.empty}</div>}

      {/* Left column: header (with the Journey / Timeline toggle) on top and the detail
          panel below it. Being in one column, the panel can never cover the header;
          long descriptions scroll inside the panel instead. On small screens the panel
          sits at the bottom, above the stage navigator. On a phone held sideways (short:)
          the column moves to the left at full height, like on desktop, and the planet
          is shifted right to make room (see PlanetJourney.resize). */}
      <div className="pointer-events-none absolute inset-x-3 top-3 bottom-24 flex flex-col justify-between gap-3 sm:inset-x-6 sm:top-6 lg:bottom-6 lg:right-auto lg:w-[420px] lg:justify-start lg:gap-4 short:bottom-2 short:left-3 short:right-auto short:top-2 short:w-[min(46%,380px)] short:justify-start short:gap-2">
        <Tilt max={4} className="pointer-events-auto max-w-md shrink-0 short:max-w-none">
          {header}
        </Tilt>

        {/* Detail panel (R-2) */}
        <Tilt max={3} className="pointer-events-auto flex min-h-0 flex-col short:flex-1">
          <AnimatePresence mode="wait">
            {stage && (
              <motion.article
                key={stage.id}
                initial={{ opacity: 0, x: -24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 24 }}
                transition={{ duration: 0.35, ease: [0.2, 0.8, 0.2, 1] }}
                className="glass pointer-events-auto min-h-0 max-h-[46dvh] overflow-y-auto rounded-3xl p-5 lg:max-h-none lg:p-7 short:max-h-none short:flex-1 short:rounded-2xl short:p-4"
                aria-live="polite"
              >
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={stage.status} />
                <span className="text-xs text-haze">
                  Stage {active + 1} of {stages.length}
                </span>
              </div>
              <p className="eyebrow mt-4 short:mt-2">{stage.label}</p>
              <h2 className="mt-2 font-display text-2xl font-semibold leading-tight text-ink sm:text-3xl short:mt-1 short:text-xl">{stage.school}</h2>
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
                      <div className="prose-space mt-3 text-[0.95rem]" dangerouslySetInnerHTML={{ __html: sanitizedMarkup(stage.description) }} />
                    )}
                  </motion.div>
                )}
              </AnimatePresence>

              <button
                type="button"
                className="btn btn-ghost btn-sm mt-5 short:mt-3"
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
        </Tilt>
      </div>

      {/* Bottom navigator */}
      {stages.length > 0 && (
        <nav
          className="absolute inset-x-0 bottom-4 flex items-center justify-center gap-3 px-3 sm:bottom-6 short:bottom-2 short:left-[calc(min(46%,380px)+0.75rem)]"
          aria-label="Roadmap stages"
        >
          <button type="button" className="icon-btn glass shrink-0" onClick={() => go(active - 1)} disabled={active === 0} aria-label="Previous stage">
            <IconArrowLeft />
          </button>
          {/* With more stages than fit on a phone, the dots scroll sideways (see the effect above). */}
          <ol ref={dotsRef} className="glass flex min-w-0 items-center gap-1 overflow-x-auto rounded-full px-2 py-1.5 [scrollbar-width:none]">
            {stages.map((s, i) => (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => go(i)}
                  aria-label={`Go to ${s.label}`}
                  aria-current={i === active ? 'step' : undefined}
                  title={s.label}
                  className="group flex h-9 min-w-9 shrink-0 items-center justify-center rounded-full px-1.5"
                >
                  <span
                    className={`block rounded-full transition-all duration-300 ${
                      i === active ? 'h-2.5 w-7 bg-accent-soft shadow-[0_0_12px_2px_color-mix(in_srgb,var(--color-accent)_80%,transparent)]' : 'h-2.5 w-2.5 group-hover:bg-mist'
                    } ${s.status === STAGE_STATUS.FUTURE && i !== active ? 'border border-dashed border-accent-soft/70 bg-transparent' : i !== active ? 'bg-white/35' : ''}`}
                  />
                </button>
              </li>
            ))}
          </ol>
          <button
            type="button"
            className="icon-btn glass shrink-0"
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
        <p className="pointer-events-none absolute right-3 top-[calc(50%-1rem)] rounded-full border border-accent-soft/15 bg-space-950/60 px-3 py-1.5 text-[11px] text-mist backdrop-blur lg:hidden short:top-2">
          Swipe to travel · Pinch to zoom
        </p>
      )}
    </section>
  )
}
