import { computeLadderStandings } from './ladder.js'

// The Wall of Fame: the podium of every finished DUPR ladder, newest first.
// Only ladders marked "completed" count, so a half-scored one never shows.

// Top three of one ladder, from its roster and fixtures. Players level on
// wins, point difference and points share a rank (shown as "joint").
export function podiumFor(players, fixtures) {
  const rows = computeLadderStandings(players, fixtures).filter(r => r.played > 0)
  return rows.filter(r => r.rank <= 3).slice(0, 4)
}

// Groups rows by event and turns each finished ladder into a wall entry.
export function buildWall(events, players, fixtures) {
  const byEvent = (list) => {
    const m = new Map()
    for (const x of list) {
      if (!m.has(x.event_id)) m.set(x.event_id, [])
      m.get(x.event_id).push(x)
    }
    return m
  }
  const p = byEvent(players)
  const f = byEvent(fixtures)
  return events
    .map(e => ({ event: e, podium: podiumFor(p.get(e.id) || [], f.get(e.id) || []), games: (f.get(e.id) || []).filter(x => x.status === 'completed').length }))
    .filter(w => w.podium.length > 0)
    .sort((a, b) => (b.event.event_date || '').localeCompare(a.event.event_date || '') || (b.event.created_at || '').localeCompare(a.event.created_at || ''))
}

export const signed = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0')
