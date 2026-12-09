// @ts-check
/**
 * Colours for skill categories, shared by the galaxy scene and the list view
 * so a category looks the same everywhere. Warm golds first, to suit the
 * golden galaxy, then a few cooler accents for contrast.
 */
export const SKILL_COLORS = ['#ffd36b', '#ff9f43', '#fff1c2', '#ffb3c7', '#b8f0ff', '#c9ff9e', '#d9c2ff', '#ffc999']

/**
 * Categories in the order they first appear (uncategorised skills last) and
 * the colour of each.
 * @param {{ category: string }[]} skills
 * @returns {{ categories: string[], colorOf: (category: string) => string }}
 */
export function skillCategories(skills) {
  const named = [...new Set(skills.map((s) => s.category.trim()).filter(Boolean))]
  const categories = skills.some((s) => !s.category.trim()) ? [...named, ''] : named
  const colors = new Map(categories.map((c, i) => [c, SKILL_COLORS[i % SKILL_COLORS.length]]))
  return { categories, colorOf: (category) => colors.get(category.trim()) ?? SKILL_COLORS[0] }
}

/** Display name for a category ('' = no category). @param {string} category */
export const categoryName = (category) => category.trim() || 'Other'
