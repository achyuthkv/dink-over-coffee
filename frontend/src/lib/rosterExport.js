// Getting a session's registrations out of DoC: the spreadsheet export, and
// the lines PlayLadder's "Add players" box reads. Pure functions.
import { csvField } from './duprCsv.js'

const COLUMNS = [
  ['Name', p => p.name],
  ['DUPR ID', p => cleanId(p.dupr_id)],
  ['Phone', p => p.phone],
  ['Partner', p => p.partner_name],
  ['Partner DUPR ID', p => cleanId(p.partner_dupr_id)],
  ['Partner Phone', p => p.partner_phone],
  ['Skill', p => p.skill],
  ['Status', p => p.status],
  ['Paid', p => p.paid ? 'Yes' : 'No'],
  ['Registered At', p => p.created_at],
]

const cleanId = (s) => String(s || '').replace(/\s/g, '').toUpperCase()
// Commas and brackets mark the DUPR ID in PlayLadder, so names can't hold them.
const cleanName = (s) => String(s || '').replace(/[,()\t\r\n]+/g, ' ').replace(/\s+/g, ' ').trim()

export function buildPlayersCsv(players) {
  return [COLUMNS.map(c => c[0]), ...players.map(p => COLUMNS.map(c => c[1](p) ?? ''))]
    .map(r => r.map(csvField).join(',')).join('\n') + '\n'
}

// Confirmed players only. "Name, ID" per line, or "A (ID) & B (ID)" for a team.
export function playladderRoster(players) {
  const withId = (name, id) => id ? `${name} (${id})` : name
  return players.filter(p => p.status === 'confirmed').map(p => {
    const name = cleanName(p.name), id = cleanId(p.dupr_id)
    const partner = cleanName(p.partner_name)
    if (partner) return `${withId(name, id)} & ${withId(partner, cleanId(p.partner_dupr_id))}`
    return id ? `${name}, ${id}` : name
  }).join('\n')
}
