import { useEffect, useRef } from 'react'
import { prefersReducedMotion } from '../../utils/webgl'
import { IconMinus, IconPlus, IconReset } from '../Icons'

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
 * @param {string} props.vignetteRgb   Edge-darkening colour, e.g. '5 3 12'.
 * @param {number} [props.vignetteAlpha]
 * @param {import('react').ReactNode} props.header
 * @param {import('react').ReactNode} [props.empty]     Shown centred when there's nothing to display.
 * @param {import('react').ReactNode} [props.children]  Extra overlays (e.g. a details panel).
 * @param {string} props.hint          Desktop help text.
 * @param {string} props.mobileHint    Phone help text.
 * @param {string} [props.hintClassName] Colours of the hint bars.
 */
export default function OrbitSceneView({
  SceneClass,
  items,
  paused,
  onSelect,
  ariaLabel,
  labelsLabel,
  vignetteRgb,
  vignetteAlpha = 0.75,
  header,
  empty,
  children,
  hint,
  mobileHint,
  hintClassName = 'border-accent-soft/15 bg-space-950/60',
}) {
  const containerRef = useRef(null)
  const labelsRef = useRef(null)
  const sceneRef = useRef(null)
  const selectRef = useRef(onSelect)
  selectRef.current = onSelect

  useEffect(() => {
    const scene = new SceneClass(containerRef.current, labelsRef.current, {
      onSelect: (id) => selectRef.current(id),
      reducedMotion: prefersReducedMotion(),
    })
    sceneRef.current = scene
    return () => {
      scene.dispose()
      sceneRef.current = null
    }
  }, [SceneClass])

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

      {/* Vignette so overlays stay readable */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{ background: `radial-gradient(ellipse at center, transparent 55%, rgb(${vignetteRgb} / ${vignetteAlpha}) 100%)` }}
        aria-hidden="true"
      />

      <div className="pointer-events-none absolute inset-x-0 top-0 p-3 sm:p-6">
        {/* Phones and tablets get a compact card that hugs its contents, so the scene stays visible. */}
        <div className="glass pointer-events-auto w-fit max-w-full rounded-2xl px-3.5 py-3 lg:w-auto lg:max-w-xl lg:rounded-3xl lg:p-6">
          {header}
        </div>
      </div>

      {empty && <div className="absolute inset-0 flex items-center justify-center p-4">{empty}</div>}

      {children}

      <div className="absolute bottom-4 right-4 flex flex-col gap-2 sm:bottom-6 sm:right-6">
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
        className={`pointer-events-none absolute bottom-5 left-1/2 hidden -translate-x-1/2 rounded-full border px-4 py-2 text-xs text-mist backdrop-blur sm:block ${hintClassName}`}
      >
        {hint}
      </p>
      <p
        className={`pointer-events-none absolute bottom-5 left-4 rounded-full border px-3 py-2 text-xs text-mist backdrop-blur sm:hidden ${hintClassName}`}
      >
        {mobileHint}
      </p>
    </section>
  )
}
