import { useState } from 'react'

/**
 * Form state for an add/edit dialog. The fields reset each time the dialog
 * opens, or when it switches to a different item while open.
 *
 * @template T
 * @param {boolean} open             Whether the dialog is open.
 * @param {string} itemKey           Identifies what is being edited (e.g. an id, or 'new').
 * @param {() => T} initial          Builds the starting values; called on each open.
 */
export function useDialogForm(open, itemKey, initial) {
  const [form, setForm] = useState(initial)
  const [errors, setErrors] = useState(/** @type {Record<string, string>} */ ({}))
  const [saving, setSaving] = useState(false)
  const [openedFor, setOpenedFor] = useState(/** @type {string|undefined} */ (undefined))

  // Resetting during render (not in an effect) means the dialog never shows
  // the previous item's values for a frame.
  const key = open ? itemKey : undefined
  if (key !== openedFor) {
    setOpenedFor(key)
    if (open) {
      setForm(initial())
      setErrors({})
    }
  }

  /** Update one field. @param {string} field @param {any} value */
  const set = (field, value) => setForm((f) => ({ ...f, [field]: value }))

  return { form, setForm, set, errors, setErrors, saving, setSaving }
}
