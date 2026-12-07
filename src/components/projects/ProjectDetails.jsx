import { useAuth } from '../../store/AuthContext'
import { IconEdit, IconExternal, IconTrash } from '../Icons'

/**
 * A project's description, optional link and (for the owner) Edit/Delete.
 * Shared by the vortex side panel and the List-view pop-up.
 * `variant="panel"` uses the smaller side-panel layout.
 */
export default function ProjectDetails({ project, onEdit, onDelete, variant = 'modal' }) {
  const { editing } = useAuth()
  const panel = variant === 'panel'
  return (
    <>
      {project.description ? (
        <p className={`whitespace-pre-line leading-relaxed text-mist ${panel ? 'mt-4' : ''}`}>{project.description}</p>
      ) : (
        <p className={`text-haze ${panel ? 'mt-4' : ''}`}>No description yet.</p>
      )}
      {(project.link || editing) && (
        <div className={panel ? '' : 'mt-5 flex flex-wrap gap-3'}>
          {project.link && (
            <a
              href={project.link}
              target="_blank"
              rel="noopener noreferrer"
              className={`btn btn-primary ${panel ? 'mt-6' : ''}`}
            >
              View project
              <IconExternal className="h-4 w-4" />
            </a>
          )}
          {editing && (
            <div className={panel ? 'mt-5 flex flex-wrap gap-2 border-t border-white/10 pt-4' : 'contents'}>
              <button type="button" className={`btn btn-ghost ${panel ? 'btn-sm' : ''}`} onClick={() => onEdit(project)}>
                <IconEdit className="h-4 w-4" />
                Edit
              </button>
              <button type="button" className={`btn btn-ghost ${panel ? 'btn-sm' : ''}`} onClick={() => onDelete(project)}>
                <IconTrash className="h-4 w-4" />
                Delete
              </button>
            </div>
          )}
        </div>
      )}
    </>
  )
}
