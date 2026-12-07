import { useState } from 'react'
import Modal from '../Modal'
import ImagePicker from '../ImagePicker'
import { useSiteData } from '../../store/SiteDataContext'
import { useToast } from '../../store/ToastContext'
import { LIMITS, MESSAGES, isOptionalHttpUrl } from '../../lib/validation'

const EMPTY = { name: '', image: null, imageAlt: '', issuer: '', date: '', link: '', description: '' }

/** Add / edit a certification (C-3, C-4). Pass `cert` to edit. */
export default function CertForm({ open, onClose, cert }) {
  const { addCert, updateCert } = useSiteData()
  const toast = useToast()
  const [form, setForm] = useState(EMPTY)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [openedFor, setOpenedFor] = useState(undefined)

  // Reset whenever the dialog opens (for a new or different certificate).
  const key = open ? cert?.id || 'new' : undefined
  if (key !== openedFor) {
    setOpenedFor(key)
    if (open) {
      setForm(cert ? { ...EMPTY, ...cert } : EMPTY)
      setErrors({})
    }
  }

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))

  const submit = async (e) => {
    e.preventDefault()
    const errs = {}
    if (!form.name.trim()) errs.name = 'Certificate name is required.'
    else if (form.name.length > LIMITS.certName) errs.name = MESSAGES.tooLong(LIMITS.certName)
    if (!form.image) errs.image = 'Please upload an image of the certificate or badge.'
    if (!isOptionalHttpUrl(form.link)) errs.link = MESSAGES.url
    if (form.description.length > LIMITS.certDescription) errs.description = MESSAGES.tooLong(LIMITS.certDescription)
    setErrors(errs)
    if (Object.keys(errs).length) return

    const payload = {
      name: form.name.trim(),
      image: form.image,
      imageAlt: form.imageAlt.trim() || form.name.trim(),
      issuer: form.issuer.trim(),
      date: form.date,
      link: form.link.trim(),
      description: form.description.trim(),
    }
    setSaving(true)
    try {
      if (cert) await updateCert(cert.id, payload)
      else await addCert(payload)
      toast.success(cert ? 'Certificate updated.' : 'Certificate added to your galaxy.')
      onClose()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={cert ? 'Edit certificate' : 'Add certificate'}>
      <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
        <ImagePicker
          label="Certificate image"
          required
          value={form.image}
          onChange={(v) => set('image', v)}
          alt={form.imageAlt}
          onAltChange={(v) => set('imageAlt', v)}
          error={errors.image}
          allowRemove={false}
        />
        <div>
          <label htmlFor="cf-name" className="field-label">
            Certificate name <span className="text-accent-soft">*</span>
          </label>
          <input
            id="cf-name"
            className="field"
            value={form.name}
            maxLength={LIMITS.certName}
            onChange={(e) => set('name', e.target.value)}
            aria-invalid={!!errors.name}
          />
          {errors.name && <p className="field-error">{errors.name}</p>}
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="cf-issuer" className="field-label">
              Issuing organisation
            </label>
            <input
              id="cf-issuer"
              className="field"
              value={form.issuer}
              maxLength={LIMITS.certIssuer}
              onChange={(e) => set('issuer', e.target.value)}
              placeholder="e.g. AWS, Google, Coursera, RP"
            />
          </div>
          <div>
            <label htmlFor="cf-date" className="field-label">
              Date obtained
            </label>
            <input id="cf-date" type="month" className="field" value={form.date} onChange={(e) => set('date', e.target.value)} />
          </div>
        </div>
        <div>
          <label htmlFor="cf-link" className="field-label">
            Credential link
          </label>
          <input
            id="cf-link"
            className="field"
            value={form.link}
            onChange={(e) => set('link', e.target.value)}
            placeholder="https://…"
            aria-invalid={!!errors.link}
          />
          {errors.link && <p className="field-error">{errors.link}</p>}
        </div>
        <div>
          <label htmlFor="cf-desc" className="field-label">
            Short description
          </label>
          <textarea
            id="cf-desc"
            className="field min-h-24 resize-y"
            value={form.description}
            maxLength={LIMITS.certDescription}
            onChange={(e) => set('description', e.target.value)}
            aria-invalid={!!errors.description}
          />
          <p className="mt-1 text-right text-xs text-haze">{form.description.length} / 300</p>
          {errors.description && <p className="field-error">{errors.description}</p>}
        </div>
        <div className="flex justify-end gap-3">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving…' : cert ? 'Save changes' : 'Add certificate'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
