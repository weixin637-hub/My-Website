// @ts-check
/**
 * HTML labels that float over the 3D scenes. They are real <button>s, so the
 * scenes stay usable with a keyboard and screen reader. Styling lives in
 * index.css (.galaxy-label*, .vortex-label, .planet-label*).
 */

/**
 * Dot + title (+ optional subtitle) label used by the galaxy and vortex nodes.
 * @param {object} o
 * @param {string} o.title
 * @param {string} [o.subtitle]
 * @param {string} o.ariaLabel
 * @param {string} o.color       CSS colour of the dot.
 * @param {string} o.className
 * @param {() => void} o.onClick
 * @param {() => void} [o.onFocus]
 * @returns {HTMLButtonElement}
 */
export function createNodeLabel({ title, subtitle, ariaLabel, color, className, onClick, onFocus }) {
  const label = document.createElement('button')
  label.type = 'button'
  label.className = className
  label.setAttribute('aria-label', ariaLabel)
  const dot = document.createElement('span')
  dot.className = 'galaxy-label-dot'
  dot.style.background = color
  const text = document.createElement('span')
  text.className = 'galaxy-label-text'
  const titleEl = document.createElement('span')
  titleEl.className = 'galaxy-label-title'
  titleEl.textContent = title
  text.appendChild(titleEl)
  if (subtitle) {
    const sub = document.createElement('span')
    sub.className = 'galaxy-label-sub'
    sub.textContent = subtitle
    text.appendChild(sub)
  }
  label.append(dot, text)
  label.addEventListener('click', onClick)
  if (onFocus) label.addEventListener('focus', onFocus)
  return label
}

/**
 * Two-line label shown above a roadmap planet.
 * @param {object} o
 * @param {string} o.title
 * @param {string} o.subtitle
 * @param {string} o.ariaLabel
 * @param {() => void} o.onClick
 * @returns {HTMLButtonElement}
 */
export function createPlanetLabel({ title, subtitle, ariaLabel, onClick }) {
  const label = document.createElement('button')
  label.type = 'button'
  label.className = 'scene-label planet-label'
  label.setAttribute('aria-label', ariaLabel)
  const titleEl = document.createElement('span')
  titleEl.className = 'planet-label-title'
  titleEl.textContent = title
  const sub = document.createElement('span')
  sub.className = 'planet-label-sub'
  sub.textContent = subtitle
  label.append(titleEl, sub)
  label.addEventListener('click', onClick)
  return label
}
