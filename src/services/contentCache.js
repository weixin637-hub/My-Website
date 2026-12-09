// @ts-check

/**
 * Remembers the last site content that was successfully loaded from the
 * database, in this browser only. If Supabase can't be reached later (outage,
 * paused free project), returning visitors still see the real content instead
 * of nothing. No fake/sample content is ever used.
 */

const KEY = 'weixin-site-cache-v1'

/** @typedef {import('../types').SiteContent} SiteContent */

/** @param {SiteContent} content */
export function saveCachedContent(content) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ savedAt: new Date().toISOString(), content }))
  } catch (err) {
    // Storage full or disabled (e.g. private mode): the site still works, just without a backup copy.
    console.warn('[contentCache] Could not save a backup copy of the content:', err)
  }
}

/** @returns {SiteContent | null} */
export function loadCachedContent() {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    const c = parsed?.content
    // Only trust a copy that has the expected shape.
    if (c && c.profile && Array.isArray(c.stages) && Array.isArray(c.certs) && Array.isArray(c.projects)) {
      // Copies saved before the Skills page existed have no skills list.
      return { ...c, skills: Array.isArray(c.skills) ? c.skills : [] }
    }
    console.warn('[contentCache] Ignoring a backup copy with an unexpected shape.')
    return null
  } catch (err) {
    console.warn('[contentCache] Could not read the backup copy:', err)
    return null
  }
}
