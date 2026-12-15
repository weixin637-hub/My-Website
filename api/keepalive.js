// Vercel Serverless Function: GET /api/keepalive
//
// Called once a day by Vercel Cron (see "crons" in vercel.json) so the
// Supabase free-tier project never sits idle long enough to be paused
// (Supabase pauses free projects after 7 days without activity).
//
// It performs one tiny, read-only query (the profile row's id) using the same
// public URL + publishable key as the website. It cannot change any data.
//
// Only Vercel Cron may call it: the CRON_SECRET environment variable must be set
// in Vercel (Vercel Cron then sends it automatically). Without it, every
// request is refused, so a missing setting can't leave the endpoint open.
import { createHash, timingSafeEqual } from 'node:crypto'

/** Compare two strings without revealing, through timing, how much matched. */
const sameText = (a, b) => {
  const hash = (text) => createHash('sha256').update(text).digest()
  return timingSafeEqual(hash(a), hash(b))
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')

  const secret = process.env.CRON_SECRET
  if (!secret) console.error('keepalive: refused, because CRON_SECRET is not set in Vercel')
  if (!secret || !sameText(String(req.headers.authorization ?? ''), `Bearer ${secret}`)) {
    return res.status(401).json({ ok: false, error: 'Unauthorized' })
  }

  const url = process.env.VITE_SUPABASE_URL
  const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY
  if (!url || !key) {
    return res.status(500).json({ ok: false, error: 'Supabase environment variables are not set' })
  }

  try {
    const r = await fetch(`${url}/rest/v1/profile?select=id&limit=1`, {
      headers: { apikey: key },
      signal: AbortSignal.timeout(8000),
    })
    if (!r.ok) {
      // Logged so the reason shows up in Vercel's Logs, not just the status code.
      console.error(`keepalive: Supabase responded with ${r.status}: ${await r.text().catch(() => '<no body>')}`)
      return res.status(502).json({ ok: false, error: `Supabase responded with ${r.status}` })
    }
    return res.status(200).json({ ok: true, pingedAt: new Date().toISOString() })
  } catch (err) {
    console.error('keepalive: could not reach Supabase:', err)
    return res.status(502).json({ ok: false, error: 'Could not reach Supabase' })
  }
}
