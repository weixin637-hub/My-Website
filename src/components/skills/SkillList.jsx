import { categoryName } from '../../data/skillColors'
import { IconEdit } from '../Icons'
import Tilt from '../ui/Tilt'

/**
 * Skills grouped by category, as glowing chips (the List view, and the
 * fallback when the 3D galaxy can't run). In edit mode a chip opens its form.
 *
 * @param {object} props
 * @param {import('../../types').Skill[]} props.skills
 * @param {string[]} props.categories
 * @param {(category: string) => string} props.colorOf
 * @param {boolean} props.editing
 * @param {(skill: import('../../types').Skill) => void} props.onEdit
 */
export default function SkillList({ skills, categories, colorOf, editing, onEdit }) {
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      {categories.map((category) => {
        const items = skills.filter((s) => s.category.trim() === category)
        const color = colorOf(category)
        return (
          <Tilt key={category || '—'} className="h-full">
            <section className="glass h-full rounded-3xl p-5" aria-label={categoryName(category)}>
              <h2 className="flex items-center gap-2.5 font-display text-lg font-semibold text-ink">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: color, boxShadow: `0 0 12px 2px ${color}` }} aria-hidden="true" />
                {categoryName(category)}
                <span className="text-sm font-normal text-haze">· {items.length}</span>
              </h2>
              <ul className="mt-4 flex flex-wrap gap-2">
                {items.map((skill) => (
                  <li key={skill.id}>
                    {editing ? (
                      <button
                        type="button"
                        className="skill-chip skill-chip--edit"
                        style={{ '--chip': color }}
                        onClick={() => onEdit(skill)}
                        aria-label={`Edit ${skill.name}`}
                      >
                        {skill.name}
                        <IconEdit className="h-3.5 w-3.5 opacity-70" />
                      </button>
                    ) : (
                      <span className="skill-chip" style={{ '--chip': color }}>
                        {skill.name}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          </Tilt>
        )
      })}
    </div>
  )
}
