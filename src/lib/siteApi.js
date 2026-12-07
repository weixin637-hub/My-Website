// @ts-check
import { supabase } from './supabase'

// Data layer between the site (camelCase objects used by the pages/forms) and
// the Supabase tables (snake_case rows). Reads are public; every write is
// checked by Row Level Security in the database, so only the owner succeeds.

/** @typedef {import('../types').Profile} Profile */
/** @typedef {import('../types').ProfileLinks} ProfileLinks */
/** @typedef {import('../types').Stage} Stage */
/** @typedef {import('../types').Cert} Cert */
/** @typedef {import('../types').Project} Project */
/** @typedef {import('../types').SiteContent} SiteContent */
/** @typedef {import('../types').ProfileRow} ProfileRow */
/** @typedef {import('../types').StageRow} StageRow */
/** @typedef {import('../types').CertRow} CertRow */
/** @typedef {import('../types').ProjectRow} ProjectRow */

/**
 * Which app field is stored in which column. Typed, so a misspelt field or
 * column name is caught by `npm run typecheck` instead of silently not saving.
 * @template A, R
 * @typedef {{ [K in keyof A]?: keyof R }} FieldMap
 */

const BUCKET = 'site-images'

/** The Supabase client, or a clear error if the connection settings are missing. */
function db() {
  if (!supabase) throw new Error("The site isn't connected to its database (Supabase settings are missing).")
  return supabase
}

/* ------------------------------------------------------------------ */
/* Row <-> app mapping                                                 */
/* ------------------------------------------------------------------ */

/** @param {ProfileRow} r @returns {Profile} */
const profileFromRow = (r) => ({
  name: r.name,
  tagline: r.tagline,
  avatar: r.avatar_url,
  avatarAlt: r.avatar_alt,
  about: r.about_html,
  links: { linkedin: r.linkedin_url, github: r.github_url, email: r.email },
})

