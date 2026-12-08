// Session start times for the landing page countdown and "next open
// session" picks. Sessions are stored as a date ("2026-12-12") plus a free
// text time range in either "07:00 - 09:00" (24h) or "7am - 9am" (12h)
// form; all sessions are in Bangalore, so times are Asia/Kolkata (+05:30).

// Start of a time range as { h, m } in 24h, or null if it can't be read.
export function parseStartTime(time) {
  const start = String(time || '').split(/\s*[-–—]\s*|\s+to\s+/i)[0].trim()
  const m = start.match(/^(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?$/i)
  if (!m) return null
  let h = parseInt(m[1], 10)
  const min = parseInt(m[2] || '0', 10)
  const period = m[3] && m[3].toLowerCase()
  if (period === 'pm' && h !== 12) h += 12
  if (period === 'am' && h === 12) h = 0
  if (h > 23 || min > 59) return null
  return { h, m: min }
}

// The session's start as a Date, or null when the date or time can't be read.
export function sessionStart(session) {
  if (!session || !/^\d{4}-\d{2}-\d{2}$/.test(session.date || '')) return null
  const t = parseStartTime(session.time)
  if (!t) return null
  const pad = (n) => String(n).padStart(2, '0')
  return new Date(`${session.date}T${pad(t.h)}:${pad(t.m)}:00+05:30`)
}

export function spotsLeft(session) {
  return Math.max(0, (session.maxSlots || 0) - (session.takenSlots || 0))
}

// The soonest session that hasn't started and still has spots.
export function nextOpenSession(sessions, now = new Date()) {
  return (sessions || [])
    .map(s => ({ s, at: sessionStart(s) }))
    .filter(({ s, at }) => at && at > now && spotsLeft(s) > 0)
    .sort((a, b) => a.at - b.at)[0] || null
}

// Whole days/hours/minutes/seconds until `at`, never negative.
export function countdownParts(at, now = new Date()) {
  const diff = Math.max(0, Math.floor((at - now) / 1000))
  return {
    days: Math.floor(diff / 86400),
    hours: Math.floor((diff % 86400) / 3600),
    minutes: Math.floor((diff % 3600) / 60),
    seconds: diff % 60
  }
}
