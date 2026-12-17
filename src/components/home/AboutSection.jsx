import { useState } from 'react'
import { motion } from 'framer-motion'
import { useSiteData } from '../../store/SiteDataContext'
import { useAuth } from '../../store/AuthContext'
import { useToast } from '../../store/ToastContext'
import { sanitizedMarkup } from '../../utils/sanitize'
import { DEFAULT_AVATAR } from '../../data/defaultAvatar'
import RichTextEditor from '../RichTextEditor'
import { IconEdit } from '../Icons'
import { rise } from './motion'

/** "A little about me" with inline editing for the owner (PRD H-3). */
export default function AboutSection() {
  const { data, updateProfile } = useSiteData()
  const { editing } = useAuth()
  const toast = useToast()
  const [draft, setDraft] = useState(null)
  const [saving, setSaving] = useState(false)

  const save = async () => {
    setSaving(true)
    try {
      await updateProfile({ about: draft })
      toast.success('About section saved.')
      setDraft(null)
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <motion.section
      id="about"
      variants={rise}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: '-80px' }}
      className="scroll-mt-28 pt-20 sm:pt-28"
      aria-labelledby="about-heading"
    >
      <div className="grid gap-8 lg:grid-cols-[300px_1fr] lg:gap-16">
        <div>
          <h2 id="about-heading" className="font-display text-2xl font-semibold text-ink">
            A little about me
          </h2>
          <img
            src={data.profile.avatar || DEFAULT_AVATAR}
            alt=""
            className="mt-6 aspect-square w-40 rounded-md object-cover sm:w-52 lg:w-full"
          />
          {editing && draft === null && (
            <button type="button" className="btn btn-ghost btn-sm mt-5" onClick={() => setDraft(data.profile.about)}>
              <IconEdit className="h-4 w-4" />
              Edit about
            </button>
          )}
        </div>
        {draft !== null ? (
          <div>
            <RichTextEditor label="About text" value={draft} onChange={setDraft} minHeight={220} />
            <div className="mt-4 flex justify-end gap-3">
              <button type="button" className="btn btn-ghost" onClick={() => setDraft(null)}>
                Cancel
              </button>
              <button type="button" className="btn btn-primary" onClick={save} disabled={saving}>
                {saving ? 'Saving…' : 'Save'}
              </button>
            </div>
          </div>
        ) : (
          <div
            className="prose-space max-w-[68ch] text-base sm:text-lg"
            dangerouslySetInnerHTML={{ __html: sanitizedMarkup(data.profile.about) }}
          />
        )}
      </div>
    </motion.section>
  )
}
