// @ts-check
/**
 * Turn Supabase errors into plain-language messages for the owner.
 *
 * Errors are recognised by their codes and HTTP statuses, which Supabase keeps
 * stable, not by their English wording. The original error is always logged
 * so the real cause can still be diagnosed from the browser console.
 */

const MESSAGES = {
  network: 'Could not reach the server. Check your connection and try again.',
  notAllowed: "You're not allowed to make this change. Try signing in again.",
  invalid: "Some details aren't valid. Check the form and try again.",
  tooLarge: 'That image is too large (max 5 MB).',
  badType: 'Only JPG, PNG or WebP images are allowed.',
  saveFailed: 'Could not save your changes. Please try again.',
  generic: 'Something went wrong. Please try again.',
  tooManyAttempts: 'Too many attempts. Please wait a minute and try again.',
  notConfirmed: "This account hasn't been confirmed yet. Confirm it in Supabase (Authentication → Users).",
  wrongLogin: 'Incorrect email or password.',
  signInFailed: 'Sign-in failed. Please try again.',
  wrongCode: "That code didn't work. Enter the newest 6-digit code from your authenticator app.",
  codeExpired: 'That code expired. Enter the newest one from your authenticator app.',
  twoStepUnavailable: 'Two-step login is switched off for this project. Turn on "Authenticator app (TOTP)" in Supabase (Authentication → Multi-Factor).',
}

/** Postgres error codes (https://www.postgresql.org/docs/current/errcodes-appendix.html). */
const PG = {
  insufficientPrivilege: '42501', // Row Level Security said no
  checkViolation: '23514', // a CHECK rule (e.g. text length) failed
  notNullViolation: '23502',
  stringTooLong: '22001',
  invalidText: '22P02',
}
/** PostgREST error code for an expired or invalid sign-in token. */
const JWT_EXPIRED = 'PGRST301'

/** True when the request never reached Supabase (offline, DNS, blocked). @param {any} error @param {number} [httpStatus] */
function isNetworkError(error, httpStatus) {
  if (httpStatus === 0) return true // PostgREST reports a failed fetch as status 0
  if (error?.name === 'StorageUnknownError') return true // storage: fetch itself failed
  if (error?.name === 'AuthRetryableFetchError' && !error.status) return true
  return error instanceof TypeError // a bare fetch() failure
}

/**
 * Error from a database or storage request.
 * @param {any} error
 * @param {number} [httpStatus]  The response status, when the caller has it.
 * @returns {Error}
 */
export function friendlyDataError(error, httpStatus) {
  console.error('[siteApi]', error)
  if (!error) return new Error(MESSAGES.generic)
  if (isNetworkError(error, httpStatus)) return new Error(MESSAGES.network)

  const code = String(error.code ?? '')
  const status = Number(error.status ?? httpStatus ?? 0)
  // Storage puts its own status in `statusCode` (a string such as "413").
  const storageStatus = String(error.statusCode ?? '')

  if (code === PG.insufficientPrivilege || code === JWT_EXPIRED || status === 401 || status === 403)
    return new Error(MESSAGES.notAllowed)
  if (storageStatus === '413' || status === 413) return new Error(MESSAGES.tooLarge)
  if (storageStatus === '415' || status === 415) return new Error(MESSAGES.badType)
  if ([PG.checkViolation, PG.notNullViolation, PG.stringTooLong, PG.invalidText].includes(code))
    return new Error(MESSAGES.invalid)
  return new Error(MESSAGES.saveFailed)
}

/**
 * Error from signing in.
 * @param {any} error  An AuthError from supabase-js.
 * @returns {string}
 */
export function friendlyAuthError(error) {
  console.error('[auth]', error)
  if (!error) return MESSAGES.generic
  if (isNetworkError(error)) return MESSAGES.network
  if (error.code === 'over_request_rate_limit' || error.code === 'over_email_send_rate_limit' || error.status === 429)
    return MESSAGES.tooManyAttempts
  if (error.code === 'email_not_confirmed') return MESSAGES.notConfirmed
  if (error.code === 'invalid_credentials') return MESSAGES.wrongLogin
  if (error.code === 'mfa_verification_failed' || error.code === 'mfa_verification_rejected') return MESSAGES.wrongCode
  if (error.code === 'mfa_challenge_expired') return MESSAGES.codeExpired
  if (error.code === 'mfa_totp_enroll_not_enabled' || error.code === 'mfa_totp_verify_not_enabled') return MESSAGES.twoStepUnavailable
  return MESSAGES.signInFailed
}
