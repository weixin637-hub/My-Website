// Minimal inline icon set (stroke icons, 24px grid).
const base = {
  width: 20,
  height: 20,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
}

const make = (paths) =>
  function Icon(props) {
    return <svg {...base} {...props}>{paths}</svg>
  }

export const IconMenu = make(<><path d="M4 7h16" /><path d="M4 12h16" /><path d="M4 17h16" /></>)
export const IconClose = make(<><path d="M6 6l12 12" /><path d="M18 6L6 18" /></>)
export const IconArrowRight = make(<><path d="M5 12h14" /><path d="M13 6l6 6-6 6" /></>)
export const IconArrowLeft = make(<><path d="M19 12H5" /><path d="M11 6l-6 6 6 6" /></>)
export const IconChevronLeft = make(<path d="M15 6l-6 6 6 6" />)
export const IconChevronRight = make(<path d="M9 6l6 6-6 6" />)
export const IconPlus = make(<><path d="M12 5v14" /><path d="M5 12h14" /></>)
export const IconMinus = make(<path d="M5 12h14" />)
export const IconEdit = make(<><path d="M4 20h4L19 9l-4-4L4 16z" /><path d="M13.5 6.5l4 4" /></>)
export const IconTrash = make(<><path d="M4 7h16" /><path d="M10 11v6" /><path d="M14 11v6" /><path d="M6 7l1 13h10l1-13" /><path d="M9 7V4h6v3" /></>)
export const IconImage = make(<><rect x="3" y="4" width="18" height="16" rx="3" /><circle cx="9" cy="10" r="2" /><path d="M21 16l-5-5-9 9" /></>)
export const IconLogout = make(<><path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3" /><path d="M10 16l-4-4 4-4" /><path d="M6 12h10" /></>)
export const IconExternal = make(<><path d="M14 4h6v6" /><path d="M20 4l-9 9" /><path d="M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4" /></>)
export const IconReset = make(<><path d="M4 12a8 8 0 1 0 2.4-5.7" /><path d="M4 4v4h4" /></>)
export const IconGrid = make(<><rect x="4" y="4" width="7" height="7" rx="1.5" /><rect x="13" y="4" width="7" height="7" rx="1.5" /><rect x="4" y="13" width="7" height="7" rx="1.5" /><rect x="13" y="13" width="7" height="7" rx="1.5" /></>)
export const IconGalaxy = make(<><circle cx="12" cy="12" r="1.6" /><path d="M12 4c5 0 8 3.5 6.5 7" /><path d="M12 20c-5 0-8-3.5-6.5-7" /><path d="M4.5 9C6 6 9 5.5 11 7" /><path d="M19.5 15c-1.5 3-4.5 3.5-6.5 2" /></>)
export const IconPlanet = make(<><circle cx="12" cy="12" r="5.5" /><path d="M3 15.5c-1.2 1.8 1.2 2.6 5.6 1.7 4.6-1 9.6-3.6 11.8-6 1.9-2 1-3.3-2.2-3" /></>)
export const IconList = make(<><path d="M9 6h11" /><path d="M9 12h11" /><path d="M9 18h11" /><circle cx="4.5" cy="6" r="1" /><circle cx="4.5" cy="12" r="1" /><circle cx="4.5" cy="18" r="1" /></>)
export const IconBold = make(<path d="M7 5h6a3.5 3.5 0 0 1 0 7H7zM7 12h7a3.5 3.5 0 0 1 0 7H7z" />)
export const IconItalic = make(<><path d="M10 5h8" /><path d="M6 19h8" /><path d="M14 5l-4 14" /></>)
export const IconLink = make(<><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" /><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></>)
export const IconGithub = make(<path d="M9 19c-4 1.3-4-2-6-2.5m12 4.5v-3.5c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.2 4.2 0 0 0-.1-3.2s-1.1-.3-3.5 1.3a12 12 0 0 0-6.2 0C6.5 2.8 5.4 3.1 5.4 3.1a4.2 4.2 0 0 0-.1 3.2A4.6 4.6 0 0 0 4 9.5c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2V21" />)
export const IconLinkedin = make(<><rect x="3" y="3" width="18" height="18" rx="3" /><path d="M8 10v7" /><path d="M8 7v.01" /><path d="M12 17v-4a2 2 0 0 1 4 0v4" /><path d="M12 10v7" /></>)
export const IconMail = make(<><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="M3.5 6.5L12 13l8.5-6.5" /></>)
export const IconSpark = make(<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z" />)
export const IconDocument = make(<><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5" /><path d="M9 13h6" /><path d="M9 17h4" /></>)
export const IconDownload = make(<><path d="M12 4v11" /><path d="M7 10l5 5 5-5" /><path d="M5 20h14" /></>)
export const IconUpload = make(<><path d="M12 15V4" /><path d="M7 9l5-5 5 5" /><path d="M5 20h14" /></>)
export const IconStar = make(<><circle cx="12" cy="12" r="3" /><path d="M12 2v4" /><path d="M12 18v4" /><path d="M2 12h4" /><path d="M18 12h4" /><path d="M5 5l2.5 2.5" /><path d="M16.5 16.5L19 19" /><path d="M19 5l-2.5 2.5" /><path d="M7.5 16.5L5 19" /></>)
