import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { DEFAULT_AVATAR } from '../../data/defaultAvatar'
import { STAGE_STATUS } from '../../types'
import { formatMonth, formatPeriod } from '../../utils/format'
import { isFinishedProject, sortByDate } from '../../utils/siteRules'
import { isSmallScreen } from '../../utils/screen'
import { hasWebGL, prefersReducedMotion } from '../../utils/webgl'
import { useMediaQuery } from '../../hooks/useMediaQuery'

/** @typedef {import('../../three/WorldTree').Group} Group */

/**
 * Where each part of the tree leads. `load` fetches the page ahead of time, so it
 * opens straight away.
 * @type {Record<Group, { path: string, load: () => Promise<unknown> }>}
 */
const PLACES = {
  stages: { path: '/roadmap', load: () => import('../../pages/Roadmap') },
  certs: { path: '/certifications', load: () => import('../../pages/Certifications') },
  projects: { path: '/projects', load: () => import('../../pages/Projects') },
  skills: { path: '/skills', load: () => import('../../pages/Skills') },
}

/** How often to redraw the tree after the graphics card drops it, before settling for plain links. */
const MAX_RETRIES = 2

/** "2017" for a stage that starts in 2017-01. */
const year = (month) => (month || '').slice(0, 4)

/**
 * The world tree on the cover page: certificates are stars on its crown, skills are
 * lights on its roots, life stages are planets circling it, and the wormhole
 * behind it leads to the projects. The drawing is src/three/WorldTree.js; this
 * adds the words and the links.
 *
 * The four counted labels are ordinary links, so it all works with a keyboard, with
 * a screen reader, and without WebGL.
 *
 * @param {object} props
 * @param {import('../../types').SiteContent} props.data
 * @param {import('react').MutableRefObject<(() => object | null) | null>} props.bentSpaceRef
 *        Receives a function giving the circle of the window where the wormhole bends
 *        the stars, so the page's plain stars can leave it empty.
 */
