// @ts-check
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { isSupabaseConfigured } from '../services/supabase'
import { loadCachedContent, saveCachedContent } from '../services/contentCache'
import * as api from '../services/siteApi'
import { chronologicalIndex, insertAt, moveItem, nextPosition } from '../utils/siteRules'

/** @typedef {import('../types').SiteContent} SiteContent */
/** @typedef {import('../types').SiteStatus} SiteStatus */

// Site content lives in Supabase (one shared copy for every visitor).
// status: 'loading' -> 'ready'. If the database can't be reached:
//   'cached' -> the last real content this browser saw is shown (editing paused)
//   'error'  -> no copy available; a "couldn't load" message is shown

/**
 * What `useSiteData()` returns.
 * @typedef {object} SiteDataValue
 * @property {SiteContent | null} data   null only while loading or when nothing could be loaded.
 * @property {SiteStatus} status
 * @property {boolean} ready              Loading finished (content may be live or cached).
 * @property {boolean} offline            Showing the cached copy; editing is paused.
 * @property {() => Promise<void>} reload
 * @property {(patch: Partial<import('../types').Profile>) => Promise<void>} updateProfile
 * @property {(stage: Omit<import('../types').Stage, 'id'>) => Promise<void>} addStage
 * @property {(id: string, patch: Partial<import('../types').Stage>) => Promise<void>} updateStage
 * @property {(id: string) => Promise<void>} deleteStage
 * @property {(id: string, dir: -1 | 1) => Promise<void>} moveStage
 * @property {(cert: Omit<import('../types').Cert, 'id'>) => Promise<void>} addCert
 * @property {(id: string, patch: Partial<import('../types').Cert>) => Promise<void>} updateCert
 * @property {(id: string) => Promise<void>} deleteCert
 * @property {(project: Omit<import('../types').Project, 'id'>) => Promise<void>} addProject
 * @property {(id: string, patch: Partial<import('../types').Project>) => Promise<void>} updateProject
 * @property {(id: string) => Promise<void>} deleteProject
 * @property {(skill: Omit<import('../types').Skill, 'id'>) => Promise<void>} addSkill
 * @property {(id: string, patch: Partial<import('../types').Skill>) => Promise<void>} updateSkill
 * @property {(id: string) => Promise<void>} deleteSkill
 * @property {(file: File) => Promise<void>} setResume
 * @property {() => Promise<void>} removeResume
 */

const SiteDataContext = createContext(/** @type {SiteDataValue | null} */ (null))

const OFFLINE = "Can't save right now: the site couldn't reach the database. Reload and try again."

export function SiteDataProvider({ children }) {
  const [data, setData] = useState(/** @type {SiteContent | null} */ (null))
  const [status, setStatus] = useState(/** @type {SiteStatus} */ ('loading'))
  const dataRef = useRef(data)
  dataRef.current = data
  const statusRef = useRef(status)
  statusRef.current = status

  const reload = useCallback(async () => {
    try {
      if (!isSupabaseConfigured) throw new Error('Supabase connection settings are missing.')
      const fresh = await api.loadSite()
      setData(fresh)
      setStatus('ready')
    } catch (err) {
      console.error('Loading site content failed:', err)
      const cached = dataRef.current ?? loadCachedContent()
      setData(cached)
      setStatus(cached ? 'cached' : 'error')
    }
  }, [])

  // Keep a backup copy of the latest real content (also after every successful edit).
  useEffect(() => {
    if (status === 'ready' && data) saveCachedContent(data)
  }, [data, status])

  useEffect(() => {
    reload()
    // Clean up the browser-only storage used before the back end existed.
    try {
      indexedDB.deleteDatabase('keyval-store')
    } catch {
      /* not available: nothing to clean */
    }
  }, [reload])

  /** Re-read everything from the database without changing the page status. */
  const resync = useCallback(async () => {
    try {
      setData(await api.loadSite())
    } catch (err) {
      console.error('Re-syncing site content after a failed save also failed:', err)
    }
  }, [])

  /**
   * Run a write against the database, then apply the result locally.
   * Some actions take several steps (e.g. create a stage, then save the order).
   * If any step fails, the database may hold part of the change, so the content
   * is reloaded to make the screen match what's really stored, and the error is
   * passed on to the form/toast.
   */
  const write = useCallback(
    async (fn) => {
      if (statusRef.current !== 'ready') throw new Error(OFFLINE)
      try {
        const apply = await fn(dataRef.current)
        setData((d) => ({ ...apply(d), updatedAt: new Date().toISOString() }))
      } catch (err) {
        await resync()
        throw err
      }
    },
    [resync],
  )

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
          const idx = chronologicalIndex(d.stages, stage.start)
          const created = await api.createStage(stage, idx)
          const stages = await api.saveStageOrder(insertAt(d.stages, idx, created))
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
          const ordered = moveItem(
            d.stages,
            d.stages.findIndex((s) => s.id === id),
            dir,
          )
          if (!ordered) return (cur) => cur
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
          const created = await api.createProject(project, nextPosition(d.projects))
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

      addSkill: (skill) =>
        write(async (d) => {
          const created = await api.createSkill(skill, nextPosition(d.skills))
          return (cur) => ({ ...cur, skills: [...cur.skills, created] })
        }),
      updateSkill: (id, patch) =>
        write(async () => {
          const saved = await api.saveSkill(id, patch)
          return (cur) => ({ ...cur, skills: cur.skills.map((s) => (s.id === id ? saved : s)) })
        }),
      deleteSkill: (id) =>
        write(async () => {
          await api.deleteSkillRow(id)
          return (cur) => ({ ...cur, skills: cur.skills.filter((s) => s.id !== id) })
        }),

      setResume: (file) =>
        write(async (d) => {
          const profile = await api.saveResume(d.profile, file)
          return (cur) => ({ ...cur, profile })
        }),
      removeResume: () =>
        write(async (d) => {
          const profile = await api.removeResume(d.profile)
          return (cur) => ({ ...cur, profile })
        }),
    }),
    [reload, write],
  )

  const value = useMemo(
    () => ({ data, status, ready: status !== 'loading', offline: status === 'cached', ...actions }),
    [data, status, actions],
  )
  return <SiteDataContext.Provider value={value}>{children}</SiteDataContext.Provider>
}

/** @returns {SiteDataValue} */
export function useSiteData() {
  const ctx = useContext(SiteDataContext)
  if (!ctx) throw new Error('useSiteData must be used inside SiteDataProvider')
  return ctx
}
