import { useId } from 'react'
import Modal from '../Modal'
import { useSiteData } from '../../store/SiteDataContext'
import { useToast } from '../../store/ToastContext'
import { LIMITS } from '../../utils/validation'
import { useDialogForm } from '../../hooks/useDialogForm'
import { IconTrash } from '../Icons'

const EMPTY = { name: '', category: '' }

/**
 * Add / edit a skill. Pass `skill` to edit.
 * @param {object} props
 * @param {boolean} props.open
 * @param {() => void} props.onClose
 * @param {import('../../types').Skill | null} props.skill
 * @param {string[]} props.categories           Existing categories, offered as suggestions.
 * @param {(skill: import('../../types').Skill) => void} props.onDelete
 */
export default function SkillForm({ open, onClose, skill, categories, onDelete }) {
  const { data, addSkill, updateSkill } = useSiteData()
  const toast = useToast()
  const listId = useId()
  const { form, set, errors, setErrors, saving, setSaving } = useDialogForm(open, skill?.id || 'new', () =>
    skill ? { name: skill.name, category: skill.category } : EMPTY,
  )

  const submit = async (e) => {
    e.preventDefault()
    const name = form.name.trim()
    const category = form.category.trim()
    const errs = {}
    if (!name) errs.name = 'Skill name is required.'
    else if (data.skills.some((s) => s.id !== skill?.id && s.name.trim().toLowerCase() === name.toLowerCase()))
      errs.name = 'You already have this skill.'
    setErrors(errs)
    if (Object.keys(errs).length) return

    setSaving(true)
    try {
      if (skill) await updateSkill(skill.id, { name, category })
      else await addSkill({ name, category })
      toast.success(skill ? 'Skill updated.' : 'Skill added to the galaxy.')
      onClose()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={skill ? 'Edit skill' : 'Add skill'} size="sm">
      <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
        <div>
          <label htmlFor="sk-name" className="field-label">
            Skill <span className="text-accent-soft">*</span>
          </label>
          <input
            id="sk-name"
            className="field"
            value={form.name}
            maxLength={LIMITS.skillName}
            onChange={(e) => set('name', e.target.value)}
            placeholder="e.g. Python, Power BI, Public speaking"
            aria-invalid={!!errors.name}
          />
          {errors.name && <p className="field-error">{errors.name}</p>}
        </div>
        <div>
          <label htmlFor="sk-cat" className="field-label">
            Category (optional)
          </label>
          <input
            id="sk-cat"
            className="field"
            value={form.category}
            maxLength={LIMITS.skillCategory}
            list={listId}
            onChange={(e) => set('category', e.target.value)}
            placeholder="e.g. Languages, Tools, Soft skills"
          />
          <datalist id={listId}>
            {categories.filter(Boolean).map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
          <p className="mt-1 text-xs text-haze">Skills in the same category share a colour.</p>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          {skill ? (
            <button type="button" className="btn btn-ghost text-rose-200" onClick={() => onDelete(skill)}>
              <IconTrash className="h-4 w-4" />
              Delete
            </button>
          ) : (
            <span />
          )}
          <div className="flex gap-3">
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving…' : skill ? 'Save changes' : 'Add skill'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  )
}
