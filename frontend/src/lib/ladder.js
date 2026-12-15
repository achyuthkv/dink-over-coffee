// DUPR ladder ("king/queen of the court") with rotating partners.
//
// Every game is doubles with fresh pairs. The generator aims for everyone
// to partner everyone else once and to face everyone about equally often,
// with sit-outs shared fairly when there are more players than court spots.
// A perfect schedule only exists for some player counts (and only with
// enough rounds), so it searches for the most even one it can find:
// repeated partners cost the most, uneven opponent counts cost less.
//
// Pure functions only; the admin screen saves the result to ladder_fixtures.

// Small seeded random generator, so "Generate" is repeatable and
// "Shuffle" just means a new seed.
export function rng(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6D2B79F5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const key = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`)
const PARTNER_WEIGHT = 20

function shuffle(list, rand) {
  const a = list.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

// Games a round can hold: limited by courts and by groups of four.
export function gamesPerRound(playerCount, courts) {
  return Math.max(0, Math.min(courts, Math.floor(playerCount / 4)))
}

// Rounds needed for everyone to partner everyone else once (rounded up).
export function roundsForFullRotation(playerCount, courts) {
  const perRound = gamesPerRound(playerCount, courts)
  if (!perRound) return 0
  return Math.ceil((playerCount * (playerCount - 1)) / 4 / perRound)
}

// A sensible default: the full rotation, capped at what fits in a
// two-hour session (about 8 rounds of games to 11).
export function suggestRounds(playerCount, courts, cap = 8) {
  return Math.min(roundsForFullRotation(playerCount, courts), cap)
}

function gameCost(g, partners, opponents) {
  const [a1, a2, b1, b2] = g
  const p = (x, y) => partners.get(key(x, y)) || 0
  const o = (x, y) => opponents.get(key(x, y)) || 0
  return PARTNER_WEIGHT * (p(a1, a2) + p(b1, b2)) + o(a1, b1) + o(a1, b2) + o(a2, b1) + o(a2, b2)
}

// Best of the three ways to split four players into two pairs.
function bestSplit([w, x, y, z], partners, opponents) {
  let best = null
  for (const g of [[w, x, y, z], [w, y, x, z], [w, z, x, y]]) {
    const c = gameCost(g, partners, opponents)
    if (!best || c < best.c) best = { g, c }
  }
  return best
}

function arrangeRound(playing, games, partners, opponents, rand) {
  let best = null
  for (let attempt = 0; attempt < 24; attempt++) {
    const order = shuffle(playing, rand)
    let groups = []
    for (let i = 0; i < games; i++) groups.push(order.slice(i * 4, i * 4 + 4))
    let splits = groups.map(gr => bestSplit(gr, partners, opponents))
    let total = splits.reduce((s, x) => s + x.c, 0)

    // Hill-climb: swap players between games while it helps.
    let improved = true
    while (improved && games > 1) {
      improved = false
      for (let i = 0; i < games && !improved; i++) {
        for (let j = i + 1; j < games && !improved; j++) {
          for (let pi = 0; pi < 4 && !improved; pi++) {
            for (let pj = 0; pj < 4 && !improved; pj++) {
              const gi = groups[i].slice(); const gj = groups[j].slice()
              ;[gi[pi], gj[pj]] = [gj[pj], gi[pi]]
              const si = bestSplit(gi, partners, opponents); const sj = bestSplit(gj, partners, opponents)
              if (si.c + sj.c < splits[i].c + splits[j].c) {
                total += si.c + sj.c - splits[i].c - splits[j].c
                groups[i] = gi; groups[j] = gj; splits[i] = si; splits[j] = sj
                improved = true
              }
            }
          }
        }
      }
    }
    if (!best || total < best.total) best = { total, games: splits.map(s => s.g) }
    if (best.total === 0) break
  }
  return best.games
}

// `history`: games already played (a redraw after the roster changed), so
// new rounds avoid repeat partners and share games fairly. Players new to
// the event start level with the fewest games so far, so they join the
// rotation rather than play every round until they catch up.
function buildSchedule(ids, courts, rounds, rand, history = [], startRound = 1) {
  const n = ids.length
  const games = gamesPerRound(n, courts)
  const played = new Map(ids.map(id => [id, 0]))
  const satLast = new Set()
  const partners = new Map()
  const opponents = new Map()
  const fixtures = []

  if (history.length) {
    for (const f of history) {
      for (const [x, y] of [[f.a1, f.a2], [f.b1, f.b2]]) partners.set(key(x, y), (partners.get(key(x, y)) || 0) + 1)
      for (const [x, y] of [[f.a1, f.b1], [f.a1, f.b2], [f.a2, f.b1], [f.a2, f.b2]]) opponents.set(key(x, y), (opponents.get(key(x, y)) || 0) + 1)
      for (const p of [f.a1, f.a2, f.b1, f.b2]) if (played.has(p)) played.set(p, played.get(p) + 1)
    }
    const veterans = new Set(history.flatMap(f => [f.a1, f.a2, f.b1, f.b2]))
    const floor = Math.min(...ids.filter(id => veterans.has(id)).map(id => played.get(id)), Infinity)
    if (Number.isFinite(floor)) for (const id of ids) if (!veterans.has(id)) played.set(id, floor)
    const last = Math.max(...history.map(f => f.round))
    const onLast = new Set(history.filter(f => f.round === last).flatMap(f => [f.a1, f.a2, f.b1, f.b2]))
    for (const id of ids) if (veterans.has(id) && !onLast.has(id)) satLast.add(id)
  }

  for (let r = startRound; r < startRound + rounds; r++) {
    // Who plays: fewest games first; those who sat out last round next;
    // random among equals.
    const ranked = shuffle(ids, rand).sort((a, b) =>
      (played.get(a) - played.get(b)) || ((satLast.has(b) ? 1 : 0) - (satLast.has(a) ? 1 : 0))
    )
    const playing = ranked.slice(0, games * 4)
    const sitting = ranked.slice(games * 4)

    const round = arrangeRound(playing, games, partners, opponents, rand)
    round.forEach(([a1, a2, b1, b2], i) => {
      fixtures.push({ round: r, court: i + 1, a1, a2, b1, b2 })
      for (const [x, y] of [[a1, a2], [b1, b2]]) partners.set(key(x, y), (partners.get(key(x, y)) || 0) + 1)
      for (const [x, y] of [[a1, b1], [a1, b2], [a2, b1], [a2, b2]]) opponents.set(key(x, y), (opponents.get(key(x, y)) || 0) + 1)
      for (const p of [a1, a2, b1, b2]) played.set(p, played.get(p) + 1)
    })
    satLast.clear()
    sitting.forEach(p => satLast.add(p))
  }
  return fixtures
}

// How even a schedule is. Lower `cost` is better.
export function scheduleStats(ids, fixtures) {
  const partners = new Map(); const opponents = new Map(); const played = new Map(ids.map(id => [id, 0]))
  for (const f of fixtures) {
    for (const [x, y] of [[f.a1, f.a2], [f.b1, f.b2]]) partners.set(key(x, y), (partners.get(key(x, y)) || 0) + 1)
    for (const [x, y] of [[f.a1, f.b1], [f.a1, f.b2], [f.a2, f.b1], [f.a2, f.b2]]) opponents.set(key(x, y), (opponents.get(key(x, y)) || 0) + 1)
    for (const p of [f.a1, f.a2, f.b1, f.b2]) played.set(p, (played.get(p) || 0) + 1)
  }
  const games = [...played.values()]
  let repeatPartners = 0; let cost = 0
  for (const c of partners.values()) { if (c > 1) repeatPartners += c - 1; cost += PARTNER_WEIGHT * c * c }
  for (const c of opponents.values()) cost += c * c
  const pairs = (ids.length * (ids.length - 1)) / 2
  return {
    gamesMin: games.length ? Math.min(...games) : 0,
    gamesMax: games.length ? Math.max(...games) : 0,
    distinctPartners: partners.size,
    possiblePartners: pairs,
    repeatPartners,
    cost
  }
}

// Build the whole draw. `ids` are ladder_players ids in any order.
// Tries many full schedules and keeps the most even one.
export function generateFixtures(ids, { courts = 2, rounds, seed = 1, attempts = 60, history = [], startRound = 1 } = {}) {
  if (ids.length < 4) throw new Error('Need at least 4 players for doubles.')
  if (new Set(ids).size !== ids.length) throw new Error('A player is on the roster twice.')
  const r = rounds ?? suggestRounds(ids.length, courts)
  if (!(r >= 1)) throw new Error('Pick at least one round.')
  const rand = rng(seed)
  let best = null
  for (let i = 0; i < attempts; i++) {
    const fixtures = buildSchedule(ids, courts, r, rand, history, startRound)
    const stats = scheduleStats(ids, history.length ? [...history, ...fixtures] : fixtures)
    if (!best || stats.cost < best.stats.cost) best = { fixtures, stats }
  }
  return best.fixtures
}

// ── Scores and standings ────────────────────────────────────────────────

// Returns an error message, or null if the score can be saved.
export function scoreError(a, b) {
  const ok = (v) => Number.isInteger(v) && v >= 0 && v <= 99
  if (!ok(a) || !ok(b)) return 'Scores must be whole numbers from 0 to 99.'
  if (a === b) return 'A game can’t end in a tie.'
  return null
}

// Per-player table. Ranked by wins, then point difference, then points
// scored; players level on all three share a rank.
export function computeLadderStandings(players, fixtures) {
  const rows = new Map(players.map(p => [p.id, { id: p.id, name: p.name, played: 0, won: 0, lost: 0, pf: 0, pa: 0 }]))
  for (const f of fixtures) {
    if (f.status !== 'completed' || f.score_a == null || f.score_b == null) continue
    const aWon = f.score_a > f.score_b
    for (const [side, mine, theirs, won] of [[[f.a1, f.a2], f.score_a, f.score_b, aWon], [[f.b1, f.b2], f.score_b, f.score_a, !aWon]]) {
      for (const id of side) {
        const r = rows.get(id)
        if (!r) continue
        r.played++; r.pf += mine; r.pa += theirs
        if (won) r.won++; else r.lost++
      }
    }
  }
  const list = [...rows.values()].map(r => ({ ...r, pd: r.pf - r.pa }))
  list.sort((x, y) => (y.won - x.won) || (y.pd - x.pd) || (y.pf - x.pf) || x.name.localeCompare(y.name))
  list.forEach((r, i) => {
    const prev = list[i - 1]
    r.rank = prev && prev.won === r.won && prev.pd === r.pd && prev.pf === r.pf ? prev.rank : i + 1
  })
  return list
}

// The first round that still has a game to play, or null when all are done.
export function currentRound(fixtures) {
  const open = fixtures.filter(f => f.status !== 'completed').map(f => f.round)
  return open.length ? Math.min(...open) : null
}

// ── Roster from session entries ─────────────────────────────────────────

// Confirmed entries plus any partner named on them, one row each, without
// duplicates (a partner may also have entered on their own).
export function rosterFromEntries(entries) {
  const seen = new Set()
  const out = []
  const add = (name, source_player_id, is_partner) => {
    const clean = String(name || '').trim().replace(/\s+/g, ' ')
    const k = clean.toLowerCase()
    if (!clean || seen.has(k)) return
    seen.add(k)
    out.push({ name: clean, source_player_id, is_partner })
  }
  const confirmed = (entries || []).filter(e => e.status === 'confirmed')
  for (const e of confirmed) add(e.name, e.id, false)
  for (const e of confirmed) if (e.partner_name) add(e.partner_name, e.id, true)
  return out
}
