import { useState } from 'react'
import Modal from '../Modal'
import { useSiteData } from '../../store/SiteDataContext'
import { useToast } from '../../store/ToastContext'

const EMPTY = { name: '', description: '', link: '' }

/** Add / edit a project. Pass `project` to edit. */
export default function ProjectForm({ open, onClose, project }) {
  const { addProject, updateProject } = useSiteData()
  const toast = useToast()
  const [form, setForm] = useState(EMPTY)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [openedFor, setOpenedFor] = useState(undefined)

  const key = open ? project?.id || 'new' : undefined
  if (key !== openedFor) {
    setOpenedFor(key)
    if (open) {
      setForm(project ? { ...EMPTY, ...project } : EMPTY)
      setErrors({})
    }
  }

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))

  const submit = async (e) => {
    e.preventDefault()
    const errs = {}
    if (!form.name.trim()) errs.name = 'Project name is required.'
    if (form.description.length > 500) errs.description = 'Keep the description to 500 characters or fewer.'
    if (form.link && !/^https?:\/\/\S+$/i.test(form.link.trim())) errs.link = 'Enter a full URL starting with https://'
    setErrors(errs)
    if (Object.keys(errs).length) return

    const payload = { name: form.name.trim(), description: form.description.trim(), link: form.link.trim() }
    setSaving(true)
    try {
      if (project) await updateProject(project.id, payload)
      else await addProject(payload)
      toast.success(project ? 'Project updated.' : 'Project added to the vortex.')
      onClose()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={project ? 'Edit project' : 'Add project'}>
      <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
        <div>
          <label htmlFor="pj-name" className="field-label">
            Project name <span className="text-accent-soft">*</span>
          </label>
          <input
            id="pj-name"
            className="field"
            value={form.name}
            maxLength={80}
            onChange={(e) => set('name', e.target.value)}
            aria-invalid={!!errors.name}
          />
          {errors.name && <p className="field-error">{errors.name}</p>}
        </div>
        <div>
          <label htmlFor="pj-desc" className="field-label">
            Description
          </label>
          <textarea
            id="pj-desc"
            className="field min-h-32 resize-y"
            value={form.description}
            maxLength={500}
            onChange={(e) => set('description', e.target.value)}
            aria-invalid={!!errors.description}
          />
          <p className="mt-1 text-right text-xs text-haze">{form.description.length} / 500</p>
          {errors.description && <p className="field-error">{errors.description}</p>}
        </div>
        <div>
          <label htmlFor="pj-link" className="field-label">
            Link (optional)
          </label>
          <input
            id="pj-link"
            className="field"
            value={form.link}
            onChange={(e) => set('link', e.target.value)}
            placeholder="https://github.com/… or a live demo"
            aria-invalid={!!errors.link}
          />
          {errors.link && <p className="field-error">{errors.link}</p>}
        </div>
        <div className="flex justify-end gap-3">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving…' : project ? 'Save changes' : 'Add project'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
