// @ts-check
// The site's content in Supabase: loading everything, and saving each kind of
// item. Reads are public; every write is checked by Row Level Security in the
// database, so only the owner's changes succeed.
import { db } from './supabase'
import { friendlyDataError } from './errors'
import { removeDocument, removeImage, saveWithImage, uploadResume } from './storage'
import {
  certFromRow,
  certToRow,
  profileFromRow,
  profileToRow,
  projectFromRow,
  projectToRow,
  skillFromRow,
  skillToRow,
  stageFromRow,
  stageToRow,
} from './mappers'

/** Run a query and return its data, or throw a friendly error. */
async function run(query) {
  const { data, error, status } = await query
  if (error) throw friendlyDataError(error, status)
  return data
}

/** PostgREST / Postgres codes for "this table doesn't exist". */
const MISSING_TABLE = ['PGRST205', '42P01']

/**
 * The skills list. Until supabase/05_skills_resume.sql has been run the table
 * doesn't exist yet; then the site shows no skills instead of failing to load.
 */
async function loadSkills() {
  const { data, error, status } = await db().from('skills').select('*').order('position').order('created_at')
  if (error && MISSING_TABLE.includes(String(error.code))) {
    console.warn('[siteApi] The skills table is missing. Run supabase/05_skills_resume.sql to add it.')
    return []
  }
  if (error) throw friendlyDataError(error, status)
  return data
}

export async function loadSite() {
  const [profile, stages, certs, projects, skills] = await Promise.all([
    run(db().from('profile').select('*').eq('id', 1).maybeSingle()),
    run(db().from('stages').select('*').order('position').order('start_month')),
    run(db().from('certifications').select('*').order('date_obtained', { ascending: false })),
    run(db().from('projects').select('*').order('position').order('created_at')),
    loadSkills(),
  ])
  if (!profile) throw new Error('No profile found in the database.')

  const stamps = [profile, ...stages, ...certs, ...projects, ...skills].map((r) => r.updated_at).filter(Boolean)
  const updatedAt = stamps.sort().at(-1) ?? new Date().toISOString()

  return {
    updatedAt,
    profile: profileFromRow(profile),
    stages: stages.map(stageFromRow),
    certs: certs.map(certFromRow),
    projects: projects.map(projectFromRow),
    skills: skills.map(skillFromRow),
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

// ---------- skills ----------
export async function createSkill(skill, position) {
  const row = await run(db().from('skills').insert(skillToRow({ ...skill, position })).select().single())
  return skillFromRow(row)
}

export async function saveSkill(id, patch) {
  const row = await run(db().from('skills').update(skillToRow(patch)).eq('id', id).select().single())
  return skillFromRow(row)
}

export async function deleteSkillRow(id) {
  await run(db().from('skills').delete().eq('id', id))
}

// ---------- resume ----------
/**
 * Upload a new resume PDF and point the profile at it. If saving the link
 * fails, the upload is deleted again; once it succeeds, the old PDF is removed.
 * @param {import('../types').Profile} current
 * @param {File} file
 */
export async function saveResume(current, file) {
  const url = await uploadResume(file)
  let row
  try {
    row = await run(db().from('profile').update(profileToRow({ resume: url })).eq('id', 1).select().single())
  } catch (err) {
    await removeDocument(url)
    throw err
  }
  if (current.resume) void removeDocument(current.resume)
  return profileFromRow(row)
}

/** Take the resume off the site and delete the PDF. @param {import('../types').Profile} current */
export async function removeResume(current) {
  const row = await run(db().from('profile').update(profileToRow({ resume: null })).eq('id', 1).select().single())
  if (current.resume) void removeDocument(current.resume)
  return profileFromRow(row)
}
