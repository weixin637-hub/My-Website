import { useState } from 'react'
import Modal from '../Modal'
import ImagePicker from '../ImagePicker'
import RichTextEditor from '../RichTextEditor'
import { useSiteData } from '../../store/SiteDataContext'
import { useToast } from '../../store/ToastContext'
import { STATUS_LABEL, textLength } from '../../lib/format'
import { STAGE_STATUS, STAGE_STATUSES } from '../../types'
import { LIMITS, MESSAGES } from '../../lib/validation'

const EMPTY = {
  label: '',
  school: '',
  course: '',
  start: '',
  end: '',
  endPresent: false,
  status: STAGE_STATUS.COMPLETED,
  description: '',
  image: null,
  imageAlt: '',
}

/** Add / edit a roadmap stage (R-5, R-8). Pass `stage` to edit. */
export default function StageForm({ open, onClose, stage, onSaved }) {
  const { addStage, updateStage } = useSiteData()
  const toast = useToast()
  const [form, setForm] = useState(EMPTY)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [openedFor, setOpenedFor] = useState(undefined)

  const key = open ? stage?.id || 'new' : undefined
  if (key !== openedFor) {
    setOpenedFor(key)
    if (open) {
      setForm(stage ? { ...EMPTY, ...stage } : EMPTY)
      setErrors({})
    }
  }

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))

  const submit = async (e) => {
    e.preventDefault()
    const errs = {}
    if (!form.label.trim()) errs.label = 'Stage label is required.'
    if (!form.school.trim()) errs.school = 'School / institution is required.'
    if (!form.start) errs.start = 'Start month is required.'
    if (form.end && form.start && !form.endPresent && form.end < form.start) errs.end = 'End must be after the start.'
    if (textLength(form.description) > LIMITS.stageDescription) errs.description = MESSAGES.tooLong(LIMITS.stageDescription)
    setErrors(errs)
    if (Object.keys(errs).length) return

    const payload = {
      label: form.label.trim(),
      school: form.school.trim(),
      course: form.course.trim(),
      start: form.start,
      end: form.endPresent ? '' : form.end,
      endPresent: form.endPresent,
      status: form.status,
      description: form.description,
      image: form.image,
      imageAlt: form.imageAlt.trim(),
    }
    setSaving(true)
    try {
      if (stage) await updateStage(stage.id, payload)
      else await addStage(payload)
      toast.success(stage ? 'Stage updated.' : 'New stage added to your roadmap.')
      onSaved?.()
      onClose()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSaving(false)
    }
  }

  const input = (k, label, props = {}) => (
    <div>
      <label htmlFor={`sf-${k}`} className="field-label">
        {label}
        {props.required && <span className="text-accent-soft"> *</span>}
      </label>
      <input
        id={`sf-${k}`}
        className="field"
        value={form[k]}
        onChange={(e) => set(k, e.target.value)}
        aria-invalid={!!errors[k]}
        {...props}
        required={undefined}
      />
      {errors[k] && <p className="field-error">{errors[k]}</p>}
    </div>
  )

  return (
    <Modal open={open} onClose={onClose} title={stage ? 'Edit stage' : 'Add a stage'}>
      <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
        <div className="grid gap-5 sm:grid-cols-2">
          {input('label', 'Stage label', { maxLength: LIMITS.stageLabel, required: true, placeholder: 'e.g. Secondary School' })}
          <div>
            <label htmlFor="sf-status" className="field-label">
              Status <span className="text-accent-soft">*</span>
            </label>
            <select id="sf-status" className="field" value={form.status} onChange={(e) => set('status', e.target.value)}>
              {STAGE_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABEL[s]}
                </option>
              ))}
            </select>
          </div>
        </div>
        {input('school', 'School / institution', { maxLength: LIMITS.stageSchool, required: true })}
        {input('course', 'Course / programme', { maxLength: LIMITS.stageCourse, placeholder: 'e.g. Diploma in Applied AI & Analytics' })}
        <div className="grid gap-5 sm:grid-cols-2">
          {input('start', 'Start', { type: 'month', required: true })}
          <div>
            <label htmlFor="sf-end" className="field-label">
              End
            </label>
            <input
              id="sf-end"
              type="month"
              className="field"
              value={form.endPresent ? '' : form.end}
              onChange={(e) => set('end', e.target.value)}
              disabled={form.endPresent}
              aria-invalid={!!errors.end}
            />
            <label className="mt-2 flex min-h-11 cursor-pointer items-center gap-2 text-sm text-mist">
              <input
                type="checkbox"
                className="h-4 w-4 accent-violet-500"
                checked={form.endPresent}
                onChange={(e) => set('endPresent', e.target.checked)}
              />
              Present (still ongoing)
            </label>
            {errors.end && <p className="field-error">{errors.end}</p>}
          </div>
        </div>
        <RichTextEditor
          label="Description"
          value={form.description}
          onChange={(v) => set('description', v)}
          maxLength={LIMITS.stageDescription}
          error={errors.description}
        />
        <ImagePicker
          label="Background image (blends behind this stage)"
          value={form.image}
          onChange={(v) => set('image', v)}
          alt={form.imageAlt}
          onAltChange={(v) => set('imageAlt', v)}
        />
        <div className="flex justify-end gap-3">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving…' : stage ? 'Save changes' : 'Add stage'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
