import { useState } from 'react'
import Modal from '../Modal'
import ImagePicker from '../ImagePicker'
import { useSiteData } from '../../store/SiteDataContext'
import { useToast } from '../../store/ToastContext'

const isUrl = (v) => !v || /^https?:\/\/\S+$/i.test(v)
const isEmail = (v) => !v || /^\S+@\S+\.\S+$/.test(v)

export default function ProfileForm({ open, onClose }) {
  const { data, updateProfile } = useSiteData()
  const toast = useToast()
  const [form, setForm] = useState(null)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)

  // Reset the form each time the dialog opens.
  const [wasOpen, setWasOpen] = useState(false)
  if (open && !wasOpen) {
    setWasOpen(true)
    setForm({ ...data.profile, links: { ...data.profile.links } })
    setErrors({})
  } else if (!open && wasOpen) {
    setWasOpen(false)
  }

  if (!form) return null
  const setField = (k, v) => setForm((f) => ({ ...f, [k]: v }))
  const setLink = (k, v) => setForm((f) => ({ ...f, links: { ...f.links, [k]: v } }))

  const submit = async (e) => {
    e.preventDefault()
    const errs = {}
    if (!form.name.trim()) errs.name = 'Name is required.'
    if (!form.tagline.trim()) errs.tagline = 'Tagline is required.'
    if (!isUrl(form.links.linkedin)) errs.linkedin = 'Enter a full URL starting with https://'
    if (!isUrl(form.links.github)) errs.github = 'Enter a full URL starting with https://'
    if (!isEmail(form.links.email)) errs.email = 'Enter a valid email address.'
    setErrors(errs)
    if (Object.keys(errs).length) return

    setSaving(true)
    try {
      await updateProfile({
        name: form.name.trim(),
        tagline: form.tagline.trim(),
        avatar: form.avatar,
        avatarAlt: form.avatarAlt,
        links: {
          linkedin: form.links.linkedin.trim(),
          github: form.links.github.trim(),
          email: form.links.email.trim(),
        },
      })
      toast.success('Profile saved.')
      onClose()
    } catch (err) {
      toast.error(err.message) // form stays open with its data (A-5)
    } finally {
      setSaving(false)
    }
  }

  const text = (key, label, props = {}) => (
    <div>
      <label htmlFor={`pf-${key}`} className="field-label">
        {label}
      </label>
      <input
        id={`pf-${key}`}
        className="field"
        value={form[key]}
        onChange={(e) => setField(key, e.target.value)}
        aria-invalid={!!errors[key]}
        {...props}
      />
      {errors[key] && <p className="field-error">{errors[key]}</p>}
    </div>
  )

  const link = (key, label, placeholder) => (
    <div>
      <label htmlFor={`pf-${key}`} className="field-label">
        {label}
      </label>
      <input
        id={`pf-${key}`}
        className="field"
        value={form.links[key]}
        onChange={(e) => setLink(key, e.target.value)}
        aria-invalid={!!errors[key]}
        placeholder={placeholder}
      />
      {errors[key] && <p className="field-error">{errors[key]}</p>}
    </div>
  )

  return (
    <Modal open={open} onClose={onClose} title="Edit profile">
      <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
        <ImagePicker
          label="Profile picture"
          value={form.avatar}
          onChange={(v) => setField('avatar', v)}
          alt={form.avatarAlt}
          onAltChange={(v) => setField('avatarAlt', v)}
          square
          round
        />
        {text('name', 'Name', { maxLength: 60 })}
        {text('tagline', 'Tagline', { maxLength: 100 })}
        <fieldset className="grid gap-4 sm:grid-cols-3">
          <legend className="field-label mb-3">Quick links (leave empty to hide)</legend>
          {link('linkedin', 'LinkedIn URL', 'https://linkedin.com/in/…')}
          {link('github', 'GitHub URL', 'https://github.com/…')}
          {link('email', 'Email', 'you@example.com')}
        </fieldset>
        <div className="flex justify-end gap-3 pt-2">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving…' : 'Save profile'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