/** @param {StageRow} r @returns {Stage} */
const stageFromRow = (r) => ({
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
const certFromRow = (r) => ({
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
const projectFromRow = (r) => ({
  id: r.id,
  position: r.position,
  name: r.name,
  description: r.description,
  link: r.link,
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
const PROFILE_FIELDS = { name: 'name', tagline: 'tagline', avatar: 'avatar_url', avatarAlt: 'avatar_alt', about: 'about_html' }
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

/** @param {Partial<Profile>} p @returns {Partial<ProfileRow>} */
function profileToRow(p) {
  const row = pick(p, PROFILE_FIELDS)
  if (p.links) Object.assign(row, pick(p.links, LINK_FIELDS))
  return row
}
/** @param {Partial<Stage>} s */
const stageToRow = (s) => pick(s, STAGE_FIELDS)
/** @param {Partial<Cert>} c */
const certToRow = (c) => pick(c, CERT_FIELDS)
/** @param {Partial<Project>} p */
const projectToRow = (p) => pick(p, PROJECT_FIELDS)

/* ------------------------------------------------------------------ */
/* Errors                                                              */
/* ------------------------------------------------------------------ */

/**
 * Turn a Supabase/network error into a message fit for the owner, while
 * keeping the original in the console so real causes can still be diagnosed.
 */
function friendly(error) {
  console.error('[siteApi]', error)
  if (!error) return new Error('Something went wrong. Please try again.')
  const msg = error.message || ''
  if (error.code === '42501' || /row-level security|permission denied|Unauthorized/i.test(msg))
    return new Error("You're not allowed to make this change. Try signing in again.")
  if (error.code === '23514' || error.code === '23502') return new Error("Some details aren't valid. Check the form and try again.")
  if (/payload too large|exceeded the maximum allowed size/i.test(msg)) return new Error('That image is too large (max 5 MB).')
  if (/mime type|invalid_mime_type/i.test(msg)) return new Error('Only JPG, PNG or WebP images are allowed.')
  if (/fetch|network/i.test(msg)) return new Error('Could not reach the server. Check your connection and try again.')
  return new Error('Could not save your changes. Please try again.')
}

async function run(query) {
  const { data, error } = await query
  if (error) throw friendly(error)
  return data
}

/* ------------------------------------------------------------------ */
/* Images (Supabase Storage)                                           */
/* ------------------------------------------------------------------ */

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
  if (error) throw friendly(error)
  return db().storage.from(BUCKET).getPublicUrl(path).data.publicUrl
}

/**
 * Delete an image we uploaded earlier. Best effort: it never fails the save that
 * triggered it, but any problem is logged so leftover files can be spotted.
 */
async function removeImage(url) {
  if (typeof url !== 'string') return
  const prefix = publicPrefix()
  if (!url.startsWith(prefix)) return // sample SVGs / external links aren't ours to delete
  const path = decodeURIComponent(url.slice(prefix.length).replace(/^\/+/, ''))
  if (!path) return
  try {
    const { error } = await db().storage.from(BUCKET).remove([path])
    if (error) console.warn(`[siteApi] Could not delete image "${path}":`, error.message)
  } catch (err) {
    console.warn(`[siteApi] Could not delete image "${path}":`, err)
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
async function saveWithImage(value, folder, save) {
  const uploaded = needsUpload(value) ? await uploadImage(value, folder) : null
  try {
    return await save(uploaded ?? value)
  } catch (err) {
    if (uploaded) await removeImage(uploaded)
    throw err
  }
}

/* ------------------------------------------------------------------ */
/* Public API                                                          */
/* ------------------------------------------------------------------ */

export async function loadSite() {
  const [profile, stages, certs, projects] = await Promise.all([
    run(db().from('profile').select('*').eq('id', 1).maybeSingle()),
    run(db().from('stages').select('*').order('position').order('start_month')),
    run(db().from('certifications').select('*').order('date_obtained', { ascending: false })),
    run(db().from('projects').select('*').order('position').order('created_at')),
  ])
  if (!profile) throw new Error('No profile found in the database.')

  const stamps = [profile, ...stages, ...certs, ...projects].map((r) => r.updated_at).filter(Boolean)
  const updatedAt = stamps.sort().at(-1) ?? new Date().toISOString()

  return {
    updatedAt,
    profile: profileFromRow(profile),
    stages: stages.map(stageFromRow),
    certs: certs.map(certFromRow),
    projects: projects.map(projectFromRow),
  }
}

// ---------- profile ----------
export async function saveProfile(current, patch) {
  const avatarChanged = 'avatar' in patch && patch.avatar !== current.avatar
  const row = await saveWithImage(avatarChanged ? patch.avatar : undefined, 'avatars', (avatar) =>
    run(
      db()
        .from('profile')
        .update(profileToRow(avatarChanged ? { ...patch, avatar } : patch))
        .eq('id', 1)
        .select()
        .single(),
    ),
  )
  if (avatarChanged) void removeImage(current.avatar) // old photo no longer used
  return { profile: profileFromRow(row), updatedAt: row.updated_at }
}

// ---------- stages ----------
export async function createStage(stage, position) {
  const row = await saveWithImage(stage.image, 'stages', (image) =>
    run(
      db()
        .from('stages')
        .insert(stageToRow({ ...stage, image, position }))
        .select()
        .single(),
    ),
  )
  return stageFromRow(row)
}

export async function saveStage(current, patch) {
  const imageChanged = 'image' in patch && patch.image !== current.image
  const row = await saveWithImage(imageChanged ? patch.image : undefined, 'stages', (image) =>
    run(
      db()
        .from('stages')
        .update(stageToRow(imageChanged ? { ...patch, image } : patch))
        .eq('id', current.id)
        .select()
        .single(),
    ),
  )
  if (imageChanged) void removeImage(current.image)
  return stageFromRow(row)
}

export async function deleteStageRow(stage) {
  await run(db().from('stages').delete().eq('id', stage.id))
  void removeImage(stage.image)
}

/**
 * Persist a new order: only rows whose position changed are updated.
 * Every update is attempted; if any fail, one clear error is thrown (the caller
 * then reloads from the database so the screen shows the true order).
 */
export async function saveStageOrder(stages) {
  const results = await Promise.allSettled(
    stages.map((s, i) => (s.position === i ? null : run(db().from('stages').update({ position: i }).eq('id', s.id)))),
  )
  const failed = results.filter((r) => r.status === 'rejected')
  if (failed.length) {
    throw new Error(`The new order couldn't be fully saved (${failed.length} of ${stages.length} stages). Please try again.`)
  }
  return stages.map((s, i) => ({ ...s, position: i }))
}

// ---------- certifications ----------
export async function createCert(cert) {
  const row = await saveWithImage(cert.image, 'certificates', (image) =>
    run(db().from('certifications').insert(certToRow({ ...cert, image })).select().single()),
  )
  return certFromRow(row)
}

export async function saveCert(current, patch) {
  const imageChanged = 'image' in patch && patch.image !== current.image
  const row = await saveWithImage(imageChanged ? patch.image : undefined, 'certificates', (image) =>
    run(
      db()
        .from('certifications')
        .update(certToRow(imageChanged ? { ...patch, image } : patch))
        .eq('id', current.id)
        .select()
        .single(),
    ),
  )
  if (imageChanged) void removeImage(current.image)
  return certFromRow(row)
}

export async function deleteCertRow(cert) {
  await run(db().from('certifications').delete().eq('id', cert.id))
  void removeImage(cert.image)
}

// ---------- projects ----------
export async function createProject(project, position) {
  const row = await run(db().from('projects').insert(projectToRow({ ...project, position })).select().single())
  return projectFromRow(row)
}

export async function saveProject(id, patch) {
  const row = await run(db().from('projects').update(projectToRow(patch)).eq('id', id).select().single())
  return projectFromRow(row)
}

export async function deleteProjectRow(id) {
  await run(db().from('projects').delete().eq('id', id))
}