export default function WorldTreeMap({ data, bentSpaceRef }) {
  const { profile, stages, certs, projects, skills } = data
  const navigate = useNavigate()
  const boxRef = useRef(/** @type {HTMLDivElement | null} */ (null))
  const canvasBoxRef = useRef(/** @type {HTMLDivElement | null} */ (null))
  const sceneRef = useRef(/** @type {import('../../three/WorldTree').WorldTree | null} */ (null))
  const overlayRef = useRef({ names: [], pin: null, labels: {} })
  const [webgl] = useState(hasWebGL)
  const [drawn, setDrawn] = useState(webgl)
  const [attempt, setAttempt] = useState(0)
  const [leaving, setLeaving] = useState(false) // flying into the wormhole
  const openRef = useRef(true)
  const roomy = useMediaQuery('(min-width: 640px)') // space for every planet's name
  const [tip, setTip] = useState(/** @type {{ key: string, group: Group, index: number, x: number, y: number, name: string, note: string } | null} */ (null))

  // What's drawn, with the words shown when it's pointed at.
  const content = useMemo(
    () => ({
      stages: stages.map((s) => ({ name: s.label, note: [s.school, formatPeriod(s)].filter(Boolean).join(' · '), status: s.status })),
      certs: sortByDate(certs, 'oldest').map((c) => ({ name: c.name, note: [c.issuer, formatMonth(c.date)].filter(Boolean).join(' · ') })),
      projects: projects.filter(isFinishedProject).map((p) => ({ name: p.name, note: 'Project' })),
      skills: skills.map((s) => ({ name: s.name, note: s.category || 'Skill' })),
    }),
    [stages, certs, projects, skills],
  )
  const contentRef = useRef(content)
  contentRef.current = content

  // three.js is loaded on demand, so the words of the page show straight away.
  useEffect(() => {
    const box = canvasBoxRef.current
    if (!webgl || !box) return undefined
    let cancelled = false
    let stop = () => {}
    let retry = 0
    import('../../three/WorldTree')
      .then(({ WorldTree }) => {
        if (cancelled) return
        const scene = new WorldTree(box, { reducedMotion: prefersReducedMotion(), small: isSmallScreen() })
        scene.overlay = overlayRef.current
        scene.setContent(contentRef.current)
        sceneRef.current = scene
        bentSpaceRef.current = () => {
          const circle = scene.lensCircle
          if (!circle) return null
          const { left, top } = box.getBoundingClientRect()
          return { ...circle, x: circle.x + left, y: circle.y + top }
        }
        // Have the pages ready, so a click opens them straight away.
        for (const { load } of Object.values(PLACES)) load().catch(() => {})
        // It runs only while it's on screen and the tab is visible.
        let onScreen = false
        const update = () => scene.setRunning(onScreen && !document.hidden)
        const seen = new IntersectionObserver(([entry]) => {
          onScreen = entry.isIntersecting
          update()
        })
        seen.observe(box)
        const sized = new ResizeObserver(() => scene.resize())
        sized.observe(box)
        document.addEventListener('visibilitychange', update)
        // The graphics card gave up: show the plain links, then try again shortly.
        scene.renderer.domElement.addEventListener('webglcontextlost', () => {
          if (cancelled || sceneRef.current !== scene) return
          stop()
          stop = () => {}
          setDrawn(false)
          if (attempt >= MAX_RETRIES) return
          retry = window.setTimeout(() => {
            setDrawn(true)
            setAttempt(attempt + 1)
          }, 3000)
        })
        stop = () => {
          seen.disconnect()
          sized.disconnect()
          document.removeEventListener('visibilitychange', update)
          scene.dispose()
          sceneRef.current = null
          bentSpaceRef.current = null
        }
      })
      .catch((err) => {
        // Download or WebGL start-up failed: the labels stay, as a plain list of links.
        console.error('[WorldTreeMap] The tree could not be drawn:', err)
        if (!cancelled) setDrawn(false)
      })
    return () => {
      cancelled = true
      clearTimeout(retry)
      stop()
    }
  }, [webgl, attempt, bentSpaceRef])

  useEffect(() => {
    if (sceneRef.current && sceneRef.current.content !== content) sceneRef.current.setContent(content)
  }, [content])

  useEffect(() => {
    openRef.current = true
    return () => {
      openRef.current = false
    }
  }, [])

  /** Open a page; the projects' wormhole flies in first. */
  const go = async (/** @type {Group} */ group) => {
    if (leaving) return
    if (group === 'projects' && sceneRef.current) {
      setLeaving(true)
      setTip(null)
      await sceneRef.current.dive()
      if (!openRef.current) return // they left another way meanwhile
    }
    navigate(PLACES[group].path)
  }

  /** Light one star, light or planet, or everything a label counts (no index). */
  const light = (/** @type {Group | null} */ group, /** @type {number | null} */ index = null) => {
    if (sceneRef.current) sceneRef.current.focus = group && { group, index }
  }
  const hitUnder = (e) => {
    const r = e.currentTarget.getBoundingClientRect()
    return sceneRef.current?.hitAt(e.clientX - r.left, e.clientY - r.top) ?? null
  }
  const onPointer = (e) => {
    const scene = sceneRef.current
    if (!scene || leaving) return
    const r = e.currentTarget.getBoundingClientRect()
    if (e.pointerType === 'mouse') scene.look = ((e.clientX - r.left) / r.width) * 2 - 1
    const hit = hitUnder(e)
    e.currentTarget.style.cursor = hit ? 'pointer' : ''
    light(hit?.group ?? null, hit?.index)
    scene.holdOrbit = hit?.group === 'stages'
    const key = hit ? `${hit.group}${hit.index}` : ''
    if (key === (tip?.key ?? '')) return
    const words = hit && (content[hit.group][hit.index] ?? { name: 'Wormhole to my projects', note: '' })
    setTip(hit ? { key, group: hit.group, index: hit.index, ...(hit.index < 0 ? { x: e.clientX - r.left, y: e.clientY - r.top - 14 } : { x: hit.x, y: hit.y - Math.min(hit.r, 30) }), ...words } : null)
  }
  const onPointerGone = () => {
    light(null)
    setTip(null)
    if (sceneRef.current) {
      sceneRef.current.holdOrbit = false
      sceneRef.current.look = 0
    }
  }

  const done = content.projects.length
  /** @type {{ group: Group, count: number, text: string }[]} */
  const labels = [
    { group: 'stages', count: stages.length, text: stages.length === 1 ? 'Life stage' : 'Life stages' },
    { group: 'certs', count: certs.length, text: certs.length === 1 ? 'Certificate' : 'Certificates' },
    { group: 'projects', count: done, text: done === 1 ? 'Project done' : 'Projects done' },
    { group: 'skills', count: skills.length, text: skills.length === 1 ? 'Skill' : 'Skills' },
  ]
  const overlay = overlayRef.current

  return (
    <div ref={boxRef} className={`tree-map ${drawn ? '' : 'tree-map--plain'} ${leaving ? 'tree-map--leaving' : ''}`}>
      {drawn && (
        <>
          <div
            ref={canvasBoxRef}
            className="absolute inset-0"
            onPointerMove={onPointer}
            onPointerLeave={onPointerGone}
            onClick={(e) => {
              // Whatever's named right now counts, even if it has just swayed aside.
              const hit = hitUnder(e) ?? tip
              if (hit) go(hit.group)
            }}
            aria-hidden="true"
          />
          {/* Each planet's name travels with it. Phones only have room for the current one. */}
          <div className="map-words" aria-hidden="true">
            {stages.map((stage, i) => {
              const here = stage.status === STAGE_STATUS.CURRENT
              return (
                <p
                  key={stage.id}
                  ref={(el) => {
                    overlay.names[i] = el
                  }}
                  className={`planet-name ${here ? 'planet-name--here' : ''}`}
                  hidden={!roomy && !here}
                >
                  {stage.label}
                  {roomy && <span>{stage.status === STAGE_STATUS.FUTURE ? `Goal, ${year(stage.start)}` : year(stage.start)}</span>}
                </p>
              )
            })}
          </div>
          {/* Their photo, pinned to the planet they're on now. */}
          {stages.some((s) => s.status === STAGE_STATUS.CURRENT) && (
            <div
              className="here-pin"
              ref={(el) => {
                overlay.pin = el
              }}
            >
              <span className="here-pin-text">I'm here</span>
              <img
                src={profile.avatar || DEFAULT_AVATAR}
                alt={profile.avatar ? profile.avatarAlt || `Portrait of ${profile.name}` : 'Default avatar'}
              />
            </div>
          )}
        </>
      )}

      <nav className="map-words" aria-label="World tree">
        <ul>
          {labels.map(({ group, count, text }) => (
            <li key={group}>
              <Link
                to={PLACES[group].path}
                ref={(el) => {
                  overlay.labels[group] = el
                }}
                className="map-label"
                onClick={(e) => {
                  // A plain click on the projects plays the flight; new tabs and the rest just follow the link.
                  if (group !== 'projects' || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
                  e.preventDefault()
                  go(group)
                }}
                onPointerEnter={() => light(group)}
                onPointerLeave={() => light(null)}
                onFocus={() => light(group)}
                onBlur={() => light(null)}
              >
                <strong>{count}</strong> {text}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {tip && (
        <div
          className="map-tip"
          style={{ left: Math.min((boxRef.current?.clientWidth ?? 0) - 136, Math.max(136, tip.x)), top: tip.y - 6 }}
          aria-hidden="true"
        >
          {tip.name}
          {tip.note && <span>{tip.note}</span>}
        </div>
      )}
    </div>
  )
}
