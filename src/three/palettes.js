// @ts-check
/** Every colour palette used by the 3D scenes, in one place. */

/** Roadmap globes: deep / mid / hot colours per planet, repeating. */
export const GLOBE_THEMES = [
  { deep: '#0c2f7a', mid: '#3cc8e8', hot: '#ff9466' },
  { deep: '#2a1470', mid: '#8b7bff', hot: '#ff79d2' },
  { deep: '#0b4e5c', mid: '#55e6cb', hot: '#ffcf70' },
  { deep: '#4a1048', mid: '#ff6fae', hot: '#ffc08a' },
  { deep: '#132a72', mid: '#6aa6ff', hot: '#f3a0ff' },
  { deep: '#1d3d6b', mid: '#7fd7ff', hot: '#ffb86b' },
]

/** A stage's signature colour, the same in the Journey and Timeline views. @param {number} index */
export function stageColor(index) {
  return GLOBE_THEMES[index % GLOBE_THEMES.length].mid
}

/** Certificate stars in the galaxy. */
export const CERT_NODE_COLORS = ['#ffd6a5', '#ffb3e6', '#c8b6ff', '#a5f3fc', '#fde68a', '#fbcfe8']

/** Project nodes inside the vortex core. */
export const VORTEX_NODE_COLORS = ['#bff4ff', '#ffffff', '#ffd6f5', '#d4ffd0', '#fff1b8']
