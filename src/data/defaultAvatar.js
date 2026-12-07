// @ts-check

/** Default avatar shown until the owner uploads a profile picture (PRD H-2). */
export const DEFAULT_AVATAR = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="400" height="400">
  <defs>
    <radialGradient id="a" cx="35%" cy="30%" r="80%"><stop offset="0" stop-color="#c4a5ff"/><stop offset=".55" stop-color="#5b2fd0"/><stop offset="1" stop-color="#140a33"/></radialGradient>
  </defs>
  <rect width="400" height="400" fill="url(#a)"/>
  <circle cx="200" cy="160" r="70" fill="#f5f0ff" fill-opacity=".9"/>
  <path d="M70 380c10-80 70-130 130-130s120 50 130 130z" fill="#f5f0ff" fill-opacity=".9"/>
</svg>`)}`
