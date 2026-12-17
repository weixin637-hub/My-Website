// @ts-check
// Converting between the site's objects (camelCase, used by pages and forms)
// and the Supabase table rows (snake_case). Pure functions, no network.

/** @typedef {import('../types').Profile} Profile */
/** @typedef {import('../types').ProfileLinks} ProfileLinks */
/** @typedef {import('../types').Stage} Stage */
/** @typedef {import('../types').Cert} Cert */
/** @typedef {import('../types').Project} Project */
/** @typedef {import('../types').Skill} Skill */
/** @typedef {import('../types').ProfileRow} ProfileRow */
/** @typedef {import('../types').StageRow} StageRow */
/** @typedef {import('../types').CertRow} CertRow */
/** @typedef {import('../types').ProjectRow} ProjectRow */
/** @typedef {import('../types').SkillRow} SkillRow */

/**
 * Which app field is stored in which column. Typed, so a misspelt field or
 * column name is caught by `npm run typecheck` instead of silently not saving.
 * @template A, R
 * @typedef {{ [K in keyof A]?: keyof R }} FieldMap
 */

/** @param {ProfileRow} r @returns {Profile} */
export const profileFromRow = (r) => ({
  name: r.name,
  tagline: r.tagline,
  headline: r.headline,
  avatar: r.avatar_url,
  avatarAlt: r.avatar_alt,
  about: r.about_html,
  links: { linkedin: r.linkedin_url, github: r.github_url, email: r.email },
  resume: r.resume_url ?? null,
})

/** @param {StageRow} r @returns {Stage} */
export const stageFromRow = (r) => ({
  id: r.id,
  position: r.position,
  label: r.label,
  school: r.school,
  course: r.course,
  start: r.start_month,
  end: r.end_month,
  endPresent: r.end_present,
  status: r.status,
  description: r.description_html,
  image: r.image_url,
  imageAlt: r.image_alt,
})

/** @param {CertRow} r @returns {Cert} */
export const certFromRow = (r) => ({
  id: r.id,
  name: r.name,
  issuer: r.issuer,
  date: r.date_obtained,
  link: r.link,
  description: r.description,
  image: r.image_url,
  imageAlt: r.image_alt,
})

/** @param {ProjectRow} r @returns {Project} */
export const projectFromRow = (r) => ({
  id: r.id,
  position: r.position,
  name: r.name,
  description: r.description,
  link: r.link,
})

/** @param {SkillRow} r @returns {Skill} */
export const skillFromRow = (r) => ({
  id: r.id,
  position: r.position,
  name: r.name,
  category: r.category,
})

/**
 * Copy only the fields that are present, so partial updates stay partial.
 * @template A, R
 * @param {Partial<A>} src
 * @param {FieldMap<A, R>} map
 * @returns {Partial<R>}
 */
function pick(src, map) {
  /** @type {Record<string, unknown>} */
  const out = {}
  for (const [from, to] of Object.entries(map)) {
    const value = src[/** @type {keyof A} */ (from)]
    if (value !== undefined) out[/** @type {string} */ (to)] = value
  }
  return /** @type {Partial<R>} */ (out)
}

/** @type {FieldMap<Profile, ProfileRow>} */
const PROFILE_FIELDS = {
  name: 'name',
  tagline: 'tagline',
  headline: 'headline',
  avatar: 'avatar_url',
  avatarAlt: 'avatar_alt',
  about: 'about_html',
  resume: 'resume_url',
}
/** @type {FieldMap<ProfileLinks, ProfileRow>} */
const LINK_FIELDS = { linkedin: 'linkedin_url', github: 'github_url', email: 'email' }
/** @type {FieldMap<Stage, StageRow>} */
const STAGE_FIELDS = {
  position: 'position',
  label: 'label',
  school: 'school',
  course: 'course',
  start: 'start_month',
  end: 'end_month',
  endPresent: 'end_present',
  status: 'status',
  description: 'description_html',
  image: 'image_url',
  imageAlt: 'image_alt',
}
/** @type {FieldMap<Cert, CertRow>} */
const CERT_FIELDS = {
  name: 'name',
  issuer: 'issuer',
  date: 'date_obtained',
  link: 'link',
  description: 'description',
  image: 'image_url',
  imageAlt: 'image_alt',
}
/** @type {FieldMap<Project, ProjectRow>} */
const PROJECT_FIELDS = { position: 'position', name: 'name', description: 'description', link: 'link' }
/** @type {FieldMap<Skill, SkillRow>} */
const SKILL_FIELDS = { position: 'position', name: 'name', category: 'category' }

/** @param {Partial<Profile>} p @returns {Partial<ProfileRow>} */
export function profileToRow(p) {
  const row = pick(p, PROFILE_FIELDS)
  if (p.links) Object.assign(row, pick(p.links, LINK_FIELDS))
  return row
}
/** @param {Partial<Stage>} s */
export const stageToRow = (s) => pick(s, STAGE_FIELDS)
/** @param {Partial<Cert>} c */
export const certToRow = (c) => pick(c, CERT_FIELDS)
/** @param {Partial<Project>} p */
export const projectToRow = (p) => pick(p, PROJECT_FIELDS)
/** @param {Partial<Skill>} s */
export const skillToRow = (s) => pick(s, SKILL_FIELDS)
