// Games organised by court, the way scoring happens on the day: each court
// works down its own queue, and courts drift apart (Court 1 can be on
// round 4 while Court 2 is still on round 3). Shared by the host screen,
// the organizer ladder screen and the public scoring link.

const order = (x, y) => x.round - y.round || x.court - y.court
const playersOf = (f) => [f.a1, f.a2, f.b1, f.b2].filter(Boolean)

// The courts that have games, in order.
export function courtsOf(fixtures) {
  return [...new Set(fixtures.map(f => f.court))].sort((a, b) => a - b)
}

// For the chosen courts: the game on each court now (its first unscored
// game), the rest still to play, and the scored games newest first.
export function courtQueue(fixtures, courts) {
  const on = new Set(courts)
  const mine = fixtures.filter(f => on.has(f.court))
  const pending = mine.filter(f => f.status !== 'completed').sort(order)
  const now = courts.map(c => pending.find(f => f.court === c)).filter(Boolean)
  const nowIds = new Set(now.map(f => f.id))
  return {
    now,
    upNext: pending.filter(f => !nowIds.has(f.id)),
    done: mine.filter(f => f.status === 'completed').sort((x, y) => order(y, x))
  }
}

// Consecutive games of the same round, as [round, games] pairs, in the
// order given. For stacking long lists under small round headings.
export function byRound(list) {
  const out = []
  for (const f of list) {
    const last = out[out.length - 1]
    if (last && last[0] === f.round) last[1].push(f)
    else out.push([f.round, [f]])
  }
  return out
}

// Who in this game is still playing an earlier round on another court,
// and where. Null when everyone is free.
export function waitingOn(f, fixtures) {
  const ids = new Set(playersOf(f))
  const busy = fixtures.filter(g => g.id !== f.id && g.status !== 'completed' && g.round < f.round && playersOf(g).some(id => ids.has(id)))
  if (!busy.length) return null
  return {
    players: [...new Set(busy.flatMap(g => playersOf(g).filter(id => ids.has(id))))],
    courts: [...new Set(busy.map(g => g.court))].sort((a, b) => a - b)
  }
}
