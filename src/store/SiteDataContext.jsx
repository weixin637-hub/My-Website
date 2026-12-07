import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { get, set } from 'idb-keyval'
import { SAMPLE_DATA } from '../data/sampleData'
import { uid } from '../lib/format'

// Front-end-only persistence: content lives in this browser's IndexedDB.
// When the back end is planned, swap load()/save() for API calls.
const STORAGE_KEY = 'weixin-site-data-v1'

async function load() {
  try {
    const stored = await get(STORAGE_KEY)
    // Sections added after content was first saved (e.g. projects) fall back to the samples.
    if (stored && stored.version === SAMPLE_DATA.version) return { ...SAMPLE_DATA, ...stored }
  } catch {
    /* IndexedDB unavailable (e.g. private mode): fall back to sample data */
  }
  return SAMPLE_DATA
}

async function save(data) {
  await set(STORAGE_KEY, data)
}

const SiteDataContext = createContext(null)

export function SiteDataProvider({ children }) {
  const [data, setData] = useState(SAMPLE_DATA)
  const [ready, setReady] = useState(false)
  const dataRef = useRef(data)
  dataRef.current = data

  useEffect(() => {
    let alive = true
    load().then((d) => {
      if (alive) {
        setData(d)
        setReady(true)
      }
    })
    return () => {
      alive = false
    }
  }, [])

  /** Apply an update, persist it, and roll back if saving fails. */
  const commit = useCallback(async (updater) => {
    const prev = dataRef.current
    const next = { ...updater(prev), updatedAt: new Date().toISOString() }
    setData(next)
    dataRef.current = next
    try {
      await save(next)
    } catch (err) {
      setData(prev)
      dataRef.current = prev
      throw new Error(
        err?.name === 'QuotaExceededError'
          ? 'Not enough browser storage. Try a smaller image.'
          : 'Could not save your changes. Please try again.',
      )
    }
  }, [])

  const actions = useMemo(
    () => ({
      updateProfile: (patch) => commit((d) => ({ ...d, profile: { ...d.profile, ...patch } })),

      addStage: (stage) =>
        commit((d) => {
          const newStage = { ...stage, id: uid('stage') }
          // Insert in chronological position; owner can reorder afterwards (R-7).
          const idx = d.stages.findIndex((s) => (s.start || '9999') > (newStage.start || '9999'))
          const stages = [...d.stages]
          stages.splice(idx === -1 ? stages.length : idx, 0, newStage)
          return { ...d, stages }
        }),
      updateStage: (id, patch) =>
        commit((d) => ({ ...d, stages: d.stages.map((s) => (s.id === id ? { ...s, ...patch } : s)) })),
      deleteStage: (id) => commit((d) => ({ ...d, stages: d.stages.filter((s) => s.id !== id) })),
      moveStage: (id, dir) =>
        commit((d) => {
          const stages = [...d.stages]
          const i = stages.findIndex((s) => s.id === id)
          const j = i + dir
          if (i < 0 || j < 0 || j >= stages.length) return d
          ;[stages[i], stages[j]] = [stages[j], stages[i]]
          return { ...d, stages }
        }),

      addCert: (cert) => commit((d) => ({ ...d, certs: [{ ...cert, id: uid('cert') }, ...d.certs] })),
      updateCert: (id, patch) =>
        commit((d) => ({ ...d, certs: d.certs.map((c) => (c.id === id ? { ...c, ...patch } : c)) })),
      deleteCert: (id) => commit((d) => ({ ...d, certs: d.certs.filter((c) => c.id !== id) })),

      addProject: (project) => commit((d) => ({ ...d, projects: [...d.projects, { ...project, id: uid('project') }] })),
      updateProject: (id, patch) =>
        commit((d) => ({ ...d, projects: d.projects.map((p) => (p.id === id ? { ...p, ...patch } : p)) })),
      deleteProject: (id) => commit((d) => ({ ...d, projects: d.projects.filter((p) => p.id !== id) })),

      resetToSample: () => commit(() => SAMPLE_DATA),
    }),
    [commit],
  )

  const value = useMemo(() => ({ data, ready, ...actions }), [data, ready, actions])
  return <SiteDataContext.Provider value={value}>{children}</SiteDataContext.Provider>
}

export function useSiteData() {
  const ctx = useContext(SiteDataContext)
  if (!ctx) throw new Error('useSiteData must be used inside SiteDataProvider')
  return ctx
}
