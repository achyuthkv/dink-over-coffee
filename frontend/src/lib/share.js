// Plain-text messages for WhatsApp: one round's games, or the standings.

import { FORMATS } from './formats.js'
import { groupLabel } from './stages.js'
import { fmtClock } from './clock.js'

const sideText = (names, a, b) => [a, b].filter(Boolean).map(id => names.get(id) || 'Player').join(' & ')

export function roundText({ event, names, fixtures, round, sitOuts, url, time }) {
  const games = fixtures.filter(f => f.round === round).sort((a, b) => a.court - b.court)
  const lines = [`${event.name}: round ${round}${games.some(f => f.stage === 'final') ? ' (final)' : ''}${time ? `, ${time}` : ''}`, '']
  for (const f of games) {
    const where = groupLabel(f) && f.stage !== 'final' ? `Court ${f.court} (${groupLabel(f)})` : `Court ${f.court}`
    const score = f.status === 'completed' ? ` ${f.score_a}-${f.score_b}` : ''
    lines.push(`${where}: ${sideText(names, f.a1, f.a2)} v ${sideText(names, f.b1, f.b2)}${score}`)
  }
  const out = sitOuts?.get(round)
  if (out?.length) lines.push('', `Sitting out: ${out.join(', ')}`)
  if (url) lines.push('', `Live scores: ${url}`)
  return lines.join('\n')
}

export function standingsText({ event, rows, title, url, limit = 10 }) {
  const fmt = FORMATS[event.format]
  const stat = (r) => (fmt.rankBy === 'points' ? `${r.pf} pts` : fmt.rankBy === 'court' ? `${r.courtPts} CP` : `${r.won}-${r.lost}`)
  const lines = [`${event.name}: ${title || 'standings'}`, '']
  for (const r of rows.filter(r => r.played).slice(0, limit)) lines.push(`${r.rank}. ${r.name}, ${stat(r)}`)
  if (url) lines.push('', `Full results: ${url}`)
  return lines.join('\n')
}

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
function dayText(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) return ''
  const [y, m, d] = date.split('-').map(Number)
  return `${DOW[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]} ${d} ${MON[m - 1]}`
}

// The sign-up invite: what, when, where, then the link last so WhatsApp's
// preview card (api/_lib/ladderPreview.js) sits under a readable message.
export function signupText({ event, club, url, count = 0 }) {
  const fmt = FORMATS[event.format] || FORMATS.rotating
  const time = event.start_time && event.end_time ? `${fmtClock(event.start_time)} to ${fmtClock(event.end_time)}` : event.start_time ? fmtClock(event.start_time) : ''
  const lines = [`🏓 ${event.name}${club ? ` · ${club}` : ''}`]
  const when = [dayText(event.event_date), time].filter(Boolean).join(', ')
  if (when) lines.push(`📅 ${when}`)
  if (event.venue) lines.push(`📍 ${event.venue}`)
  lines.push(`${fmt.label}${event.is_dupr ? ' · DUPR, add your DUPR ID' : ''}${count ? ` · ${count} in so far` : ''}`)
  lines.push('', `Sign up here: ${url}`)
  return lines.join('\n')
}

export const whatsappUrl = (text) => `https://wa.me/?text=${encodeURIComponent(text)}`
