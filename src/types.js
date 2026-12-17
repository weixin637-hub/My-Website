// @ts-check
/**
 * Shared data shapes for the whole site (JSDoc types, checked by `npm run typecheck`).
 *
 * Two families:
 *  - App types (camelCase): what pages, forms and the store work with.
 *  - Row types (snake_case): exactly what the Supabase tables hold
 *    (see supabase/01_schema.sql). siteApi.js converts between the two.
 *
 * This file has no runtime code apart from the constant lists below.
 */

/** Roadmap stage statuses by name; use these instead of typing the strings. */
export const STAGE_STATUS = /** @type {const} */ ({ COMPLETED: 'completed', CURRENT: 'current', FUTURE: 'future' })

/** Allowed roadmap stage statuses in display order (mirrors the CHECK constraint in 01_schema.sql). */
export const STAGE_STATUSES = /** @type {const} */ ([STAGE_STATUS.COMPLETED, STAGE_STATUS.CURRENT, STAGE_STATUS.FUTURE])

/** Loading state of the site content (see SiteDataContext). */
export const SITE_STATUSES = /** @type {const} */ (['loading', 'ready', 'cached', 'error'])

/** @typedef {typeof STAGE_STATUSES[number]} StageStatus */
/** @typedef {typeof SITE_STATUSES[number]} SiteStatus */

// ----------------------------------------------------------------- app types

/**
 * @typedef {object} ProfileLinks
 * @property {string} linkedin  Full URL or ''.
 * @property {string} github    Full URL or ''.
 * @property {string} email     Email address or ''.
 */

/**
 * @typedef {object} Profile
 * @property {string} name
 * @property {string} tagline
 * @property {string} [headline]      Sentence under the name on the cover page; '' hides it. Missing until
 *                                    supabase/06_headline.sql has run.
 * @property {string | null} avatar   Image URL, data: URL while uploading, or null.
 * @property {string} avatarAlt
 * @property {string} about           Sanitised HTML.
 * @property {ProfileLinks} links
 * @property {string | null} resume    Public URL of the resume PDF, or null.
 */

/**
 * @typedef {object} Stage
 * @property {string} id
 * @property {number} [position]      Owner's custom order (0 = first).
 * @property {string} label
 * @property {string} school
 * @property {string} course
 * @property {string} start           'YYYY-MM'
 * @property {string} end             'YYYY-MM' or ''
 * @property {boolean} endPresent
 * @property {StageStatus} status
 * @property {string} description     Sanitised HTML.
 * @property {string | null} image
 * @property {string} imageAlt
 */

/**
 * @typedef {object} Cert
 * @property {string} id
 * @property {string} name
 * @property {string} issuer
 * @property {string} date            'YYYY-MM' or ''
 * @property {string} link            Full URL or ''.
 * @property {string} description
 * @property {string} image
 * @property {string} imageAlt
 */

/**
 * @typedef {object} Project
 * @property {string} id
 * @property {number} [position]
 * @property {string} name
 * @property {string} description
 * @property {string} link            Full URL or ''.
 */

/**
 * @typedef {object} Skill
 * @property {string} id
 * @property {number} [position]
 * @property {string} name
 * @property {string} category        '' when uncategorised.
 */

/**
 * @typedef {object} SiteContent
 * @property {string} updatedAt       ISO timestamp of the newest change.
 * @property {Profile} profile
 * @property {Stage[]} stages
 * @property {Cert[]} certs
 * @property {Project[]} projects
 * @property {Skill[]} skills
 */

// ----------------------------------------------------------------- row types

/**
 * @typedef {object} ProfileRow
 * @property {number} id
 * @property {string} name
 * @property {string} tagline
 * @property {string} about_html
 * @property {string | null} avatar_url
 * @property {string} avatar_alt
 * @property {string} linkedin_url
 * @property {string} github_url
 * @property {string} email
 * @property {string} [headline]       Missing until supabase/06_headline.sql has run.
 * @property {string | null} [resume_url]  Missing until supabase/05_skills_resume.sql has run.
 * @property {string} updated_at
 */

/**
 * @typedef {object} StageRow
 * @property {string} id
 * @property {number} position
 * @property {string} label
 * @property {string} school
 * @property {string} course
 * @property {string} start_month
 * @property {string} end_month
 * @property {boolean} end_present
 * @property {StageStatus} status
 * @property {string} description_html
 * @property {string | null} image_url
 * @property {string} image_alt
 * @property {string} created_at
 * @property {string} updated_at
 */

/**
 * @typedef {object} CertRow
 * @property {string} id
 * @property {string} name
 * @property {string} issuer
 * @property {string} date_obtained
 * @property {string} link
 * @property {string} description
 * @property {string} image_url
 * @property {string} image_alt
 * @property {string} created_at
 * @property {string} updated_at
 */

/**
 * @typedef {object} ProjectRow
 * @property {string} id
 * @property {number} position
 * @property {string} name
 * @property {string} description
 * @property {string} link
 * @property {string} created_at
 * @property {string} updated_at
 */

/**
 * @typedef {object} SkillRow
 * @property {string} id
 * @property {number} position
 * @property {string} name
 * @property {string} category
 * @property {string} created_at
 * @property {string} updated_at
 */

export {}
