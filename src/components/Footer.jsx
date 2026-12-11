import { Link } from 'react-router-dom'
import { useSiteData } from '../store/SiteDataContext'
import { PAGE_LINKS } from '../data/pages'

export default function Footer() {
  const { data } = useSiteData()
  return (
    <footer className="mt-24 border-t border-white/5">
      <div className="mx-auto flex max-w-[1200px] flex-col items-center justify-between gap-4 px-4 py-8 text-sm text-haze sm:px-6 md:flex-row">
        <p>
          © {new Date().getFullYear()} {data.profile.name}. Made among the stars.
        </p>
        <nav aria-label="Footer">
          {/* Wraps onto a second line on narrow phones instead of running off the screen;
              from tablet width up the footer is one row and the links stay on one line. */}
          <ul className="flex flex-wrap justify-center gap-1 md:flex-nowrap">
            {PAGE_LINKS.map(({ to, label }) => (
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
