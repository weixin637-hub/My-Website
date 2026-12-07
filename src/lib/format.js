// @ts-check
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** "2025-04" -> "Apr 2025". Returns "" for empty input. */
export function formatMonth(value) {
  if (!value) return ''
  const [y, m] = value.split('-')
  const idx = Number(m) - 1
  return MONTHS[idx] ? `${MONTHS[idx]} ${y}` : y
}

/** Period label for a roadmap stage. */
export function formatPeriod(stage) {
  const start = formatMonth(stage.start)
  const end = stage.endPresent ? 'Present' : formatMonth(stage.end)
  if (start && end) return `${start} – ${end}`
  return start || end || ''
}

export function formatDateTime(iso) {
  if (!iso) return ''
  try {
    return new Date(iso).toLocaleString(undefined, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    })
  } catch {
    return ''
  }
}

export function plural(n, one, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`
}

export function uid(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
}

/** Plain-text length of an HTML string (for rich-text character limits). */
export function textLength(html) {
  if (!html) return 0
  const div = document.createElement('div')
  div.innerHTML = html
  return (div.textContent || '').trim().length
}

/** Display name for each roadmap stage status. @type {Record<import('../types').StageStatus, string>} */
export const STATUS_LABEL = {
  completed: 'Completed',
  current: 'Current',
  future: 'Future goal',
}

/** Accent colours used for planets / nodes, picked by index. */
export const PALETTE = ['#8b5cf6', '#38bdf8', '#f472b6', '#f59e0b', '#34d399', '#c084fc', '#fb7185', '#60a5fa']
