import { Link } from 'react-router-dom'
import { useSiteData } from '../store/SiteDataContext'

export default function Footer() {
  const { data } = useSiteData()
  return (
    <footer className="mt-24 border-t border-white/5">
      <div className="mx-auto flex max-w-[1200px] flex-col items-center justify-between gap-4 px-4 py-8 text-sm text-haze sm:flex-row sm:px-6">
        <p>
          © {new Date().getFullYear()} {data.profile.name}. Made among the stars.
        </p>
        <nav aria-label="Footer">
          <ul className="flex gap-1">
            {[
              ['/', 'Home'],
              ['/roadmap', 'Roadmap'],
              ['/certifications', 'Certifications'],
              ['/projects', 'Projects'],
            ].map(([to, label]) => (
              <li key={to}>
                <Link to={to} className="inline-flex min-h-11 items-center rounded-full px-3 hover:text-ink">
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  )
}
