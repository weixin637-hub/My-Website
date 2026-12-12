import { useEffect, useId, useRef, useState } from 'react'
import { prefersReducedMotion } from '../../utils/webgl'
import { SHORT_LANDSCAPE_QUERY } from '../../utils/screen'
import { useMediaQuery } from '../../hooks/useMediaQuery'
import { IconChevronRight, IconMinus, IconPlus, IconReset } from '../Icons'
import Tilt from '../ui/Tilt'

/**
 * Full-screen frame for an orbit-style 3D scene (certificate galaxy, projects
 * vortex): creates the scene, keeps its nodes in sync with `items`, and draws
 * the shared overlay (header card, vignette, zoom/reset buttons, hint bar).
 *
 * @param {object} props
 * @param {new (container: HTMLElement, labels: HTMLElement, opts: object) => any} props.SceneClass
 *        An OrbitNodeScene subclass with a `setItems(items)` method.
 * @param {any[]} props.items          Things to show as nodes.
 * @param {boolean} props.paused       Pause the scene's own rotation (e.g. while details are open).
 * @param {(id: string) => void} props.onSelect
 * @param {string} props.ariaLabel     Name of the whole section.
 * @param {string} props.labelsLabel   Name of the group of node labels.
 * @param {import('react').ReactNode} props.header
 * @param {{ title: string, summary: string, controls: import('react').ReactNode }} props.compact
 *        One-line header used on a phone held sideways: the title and a summary,
 *        with the controls tucked behind an "Options" button.
 * @param {import('react').ReactNode} [props.empty]     Shown centred when there's nothing to display.
 * @param {import('react').ReactNode} [props.children]  Extra overlays (e.g. a details panel).
 * @param {string} props.hint          Desktop help text.
 * @param {string} props.mobileHint    Phone help text.
 * @param {object} [props.sceneOptions]  Extra options for the scene's constructor (read once, on mount).
 * @param {import('react').MutableRefObject<any>} [props.sceneRef]  Receives the scene, for scene-specific calls.
 */
export default function OrbitSceneView({
  SceneClass,
  items,
  paused,
  onSelect,
  ariaLabel,
  labelsLabel,
  header,
  compact,
  empty,
  children,
  hint,
  mobileHint,
  sceneOptions,
  sceneRef: outerSceneRef,
}) {
  const containerRef = useRef(null)
  const labelsRef = useRef(null)
  const sceneRef = useRef(null)
  const selectRef = useRef(onSelect)
  const short = useMediaQuery(SHORT_LANDSCAPE_QUERY)
  selectRef.current = onSelect
  const optionsRef = useRef(sceneOptions)

  useEffect(() => {
    const scene = new SceneClass(containerRef.current, labelsRef.current, {
      ...optionsRef.current,
      onSelect: (id) => selectRef.current(id),
      reducedMotion: prefersReducedMotion(),
    })
    sceneRef.current = scene
    if (outerSceneRef) outerSceneRef.current = scene
    return () => {
      scene.dispose()
      sceneRef.current = null
      if (outerSceneRef) outerSceneRef.current = null
    }
  }, [SceneClass, outerSceneRef])

  useEffect(() => {
    sceneRef.current?.setItems(items)
  }, [items])

  useEffect(() => {
    sceneRef.current?.setPaused(paused)
  }, [paused])

  return (
    <section className="relative h-[calc(100dvh-var(--nav-h))] overflow-hidden" aria-label={ariaLabel}>
      <div ref={containerRef} className="absolute inset-0" />
      <div ref={labelsRef} className="pointer-events-none absolute inset-0" role="group" aria-label={labelsLabel} />

      {/* A dark vignette in the palette's night tone keeps the overlays readable; the
          page palette then glows in from the corners as a gradient. */}
      <div className="scene-vignette pointer-events-none absolute inset-0" aria-hidden="true" />
      <div className="scene-palette-glow pointer-events-none absolute inset-0" aria-hidden="true" />

      {short ? (
        <CompactHeader {...compact} />
      ) : (
        <div className="pointer-events-none absolute inset-x-0 top-0 p-3 sm:p-6">
          {/* Phones and tablets get a compact card that hugs its contents, so the scene stays visible. */}
          <Tilt max={4} className="pointer-events-auto w-fit max-w-full lg:w-auto lg:max-w-xl">
            <div className="glass pointer-events-auto w-fit max-w-full rounded-2xl px-3.5 py-3 lg:w-auto lg:max-w-xl lg:rounded-3xl lg:p-6">
              {header}
            </div>
          </Tilt>
        </div>
      )}

      {empty && <div className="absolute inset-0 flex items-center justify-center p-4">{empty}</div>}

      {children}

      <div className="absolute bottom-4 right-4 flex flex-col gap-2 sm:bottom-6 sm:right-6 short:bottom-3 short:right-3 short:flex-row">
        <button type="button" className="icon-btn glass" onClick={() => sceneRef.current?.zoom(0.7)} aria-label="Zoom in">
          <IconPlus />
        </button>
        <button type="button" className="icon-btn glass" onClick={() => sceneRef.current?.zoom(1.4)} aria-label="Zoom out">
          <IconMinus />
        </button>
        <button type="button" className="icon-btn glass" onClick={() => sceneRef.current?.resetView()} aria-label="Reset view">
          <IconReset />
        </button>
      </div>

      <p
        className={`pointer-events-none absolute bottom-5 left-1/2 hidden -translate-x-1/2 rounded-full border px-4 py-2 text-xs text-mist backdrop-blur sm:block short:hidden border-accent-soft/15 bg-[color-mix(in_srgb,var(--pal-night)_70%,transparent)]`}
      >
        {hint}
      </p>
      <p
        className={`pointer-events-none absolute bottom-5 left-4 rounded-full border px-3 py-2 text-xs text-mist backdrop-blur sm:hidden short:bottom-3 short:left-3 short:block border-accent-soft/15 bg-[color-mix(in_srgb,var(--pal-night)_70%,transparent)]`}
      >
        {mobileHint}
      </p>
    </section>
  )
}

/**
 * One-line header for a phone held sideways, where a full header card would
 * cover most of the scene. "Options" opens the view switch, sort and filters.
 */
function CompactHeader({ title, summary, controls }) {
  const [open, setOpen] = useState(false)
  const boxRef = useRef(null)
  const panelId = useId()

  // Close on a tap outside, or with Escape.
  useEffect(() => {
    if (!open) return undefined
    const onPointer = (e) => {
      if (!boxRef.current?.contains(e.target)) setOpen(false)
    }
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={boxRef} className="absolute left-3 top-2 z-10 max-w-[calc(100%-1.5rem)]">
      <div className="glass flex w-fit max-w-full items-center gap-2 rounded-full py-1 pl-4 pr-1">
        <h1 className="truncate font-display text-sm font-semibold text-ink">{title}</h1>
        <span className="shrink-0 text-xs text-haze">· {summary}</span>
        <button
          type="button"
          className="btn btn-ghost btn-sm min-h-8 shrink-0 px-3 text-xs"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((o) => !o)}
        >
          Options
          <IconChevronRight className={`h-3.5 w-3.5 transition-transform ${open ? '-rotate-90' : 'rotate-90'}`} />
        </button>
      </div>
      {open && (
        <div
          id={panelId}
          className="glass mt-2 max-h-[calc(100dvh-var(--nav-h)-4rem)] w-fit max-w-full overflow-y-auto rounded-2xl p-3"
        >
          {controls}
        </div>
      )}
    </div>
  )
}
