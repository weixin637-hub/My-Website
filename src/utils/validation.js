// @ts-check
/**
 * One home for the site's input rules, used by every form and the login.
 *
 * The database enforces the same limits (CHECK constraints in
 * supabase/01_schema.sql). If you change a limit here, change it there too.
 */

/** Maximum lengths (characters) for each editable field. */
export const LIMITS = /** @type {const} */ ({
  profileName: 60,
  tagline: 100,
  headline: 80,
  imageAlt: 150,
  stageLabel: 40,
  stageSchool: 80,
  stageCourse: 100,
  /** Visible text only; the database allows extra room for HTML tags. */
  stageDescription: 1000,
  certName: 100,
  certIssuer: 80,
  certDescription: 300,
  projectName: 80,
  projectDescription: 500,
  skillName: 40,
  skillCategory: 30,
})

/** Full web address starting with http:// or https:// (no spaces). */
export const isHttpUrl = (/** @type {string} */ value) => /^https?:\/\/\S+$/i.test(value.trim())

/** Simple email shape check (something@something.something). */
export const isEmail = (/** @type {string} */ value) => /^\S+@\S+\.\S+$/.test(value.trim())

/** Optional fields: empty is fine, otherwise it must be a valid URL / email. */
export const isOptionalHttpUrl = (/** @type {string} */ value) => !value.trim() || isHttpUrl(value)
export const isOptionalEmail = (/** @type {string} */ value) => !value.trim() || isEmail(value)

/** Shared error messages, so every form words things the same way. */
export const MESSAGES = {
  url: 'Enter a full URL starting with https://',
  email: 'Enter a valid email address.',
  /** @param {number} max */
  tooLong: (max) => `Keep this to ${max.toLocaleString()} characters or fewer.`,
}
