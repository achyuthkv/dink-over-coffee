// Plain-text messages for WhatsApp: one round's games, or the standings.

import { FORMATS } from './formats.js'
import { groupLabel } from './stages.js'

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

export const whatsappUrl = (text) => `https://wa.me/?text=${encodeURIComponent(text)}`
