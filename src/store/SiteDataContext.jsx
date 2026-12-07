import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { SAMPLE_DATA } from '../data/sampleData'
import { isSupabaseConfigured } from '../lib/supabase'
import * as api from '../lib/siteApi'

// Site content now lives in Supabase (one shared copy for every visitor).
// status: 'loading' -> 'ready', or 'fallback' when the database can't be reached
// (then the built-in sample content is shown and editing is paused).

const SiteDataContext = createContext(null)

const OFFLINE = "Can't save right now: the site couldn't reach the database. Reload and try again."

export function SiteDataProvider({ children }) {
  const [data, setData] = useState(null)
  const [status, setStatus] = useState('loading')
  const dataRef = useRef(data)
  dataRef.current = data
  const statusRef = useRef(status)
  statusRef.current = status

  const reload = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setData(SAMPLE_DATA)
      setStatus('fallback')
      return
    }
    try {
      const fresh = await api.loadSite()
      setData(fresh)
      setStatus('ready')
    } catch (err) {
      console.error('Loading site content failed:', err)
      setData((d) => d ?? SAMPLE_DATA)
      setStatus('fallback')
    }
  }, [])

  useEffect(() => {
    reload()
    // Clean up the browser-only storage used before the back end existed.
    try {
      indexedDB.deleteDatabase('keyval-store')
    } catch {
      /* not available: nothing to clean */
    }
  }, [reload])

  /** Run a write against the database, then apply the result locally. */
  const write = useCallback(async (fn) => {
    if (statusRef.current !== 'ready') throw new Error(OFFLINE)
    const apply = await fn(dataRef.current)
    setData((d) => ({ ...apply(d), updatedAt: new Date().toISOString() }))
  }, [])

  const actions = useMemo(
    () => ({
      reload,

      updateProfile: (patch) =>
        write(async (d) => {
          const { profile } = await api.saveProfile(d.profile, patch)
          return (cur) => ({ ...cur, profile })
        }),

      addStage: (stage) =>
        write(async (d) => {
          // Insert in chronological position; the owner can reorder afterwards (R-7).
          let idx = d.stages.findIndex((s) => (s.start || '9999') > (stage.start || '9999'))
          if (idx === -1) idx = d.stages.length
          const created = await api.createStage(stage, idx)
          const ordered = [...d.stages]
          ordered.splice(idx, 0, created)
          const stages = await api.saveStageOrder(ordered)
          return (cur) => ({ ...cur, stages })
        }),
      updateStage: (id, patch) =>
        write(async (d) => {
          const saved = await api.saveStage(
            d.stages.find((s) => s.id === id),
            patch,
          )
          return (cur) => ({ ...cur, stages: cur.stages.map((s) => (s.id === id ? saved : s)) })
        }),
      deleteStage: (id) =>
        write(async (d) => {
          await api.deleteStageRow(d.stages.find((s) => s.id === id))
          return (cur) => ({ ...cur, stages: cur.stages.filter((s) => s.id !== id) })
        }),
      moveStage: (id, dir) =>
        write(async (d) => {
          const ordered = [...d.stages]
          const i = ordered.findIndex((s) => s.id === id)
          const j = i + dir
          if (i < 0 || j < 0 || j >= ordered.length) return (cur) => cur
          ;[ordered[i], ordered[j]] = [ordered[j], ordered[i]]
          const stages = await api.saveStageOrder(ordered)
          return (cur) => ({ ...cur, stages })
        }),

      addCert: (cert) =>
        write(async () => {
          const created = await api.createCert(cert)
          return (cur) => ({ ...cur, certs: [created, ...cur.certs] })
        }),
      updateCert: (id, patch) =>
        write(async (d) => {
          const saved = await api.saveCert(
            d.certs.find((c) => c.id === id),
            patch,
          )
          return (cur) => ({ ...cur, certs: cur.certs.map((c) => (c.id === id ? saved : c)) })
        }),
      deleteCert: (id) =>
        write(async (d) => {
          await api.deleteCertRow(d.certs.find((c) => c.id === id))
          return (cur) => ({ ...cur, certs: cur.certs.filter((c) => c.id !== id) })
        }),

      addProject: (project) =>
        write(async (d) => {
          const position = d.projects.reduce((m, p) => Math.max(m, p.position ?? 0), -1) + 1
          const created = await api.createProject(project, position)
          return (cur) => ({ ...cur, projects: [...cur.projects, created] })
        }),
      updateProject: (id, patch) =>
        write(async () => {
          const saved = await api.saveProject(id, patch)
          return (cur) => ({ ...cur, projects: cur.projects.map((p) => (p.id === id ? saved : p)) })
        }),
      deleteProject: (id) =>
        write(async () => {
          await api.deleteProjectRow(id)
          return (cur) => ({ ...cur, projects: cur.projects.filter((p) => p.id !== id) })
        }),
    }),
    [reload, write],
  )

  const value = useMemo(
    () => ({ data, status, ready: status !== 'loading', offline: status === 'fallback', ...actions }),
    [data, status, actions],
  )
  return <SiteDataContext.Provider value={value}>{children}</SiteDataContext.Provider>
}

export function useSiteData() {
  const ctx = useContext(SiteDataContext)
  if (!ctx) throw new Error('useSiteData must be used inside SiteDataProvider')
  return ctx
}
