import Modal from '../Modal'
import ImagePicker from '../ImagePicker'
import { useSiteData } from '../../store/SiteDataContext'
import { useToast } from '../../store/ToastContext'
import { LIMITS, MESSAGES, isOptionalEmail, isOptionalHttpUrl } from '../../utils/validation'
import { useDialogForm } from '../../hooks/useDialogForm'

export default function ProfileForm({ open, onClose }) {
  const { data, updateProfile } = useSiteData()
  const toast = useToast()
  const { form, setForm, set: setField, errors, setErrors, saving, setSaving } = useDialogForm(open, 'profile', () =>
    data?.profile ? { ...data.profile, links: { ...data.profile.links } } : null,
  )

  if (!form) return null
  const canSaveHeadline = form.headline !== undefined
  const setLink = (k, v) => setForm((f) => ({ ...f, links: { ...f.links, [k]: v } }))

  const submit = async (e) => {
    e.preventDefault()
    const errs = {}
    if (!form.name.trim()) errs.name = 'Name is required.'
    if (!form.tagline.trim()) errs.tagline = 'Tagline is required.'
    if (!isOptionalHttpUrl(form.links.linkedin)) errs.linkedin = MESSAGES.url
    if (!isOptionalHttpUrl(form.links.github)) errs.github = MESSAGES.url
    if (!isOptionalEmail(form.links.email)) errs.email = MESSAGES.email
    setErrors(errs)
    if (Object.keys(errs).length) return

    setSaving(true)
    try {
      await updateProfile({
        name: form.name.trim(),
        tagline: form.tagline.trim(),
        // Left out until the database has a place for it, so the rest still saves.
        ...(canSaveHeadline && { headline: form.headline.trim() }),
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
        {text('name', 'Name', { maxLength: LIMITS.profileName })}
        <div>
          <label htmlFor="pf-headline" className="field-label">
            Headline
          </label>
          <input
            id="pf-headline"
            className="field disabled:opacity-60"
            value={form.headline ?? ''}
            onChange={(e) => setField('headline', e.target.value)}
            maxLength={LIMITS.headline}
            disabled={!canSaveHeadline}
            aria-describedby="pf-headline-help"
          />
          <p id="pf-headline-help" className="mt-2 text-sm text-haze">
            {canSaveHeadline
              ? `The sentence under your name on the cover page. Leave it empty to hide it. ${form.headline.length}/${LIMITS.headline}`
              : 'To switch this on, run supabase/06_headline.sql in the Supabase SQL Editor, then reload this page.'}
          </p>
        </div>
        {text('tagline', 'Tagline', { maxLength: LIMITS.tagline })}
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
