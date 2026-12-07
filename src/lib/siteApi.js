import { supabase } from './supabase'

// Data layer between the site (camelCase objects used by the pages/forms) and
// the Supabase tables (snake_case rows). Reads are public; every write is
// checked by Row Level Security in the database, so only the owner succeeds.

const BUCKET = 'site-images'

/* ------------------------------------------------------------------ */
/* Row <-> app mapping                                                 */
/* ------------------------------------------------------------------ */

const profileFromRow = (r) => ({
  name: r.name,
  tagline: r.tagline,
  avatar: r.avatar_url,
  avatarAlt: r.avatar_alt,
  about: r.about_html,
  links: { linkedin: r.linkedin_url, github: r.github_url, email: r.email },
})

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

const projectFromRow = (r) => ({
  id: r.id,
  position: r.position,
  name: r.name,
  description: r.description,
  link: r.link,
})

// Only map fields that are present, so partial updates stay partial.
function pick(src, map) {
  const out = {}
  for (const [from, to] of Object.entries(map)) {
    if (src[from] !== undefined) out[to] = src[from]
  }
  return out
}

function profileToRow(p) {
  const row = pick(p, { name: 'name', tagline: 'tagline', avatar: 'avatar_url', avatarAlt: 'avatar_alt', about: 'about_html' })
  if (p.links) Object.assign(row, pick(p.links, { linkedin: 'linkedin_url', github: 'github_url', email: 'email' }))
  return row
}
const stageToRow = (s) =>
  pick(s, {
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
  })
const certToRow = (c) =>
  pick(c, {
    name: 'name',
    issuer: 'issuer',
    date: 'date_obtained',
    link: 'link',
    description: 'description',
    image: 'image_url',
    imageAlt: 'image_alt',
  })
const projectToRow = (p) => pick(p, { position: 'position', name: 'name', description: 'description', link: 'link' })

/* ------------------------------------------------------------------ */
/* Errors                                                              */
/* ------------------------------------------------------------------ */

function friendly(error) {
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
  const { data } = supabase.storage.from(BUCKET).getPublicUrl('')
  return data.publicUrl
}

/** Images picked in a form arrive as data: URLs (already resized to WebP). */
const needsUpload = (value) => typeof value === 'string' && value.startsWith('data:image/') && !value.startsWith('data:image/svg')

async function uploadImage(dataUrl, folder) {
  const blob = await (await fetch(dataUrl)).blob()
  const ext = blob.type === 'image/webp' ? 'webp' : blob.type === 'image/png' ? 'png' : 'jpg'
  const path = `${folder}/${crypto.randomUUID()}.${ext}`
  const { error } = await supabase.storage.from(BUCKET).upload(path, blob, {
    contentType: blob.type,
    cacheControl: '31536000',
    upsert: false,
  })
  if (error) throw friendly(error)
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl
}

/** Remove a previously uploaded image (best effort; never blocks the save). */
async function removeImage(url) {
  if (typeof url !== 'string') return
  const prefix = publicPrefix()
  if (!url.startsWith(prefix)) return // sample SVGs / external links aren't ours to delete
  const path = decodeURIComponent(url.slice(prefix.length).replace(/^\/+/, ''))
  if (path) await supabase.storage.from(BUCKET).remove([path]).catch(() => {})
}

/** Upload a new image if one was picked; returns the URL to store. */
async function resolveImage(newValue, folder) {
  return needsUpload(newValue) ? uploadImage(newValue, folder) : newValue
}

/* ------------------------------------------------------------------ */
/* Public API                                                          */
/* ------------------------------------------------------------------ */

export async function loadSite() {
  const [profile, stages, certs, projects] = await Promise.all([
    run(supabase.from('profile').select('*').eq('id', 1).maybeSingle()),
    run(supabase.from('stages').select('*').order('position').order('start_month')),
    run(supabase.from('certifications').select('*').order('date_obtained', { ascending: false })),
    run(supabase.from('projects').select('*').order('position').order('created_at')),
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
  const next = { ...patch }
  if ('avatar' in patch && patch.avatar !== current.avatar) next.avatar = await resolveImage(patch.avatar, 'avatars')
  const row = await run(supabase.from('profile').update(profileToRow(next)).eq('id', 1).select().single())
  if ('avatar' in patch && current.avatar !== row.avatar_url) removeImage(current.avatar)
  return { profile: profileFromRow(row), updatedAt: row.updated_at }
}

// ---------- stages ----------
export async function createStage(stage, position) {
  const image = await resolveImage(stage.image, 'stages')
  const row = await run(
    supabase
      .from('stages')
      .insert(stageToRow({ ...stage, image, position }))
      .select()
      .single(),
  )
  return stageFromRow(row)
}

export async function saveStage(current, patch) {
  const next = { ...patch }
  if ('image' in patch && patch.image !== current.image) next.image = await resolveImage(patch.image, 'stages')
  const row = await run(supabase.from('stages').update(stageToRow(next)).eq('id', current.id).select().single())
  if ('image' in patch && current.image !== row.image_url) removeImage(current.image)
  return stageFromRow(row)
}

export async function deleteStageRow(stage) {
  await run(supabase.from('stages').delete().eq('id', stage.id))
  removeImage(stage.image)
}

/** Persist a new order: only rows whose position changed are updated. */
export async function saveStageOrder(stages) {
  await Promise.all(
    stages.map((s, i) => (s.position === i ? null : run(supabase.from('stages').update({ position: i }).eq('id', s.id)))),
  )
  return stages.map((s, i) => ({ ...s, position: i }))
}

// ---------- certifications ----------
export async function createCert(cert) {
  const image = await resolveImage(cert.image, 'certificates')
  const row = await run(supabase.from('certifications').insert(certToRow({ ...cert, image })).select().single())
  return certFromRow(row)
}

export async function saveCert(current, patch) {
  const next = { ...patch }
  if ('image' in patch && patch.image !== current.image) next.image = await resolveImage(patch.image, 'certificates')
  const row = await run(supabase.from('certifications').update(certToRow(next)).eq('id', current.id).select().single())
  if ('image' in patch && current.image !== row.image_url) removeImage(current.image)
  return certFromRow(row)
}

export async function deleteCertRow(cert) {
  await run(supabase.from('certifications').delete().eq('id', cert.id))
  removeImage(cert.image)
}

// ---------- projects ----------
export async function createProject(project, position) {
  const row = await run(supabase.from('projects').insert(projectToRow({ ...project, position })).select().single())
  return projectFromRow(row)
}

export async function saveProject(id, patch) {
  const row = await run(supabase.from('projects').update(projectToRow(patch)).eq('id', id).select().single())
  return projectFromRow(row)
}

export async function deleteProjectRow(id) {
  await run(supabase.from('projects').delete().eq('id', id))
}
