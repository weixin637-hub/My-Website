// Hard-coded sample content (PRD build phase 1). The owner replaces all of it
// from the browser in edit mode; nothing here is meant to be final.

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c])
}

function svgUrl(svg) {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

/** Generated placeholder artwork for a sample certificate. */
export function makeCertificateArt(name, issuer, accent = '#8b5cf6') {
  const words = String(name).split(' ')
  const lines = []
  let line = ''
  for (const w of words) {
    if ((line + ' ' + w).trim().length > 24) {
      lines.push(line.trim())
      line = w
    } else line += ' ' + w
  }
  if (line.trim()) lines.push(line.trim())
  const title = lines
    .slice(0, 3)
    .map((l, i) => `<text x="400" y="${250 + i * 46}" text-anchor="middle" font-family="Georgia, serif" font-size="40" fill="#f5f0ff">${esc(l)}</text>`)
    .join('')

  return svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 560" width="800" height="560">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1a0f38"/><stop offset="1" stop-color="#07040f"/></linearGradient>
    <radialGradient id="seal" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fff4d6"/><stop offset=".5" stop-color="${accent}"/><stop offset="1" stop-color="#2a1260"/></radialGradient>
  </defs>
  <rect width="800" height="560" fill="url(#bg)"/>
  <rect x="22" y="22" width="756" height="516" rx="18" fill="none" stroke="${accent}" stroke-opacity=".7" stroke-width="2"/>
  <rect x="36" y="36" width="728" height="488" rx="12" fill="none" stroke="#f5f0ff" stroke-opacity=".15"/>
  <text x="400" y="120" text-anchor="middle" font-family="Arial, sans-serif" font-size="18" letter-spacing="8" fill="${accent}">CERTIFICATE</text>
  <text x="400" y="170" text-anchor="middle" font-family="Arial, sans-serif" font-size="16" fill="#c4b8e6">awarded to Wei Xin for completing</text>
  ${title}
  <line x1="250" y1="420" x2="550" y2="420" stroke="#f5f0ff" stroke-opacity=".25"/>
  <text x="400" y="452" text-anchor="middle" font-family="Arial, sans-serif" font-size="18" fill="#c4b8e6">${esc(issuer)}</text>
  <circle cx="680" cy="450" r="42" fill="url(#seal)" opacity=".9"/>
  <text x="680" y="456" text-anchor="middle" font-family="Arial, sans-serif" font-size="14" font-weight="700" fill="#1a0b3d">SAMPLE</text>
</svg>`)
}

/** Default avatar shown until the owner uploads a profile picture (H-2). */
export const DEFAULT_AVATAR = svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="400" height="400">
  <defs>
    <radialGradient id="a" cx="35%" cy="30%" r="80%"><stop offset="0" stop-color="#c4a5ff"/><stop offset=".55" stop-color="#5b2fd0"/><stop offset="1" stop-color="#140a33"/></radialGradient>
  </defs>
  <rect width="400" height="400" fill="url(#a)"/>
  <circle cx="200" cy="160" r="70" fill="#f5f0ff" fill-opacity=".9"/>
  <path d="M70 380c10-80 70-130 130-130s120 50 130 130z" fill="#f5f0ff" fill-opacity=".9"/>
</svg>`)

const ABOUT_HTML = `<p>Hi! I'm <strong>Wei Xin</strong>, a student in the <strong>Diploma in Applied AI &amp; Analytics</strong> at Republic Polytechnic. I enjoy turning messy data into clear stories and building small AI-powered tools that make everyday tasks easier.</p>
<p>Things I'm exploring right now:</p>
<ul><li>Machine learning and data analytics</li><li>Building websites and interactive visualisations</li><li>Learning something new every week, one certificate at a time</li></ul>
<p><em>This is sample text. Switch on edit mode to write your own.</em></p>`

const certs = [
  ['Python for Data Science', 'Stellar Academy', '2026-10', '#f59e0b'],
  ['Machine Learning Foundations', 'Nova Institute', '2026-08', '#8b5cf6'],
  ['Generative AI Fundamentals', 'Orbit Learning', '2026-06', '#f472b6'],
  ['SQL for Data Analysis', 'Stellar Academy', '2026-03', '#38bdf8'],
  ['Data Visualisation Essentials', 'Nova Institute', '2025-12', '#34d399'],
  ['Cloud Computing Basics', 'Orbit Learning', '2025-09', '#60a5fa'],
  ['Responsible AI Practices', 'Nova Institute', '2025-07', '#c084fc'],
  ['Spreadsheet Analytics', 'Stellar Academy', '2025-05', '#fb7185'],
].map(([name, issuer, date, accent], i) => ({
  id: `cert_sample_${i + 1}`,
  name,
  issuer,
  date,
  link: '',
  description: `Sample entry. Replace with what this certificate covered and what you learned from ${name.toLowerCase()}.`,
  image: makeCertificateArt(name, issuer, accent),
  imageAlt: `${name} certificate from ${issuer}`,
}))

const stages = [
  {
    id: 'stage_primary',
    label: 'Primary School',
    school: 'Your Primary School',
    course: '',
    start: '2015-01',
    end: '2020-11',
    endPresent: false,
    status: 'completed',
    description:
      '<p>Where the journey began. Replace this with your favourite subjects, CCAs and the memories that shaped you.</p>',
    image: null,
    imageAlt: '',
  },
  {
    id: 'stage_secondary',
    label: 'Secondary School',
    school: 'Your Secondary School',
    course: 'GCE O-Level',
    start: '2021-01',
    end: '2024-11',
    endPresent: false,
    status: 'completed',
    description:
      '<p>Discovered a love for maths and computing. Add your highlights, CCAs, competitions and lessons learned here.</p>',
    image: null,
    imageAlt: '',
  },
  {
    id: 'stage_rp',
    label: 'Polytechnic',
    school: 'Republic Polytechnic',
    course: 'Diploma in Applied AI & Analytics',
    start: '2025-04',
    end: '',
    endPresent: true,
    status: 'current',
    description:
      '<p>Learning to build with <strong>data and AI</strong>: Python, machine learning, analytics and visualisation, through RP\'s problem-based learning.</p><ul><li>Hands-on projects every week</li><li>Collecting certifications along the way</li></ul>',
    image: null,
    imageAlt: '',
  },
  {
    id: 'stage_uni',
    label: 'University',
    school: 'Dream university',
    course: 'Degree in Computer Science / Data Science',
    start: '2028-08',
    end: '',
    endPresent: false,
    status: 'future',
    description: '<p>The next planet on the map. Describe the university and degree you are aiming for.</p>',
    image: null,
    imageAlt: '',
  },
  {
    id: 'stage_career',
    label: 'Career',
    school: 'AI & Analytics industry',
    course: 'Data Scientist / AI Engineer',
    start: '2032-01',
    end: '',
    endPresent: false,
    status: 'future',
    description: '<p>The long-term goal. What kind of work do you want to be doing, and what impact do you want to make?</p>',
    image: null,
    imageAlt: '',
  },
]

const projects = [
  {
    id: 'project_portfolio',
    name: 'Personal Portfolio Website',
    description:
      'This website: a galaxy-themed personal profile built with React, Vite, Tailwind CSS and three.js, featuring a life roadmap of planets, a certificate galaxy and this projects vortex.',
    link: 'https://github.com/weixin637-hub/My-Website',
  },
  {
    id: 'project_sample_1',
    name: 'Data Dashboard (sample)',
    description: 'Sample entry. Describe a data analytics project: the question you answered, the data you used and what you found.',
    link: '',
  },
  {
    id: 'project_sample_2',
    name: 'Machine Learning Model (sample)',
    description: 'Sample entry. Describe a model you trained, how you evaluated it and what you learned along the way.',
    link: '',
  },
  {
    id: 'project_sample_3',
    name: 'AI Chatbot (sample)',
    description: 'Sample entry. Describe an AI-powered tool you built, who it helps and how it works.',
    link: '',
  },
  {
    id: 'project_sample_4',
    name: 'School Group Project (sample)',
    description: 'Sample entry. Describe a group project, your role in the team and the result.',
    link: '',
  },
]

export const SAMPLE_DATA = {
  version: 1,
  updatedAt: '2026-12-07T00:00:00.000Z',
  profile: {
    name: 'Wei Xin',
    tagline: 'Applied AI & Analytics student at Republic Polytechnic',
    avatar: null,
    avatarAlt: 'Portrait of Wei Xin',
    about: ABOUT_HTML,
    links: {
      linkedin: '',
      github: 'https://github.com/weixin637-hub',
      email: '',
    },
  },
  stages,
  certs,
  projects,
}
