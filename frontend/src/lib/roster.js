// Turning what a host pastes, or what players submitted on the sign-up
// link, into roster rows. Pure functions.

const clean = (s) => String(s || '').trim().replace(/\s+/g, ' ')
const DUPR = /^[A-Z0-9]{4,10}$/
export const normDupr = (s) => {
  const v = String(s || '').replace(/\s/g, '').toUpperCase()
  return DUPR.test(v) ? v : null
}

// One entry per line. "Name", or "Name, DUPRID" (comma or tab). For fixed
// doubles a line may hold a team: "A & B", "A / B" or "A + B", each name
// optionally followed by its DUPR ID in brackets: "A (AB12C3) & B".
// Returns [{ name, dupr_id }] in order, teams as two consecutive rows.
export function parseRoster(text) {
  const out = []
  for (const raw of String(text || '').split(/\r?\n/)) {
    const line = raw.trim().replace(/^\d+[.)]\s*/, '') // "1. Name" lists from WhatsApp
    if (!line) continue
    const parts = line.split(/\s+(?:&|\/|\+|and)\s+/i)
    for (const part of parts) {
      let name = part, dupr = null
      const bracket = part.match(/^(.*?)\s*\(([^)]*)\)\s*$/)
      const comma = part.split(/\s*[,\t]\s*/)
      if (bracket) { name = bracket[1]; dupr = normDupr(bracket[2]) }
      else if (comma.length > 1) { name = comma[0]; dupr = normDupr(comma[1]) }
      name = clean(name)
      if (name) out.push({ name, dupr_id: dupr })
    }
  }
  return out
}

// Rows to add, skipping names already on the roster (case-insensitive) and
// repeats within the batch.
export function freshRows(rows, existing) {
  const seen = new Set(existing.map(p => clean(p.name).toLowerCase()))
  return rows.filter(r => {
    const k = clean(r.name).toLowerCase()
    if (!k || seen.has(k)) return false
    seen.add(k); return true
  })
}

// Sign-ups to roster rows: the player, then their partner when one is named.
export function rowsFromSignups(signups) {
  const out = []
  for (const s of signups) {
    out.push({ name: clean(s.name), dupr_id: normDupr(s.dupr_id), signup_id: s.id })
    if (s.partner_name) out.push({ name: clean(s.partner_name), dupr_id: null, signup_id: null })
  }
  return out
}

// Fixed doubles: consecutive roster rows form a team.
export function teamsFromRoster(players) {
  const teams = []
  for (let i = 0; i + 1 < players.length; i += 2) teams.push([players[i].id, players[i + 1].id])
  return teams
}

// Who sits out each round: roster minus anyone on a court that round.
export function sitOutsByRound(players, fixtures) {
  const byRound = new Map()
  for (const f of fixtures) {
    if (!byRound.has(f.round)) byRound.set(f.round, new Set())
    for (const p of [f.a1, f.a2, f.b1, f.b2]) if (p) byRound.get(f.round).add(p)
  }
  // Final rounds (groups and a final) only count players in the final or
  // the plate as sitting out.
  const late = (f) => f.stage === 'final' || f.stage === 'plate'
  const finalists = new Set(fixtures.filter(late).flatMap(f => [f.a1, f.a2, f.b1, f.b2]))
  const finalRounds = new Set(fixtures.filter(late).map(f => f.round))
  const out = new Map()
  for (const [r, on] of byRound) {
    const pool = finalRounds.has(r) ? players.filter(p => finalists.has(p.id)) : players
    out.set(r, pool.filter(p => !on.has(p.id)).map(p => p.name))
  }
  return out
}
