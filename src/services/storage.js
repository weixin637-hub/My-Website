// @ts-check
// Images in Supabase Storage (bucket "site-images"): upload, delete, and
// saving a row together with a newly picked image.
import { db } from './supabase'
import { friendlyDataError } from './errors'

const BUCKET = 'site-images'

const publicPrefix = () => {
  const { data } = db().storage.from(BUCKET).getPublicUrl('')
  return data.publicUrl
}

/** Images picked in a form arrive as data: URLs (already resized to WebP). */
const needsUpload = (value) => typeof value === 'string' && value.startsWith('data:image/') && !value.startsWith('data:image/svg')

async function uploadImage(dataUrl, folder) {
  const blob = await (await fetch(dataUrl)).blob()
  const ext = blob.type === 'image/webp' ? 'webp' : blob.type === 'image/png' ? 'png' : 'jpg'
  const path = `${folder}/${crypto.randomUUID()}.${ext}`
  const { error } = await db().storage.from(BUCKET).upload(path, blob, {
    contentType: blob.type,
    cacheControl: '31536000',
    upsert: false,
  })
  if (error) throw friendlyDataError(error)
  return db().storage.from(BUCKET).getPublicUrl(path).data.publicUrl
}

/**
 * Delete an image we uploaded earlier. Best effort: it never fails the save that
 * triggered it, but any problem is logged so leftover files can be spotted.
 */
export async function removeImage(url) {
  if (typeof url !== 'string') return
  const prefix = publicPrefix()
  if (!url.startsWith(prefix)) return // sample SVGs / external links aren't ours to delete
  const path = decodeURIComponent(url.slice(prefix.length).replace(/^\/+/, ''))
  if (!path) return
  try {
    const { error } = await db().storage.from(BUCKET).remove([path])
    if (error) console.warn(`[storage] Could not delete image "${path}":`, error.message)
  } catch (err) {
    console.warn(`[storage] Could not delete image "${path}":`, err)
  }
}

/**
 * Run a database save that may need a newly picked image. If an image is
 * uploaded but the save then fails, the upload is deleted again so no orphan
 * file is left in storage.
 * @template T
 * @param {string | null | undefined} value  Image value from the form (data: URL, existing URL or null).
 * @param {string} folder                    Storage folder for new uploads.
 * @param {(imageUrl: string | null | undefined) => Promise<T>} save
 * @returns {Promise<T>}
 */
export async function saveWithImage(value, folder, save) {
  const uploaded = needsUpload(value) ? await uploadImage(value, folder) : null
  try {
    return await save(uploaded ?? value)
  } catch (err) {
    if (uploaded) await removeImage(uploaded)
    throw err
  }
}

// ---------------------------------------------------------------- documents
// The resume PDF lives in its own bucket, "site-documents", which only accepts
// PDFs up to 10 MB (supabase/05_skills_resume.sql). The checks below give a
// clear message before uploading; the bucket enforces the same rules.

const DOC_BUCKET = 'site-documents'
export const RESUME_MAX_BYTES = 10 * 1024 * 1024

/**
 * Why a picked file can't be used as the resume, or '' if it's fine.
 * Reads the first bytes too, so a renamed non-PDF file is caught.
 * @param {File} file
 * @returns {Promise<string>}
 */
export async function resumeFileProblem(file) {
  if (!file) return 'Choose a PDF file.'
  const looksPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name)
  if (!looksPdf) return 'Only PDF files can be used as your resume.'
  if (file.size > RESUME_MAX_BYTES) return 'That PDF is too large (max 10 MB).'
  if (file.size < 5) return "That file is empty, so it can't be your resume."
  const head = new Uint8Array(await file.slice(0, 5).arrayBuffer())
  if (String.fromCharCode(...head) !== '%PDF-') return "That file isn't a real PDF. Export your resume as a PDF and try again."
  return ''
}

/**
 * Upload the resume PDF under a new random name and return its public URL.
 * @param {File} file
 * @returns {Promise<string>}
 */
export async function uploadResume(file) {
  const problem = await resumeFileProblem(file)
  if (problem) throw new Error(problem)
  const path = `resume/${crypto.randomUUID()}.pdf`
  const { error } = await db().storage.from(DOC_BUCKET).upload(path, file, {
    contentType: 'application/pdf',
    cacheControl: '31536000',
    upsert: false,
  })
  if (error) {
    const status = String(/** @type {any} */ (error).statusCode ?? '')
    if (status === '413') throw new Error('That PDF is too large (max 10 MB).')
    if (status === '415') throw new Error('Only PDF files can be used as your resume.')
    if (status === '404' || /bucket not found/i.test(error.message)) {
      throw new Error('The resume storage isn\'t set up yet. Run supabase/05_skills_resume.sql in Supabase first.')
    }
    throw friendlyDataError(error)
  }
  return db().storage.from(DOC_BUCKET).getPublicUrl(path).data.publicUrl
}

/** Delete a document we uploaded earlier. Best effort, like removeImage(). */
export async function removeDocument(url) {
  if (typeof url !== 'string') return
  const { data } = db().storage.from(DOC_BUCKET).getPublicUrl('')
  if (!url.startsWith(data.publicUrl)) return
  const path = decodeURIComponent(url.slice(data.publicUrl.length).replace(/^\/+/, ''))
  if (!path) return
  try {
    const { error } = await db().storage.from(DOC_BUCKET).remove([path])
    if (error) console.warn(`[storage] Could not delete document "${path}":`, error.message)
  } catch (err) {
    console.warn(`[storage] Could not delete document "${path}":`, err)
  }
}

/**
 * Link that downloads the PDF (Supabase sends it as an attachment) under a
 * friendly file name instead of its random storage name.
 * @param {string} url       Public URL of the PDF.
 * @param {string} fileName  e.g. "Wei-Xin-Resume.pdf"
 */
export function downloadUrl(url, fileName) {
  const u = new URL(url)
  u.searchParams.set('download', fileName)
  return u.toString()
}
