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
