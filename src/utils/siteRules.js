// @ts-check
/**
 * Pure rules for ordering site content. Kept separate from React state
 * (SiteDataContext) and from database calls (siteApi), so they are easy to read,
 * reuse and test.
 */

/** @typedef {import('../types').Stage} Stage */

/**
 * Where a new stage belongs by date: before the first stage that starts later.
 * Stages without a start date sort last. The owner can reorder afterwards (PRD R-7).
 * @param {Stage[]} stages
 * @param {string} start  'YYYY-MM' or ''
 * @returns {number}
 */
export function chronologicalIndex(stages, start) {
  const key = start || '9999'
  const idx = stages.findIndex((s) => (s.start || '9999') > key)
  return idx === -1 ? stages.length : idx
}

/**
 * Copy of `list` with `item` inserted at `index`.
 * @template T
 * @param {T[]} list
 * @param {number} index
 * @param {T} item
 * @returns {T[]}
 */
export function insertAt(list, index, item) {
  const copy = [...list]
  copy.splice(index, 0, item)
  return copy
}

/**
 * Copy of `list` with the item at `index` swapped one step earlier (-1) or
 * later (+1), or null when it can't move that way.
 * @template T
 * @param {T[]} list
 * @param {number} index
 * @param {-1 | 1} direction
 * @returns {T[] | null}
 */
export function moveItem(list, index, direction) {
  const target = index + direction
  if (index < 0 || target < 0 || target >= list.length) return null
  const copy = [...list]
  ;[copy[index], copy[target]] = [copy[target], copy[index]]
  return copy
}

/**
 * Copy of `items` sorted by their 'YYYY-MM' `date`; items without a date go last.
 * @template {{ date?: string }} T
 * @param {T[]} items
 * @param {'newest' | 'oldest'} order
 * @returns {T[]}
 */
export function sortByDate(items, order) {
  const dir = order === 'oldest' ? 1 : -1
  return [...items].sort((a, b) => {
    if (!a.date && !b.date) return 0
    if (!a.date) return 1
    if (!b.date) return -1
    return a.date < b.date ? -dir : a.date > b.date ? dir : 0
  })
}

/**
 * Position number for an item added at the end.
 * @param {{ position?: number }[]} items
 * @returns {number}
 */
export function nextPosition(items) {
  return items.reduce((max, item) => Math.max(max, item.position ?? 0), -1) + 1
}

/**
 * Whether a project is a real, named one. A name with no letters or numbers (like
 * "????") is a "coming soon" placeholder, so it doesn't count as done.
 * @param {{ name: string }} project
 */
export function isFinishedProject(project) {
  return /[\p{L}\p{N}]/u.test(project.name)
}
