import { useState } from 'react'
import { useToast } from '../store/ToastContext'

/**
 * "Ask, then delete" for a list item. Spread `dialog` onto <ConfirmDialog>;
 * ConfirmDialog shows any error from `remove` and offers "Try again".
 *
 * @template {{ id: string }} T
 * @param {(id: string) => Promise<unknown>} remove   Deletes the item.
 * @param {string} successMessage                     Toast shown after deleting.
 * @param {(item: T) => void} [onDeleted]             Extra clean-up after deleting.
 */
export function useConfirmDelete(remove, successMessage, onDeleted) {
  const toast = useToast()
  const [target, setTarget] = useState(/** @type {T|null} */ (null))

  const onConfirm = async () => {
    if (!target) return
    await remove(target.id)
    toast.success(successMessage)
    onDeleted?.(target)
  }

  return {
    /** The item waiting for confirmation, or null. */
    target,
    /** Open the confirmation for an item. */
    ask: setTarget,
    dialog: { open: target !== null, onClose: () => setTarget(null), onConfirm },
  }
}
