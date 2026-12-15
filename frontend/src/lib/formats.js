// Play formats for ladder events, and the planner that fits a format to
// the courts and time available. Pure functions; screens save the result.
//
// Every fixture has the same shape whatever the format:
//   { round, court, a1, a2, b1, b2 }   a2/b2 are null in singles
// so one table, one score entry screen and one DUPR export serve them all.
//
//   singles       1v1 round robin. Everyone plays everyone once if time
//                 allows; otherwise opponents are spread as evenly as possible.
//   doubles       Fixed teams of two, team-vs-team round robin.
//   rotating      Rotating partners ("social ladder"): a new partner every
//                 game, aiming to partner everyone once. Ranked by wins.
//   americano     Same rotation as `rotating`, but every point counts: each
//                 player banks the points their side scored, and the table
//                 is ranked by total points. Games to a fixed points total.
//   kotc          King / Queen of the Court. Court 1 is the top court.
//                 Each round winners move up a court and losers move down,
//                 and partners split, so you climb with someone new. Rounds
//                 are made one at a time from the last round's results.

import { rng, generateFixtures as generateRotating, scoreError as winLossScoreError } from './ladder.js'

export const FORMATS = {
  singles: {
    short: 'Singles', label: 'Singles', perSide: 1, rankBy: 'wins',
    blurb: 'One on one. Everyone plays everyone once if time allows.'
  },
  doubles: {
    short: 'Doubles', label: 'Doubles (fixed teams)', perSide: 2, fixedTeams: true, rankBy: 'wins',
    blurb: 'Fixed pairs play every other pair. Standings are by team.'
  },
  rotating: {
    short: 'Rotating', label: 'Rotating partners', perSide: 2, rankBy: 'wins',
    blurb: 'New partner every game. Ranked by wins, then point difference.'
  },
  americano: {
    short: 'Americano', label: 'Americano', perSide: 2, rankBy: 'points', allowTies: true,
    blurb: 'Rotating partners, every point counts. Ranked by total points scored.'
  },
  kotc: {
    short: 'KOTC', label: 'King / Queen of the Court', perSide: 2, rankBy: 'court', dynamic: true,
    blurb: 'Win and move up a court, lose and move down. Partners change every round.'
  }
}

const key = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`)
const bump = (m, k) => m.set(k, (m.get(k) || 0) + 1)

function shuffle(list, rand) {
  const a = list.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

// ── Planner ─────────────────────────────────────────────────────────────

// Rough minutes for one game, by how it's scored. Organizers can override.
export const GAME_MINUTES = { 11: 15, 15: 20, 21: 25 }
export const CHANGEOVER_MINUTES = 2
// Americano games are to a points total; about 35 seconds a rally point.
export const MINUTES_PER_RALLY_POINT = 0.6

// Minutes one game takes for an event: from the points total in Americano,
// otherwise the host's setting (15 for a game to 11).
export const eventGameMinutes = (event) => (event.format === 'americano' && event.points_total ? Math.round(event.points_total * MINUTES_PER_RALLY_POINT) : (event.game_minutes || GAME_MINUTES[11]))
export const eventSlotMinutes = (event) => eventGameMinutes(event) + CHANGEOVER_MINUTES

// How many players a game takes, and how many "units" (players, or teams
// in fixed doubles) meet on one court.
const seatsPerCourt = (format) => (FORMATS[format].perSide === 1 || FORMATS[format].fixedTeams ? 2 : 4)

// Games one round can hold.
export function gamesPerRound(format, units, courts) {
  return Math.max(0, Math.min(courts, Math.floor(units / seatsPerCourt(format))))
}

// Rounds for a complete rotation: everyone meets everyone once (singles,
// doubles) or partners everyone once (rotating, americano). KOTC has none.
export function fullRotationRounds(format, units, courts) {
  const g = gamesPerRound(format, units, courts)
  if (!g || format === 'kotc') return 0
  const meetings = seatsPerCourt(format) === 2 ? (units * (units - 1)) / 2 : (units * (units - 1)) / 4
  return Math.ceil(meetings / g)
}

/**
 * Fit a format to the evening. `units` is players, or teams for fixed
 * doubles. Returns, for each court count from 1 to `courts`, how many
 * rounds fit in `minutes`, how many games each player gets and how many
 * sit out each round, plus the recommended option: the fewest courts that
 * give the most games per player (extra courts nobody can fill are dropped).
 */
export function planEvent({ format, units, courts, minutes, gameMinutes, changeover = CHANGEOVER_MINUTES }) {
  if (!FORMATS[format]) throw new Error(`Unknown format: ${format}`)
  const seats = seatsPerCourt(format)
  const perGame = gameMinutes ?? GAME_MINUTES[11]
  const slot = perGame + changeover
  const options = []
  for (let c = 1; c <= courts; c++) {
    const g = gamesPerRound(format, units, c)
    if (!g || g < c) break // a court nobody can fill adds nothing
    const rounds = Math.max(0, Math.floor((minutes + changeover) / slot))
    const full = fullRotationRounds(format, units, c)
    const playing = g * seats
    options.push({
      courts: c,
      gamesPerRound: g,
      rounds,
      sittingOut: units - playing,
      gamesEach: rounds ? +(rounds * playing / units).toFixed(1) : 0,
      fullRotationRounds: full,
      fullRotationMinutes: full ? full * slot - changeover : 0,
      completesRotation: full > 0 && rounds >= full,
      minutesUsed: rounds ? rounds * slot - changeover : 0
    })
  }
  let best = null
  for (const o of options) if (!best || o.gamesEach > best.gamesEach) best = o
  return { options, recommended: best, slotMinutes: slot }
}

// Americano: the even points total that fits a round's playing time.
export function americanoPointsFor(gameMinutes) {
  const pts = Math.floor(gameMinutes / MINUTES_PER_RALLY_POINT)
  return Math.max(8, pts - (pts % 2))
}

// ── One-versus-one schedules (singles, fixed doubles teams) ────────────

function unitRound(playing, games, opponents, rand) {
  let best = null
  for (let attempt = 0; attempt < 24; attempt++) {
    const order = shuffle(playing, rand)
    const pairs = []
    for (let i = 0; i < games; i++) pairs.push([order[2 * i], order[2 * i + 1]])
    const cost = (p) => opponents.get(key(p[0], p[1])) || 0
    // Hill-climb: swap one member between two matches while it helps.
    let improved = true
    while (improved && games > 1) {
      improved = false
      for (let i = 0; i < games && !improved; i++) {
        for (let j = i + 1; j < games && !improved; j++) {
          const now = cost(pairs[i]) + cost(pairs[j])
          for (const [x, y] of [[[pairs[i][0], pairs[j][0]], [pairs[i][1], pairs[j][1]]], [[pairs[i][0], pairs[j][1]], [pairs[i][1], pairs[j][0]]]]) {
            if (cost(x) + cost(y) < now) { pairs[i] = x; pairs[j] = y; improved = true; break }
          }
        }
      }
    }
    const total = pairs.reduce((s, p) => s + cost(p) * cost(p), 0)
    if (!best || total < best.total) best = { total, pairs }
    if (total === 0) break
  }
  return best.pairs
}

function unitSchedule(ids, courts, rounds, rand) {
  const games = Math.min(courts, Math.floor(ids.length / 2))
  const played = new Map(ids.map(id => [id, 0]))
  const satLast = new Set()
  const opponents = new Map()
  const out = []
  for (let r = 1; r <= rounds; r++) {
    const ranked = shuffle(ids, rand).sort((a, b) =>
      (played.get(a) - played.get(b)) || ((satLast.has(b) ? 1 : 0) - (satLast.has(a) ? 1 : 0)))
    const playing = ranked.slice(0, games * 2)
    unitRound(playing, games, opponents, rand).forEach(([x, y], i) => {
      out.push({ round: r, court: i + 1, a: x, b: y })
      bump(opponents, key(x, y)); played.set(x, played.get(x) + 1); played.set(y, played.get(y) + 1)
    })
    satLast.clear(); ranked.slice(games * 2).forEach(p => satLast.add(p))
  }
  return out
}

function unitCost(ids, matches) {
  const opp = new Map(); const played = new Map(ids.map(id => [id, 0]))
  for (const m of matches) { bump(opp, key(m.a, m.b)); played.set(m.a, played.get(m.a) + 1); played.set(m.b, played.get(m.b) + 1) }
  let cost = 0
  for (const c of opp.values()) cost += c * c
  const g = [...played.values()]
  return cost + 10 * (Math.max(...g) - Math.min(...g))
}

function bestUnitSchedule(ids, courts, rounds, seed, attempts = 60) {
  const rand = rng(seed)
  let best = null
  for (let i = 0; i < attempts; i++) {
    const s = unitSchedule(ids, courts, rounds, rand)
    const c = unitCost(ids, s)
    if (!best || c < best.c) best = { s, c }
  }
  return best.s
}

// ── Generators ──────────────────────────────────────────────────────────

/**
 * Build a whole draw (every format but KOTC, which is built round by round).
 *   players  ladder player ids
 *   teams    fixed doubles only: [[p1, p2], ...]
 */
export function generateDraw(format, { players = [], teams = [], courts = 2, rounds, seed = 1 } = {}) {
  if (format === 'kotc') return kotcFirstRound(players, { courts, seed })
  if (format === 'rotating' || format === 'americano') {
    return generateRotating(players, { courts, rounds: rounds ?? fullRotationRounds(format, players.length, courts), seed })
  }
  if (format === 'singles') {
    if (players.length < 2) throw new Error('Need at least 2 players for singles.')
    if (new Set(players).size !== players.length) throw new Error('A player is on the roster twice.')
    const r = rounds ?? fullRotationRounds(format, players.length, courts)
    return bestUnitSchedule(players, courts, r, seed).map(m => ({ round: m.round, court: m.court, a1: m.a, a2: null, b1: m.b, b2: null }))
  }
  if (format === 'doubles') {
    if (teams.length < 2) throw new Error('Need at least 2 teams.')
    const flat = teams.flat()
    if (teams.some(t => t.length !== 2 || !t[0] || !t[1])) throw new Error('Every team needs two players.')
    if (new Set(flat).size !== flat.length) throw new Error('A player is on two teams.')
    const ids = teams.map((_, i) => i)
    const r = rounds ?? fullRotationRounds(format, teams.length, courts)
    return bestUnitSchedule(ids, courts, r, seed).map(m => ({
      round: m.round, court: m.court, a1: teams[m.a][0], a2: teams[m.a][1], b1: teams[m.b][0], b2: teams[m.b][1]
    }))
  }
  throw new Error(`Unknown format: ${format}`)
}

// ── King / Queen of the Court ───────────────────────────────────────────

// Round 1: a random draw (or the roster order when seeded by rating),
// court 1 at the top. Anyone beyond the courts waits on the bench.
export function kotcFirstRound(players, { courts = 2, seed = 1, seeded = false } = {}) {
  if (players.length < 4) throw new Error('Need at least 4 players.')
  if (new Set(players).size !== players.length) throw new Error('A player is on the roster twice.')
  const games = Math.min(courts, Math.floor(players.length / 4))
  const order = seeded ? players.slice() : shuffle(players, rng(seed))
  const out = []
  for (let c = 0; c < games; c++) {
    const [w, x, y, z] = order.slice(c * 4, c * 4 + 4)
    out.push({ round: 1, court: c + 1, a1: w, a2: z, b1: x, b2: y })
  }
  return out
}

// Pick new teams from two arriving pairs so nobody keeps their partner,
// choosing the split with the fewest repeat partnerships so far.
function splitPairs(p, q, partners) {
  const options = [[[p[0], q[0]], [p[1], q[1]]], [[p[0], q[1]], [p[1], q[0]]]]
  const c = ([s, t]) => (partners.get(key(s[0], s[1])) || 0) + (partners.get(key(t[0], t[1])) || 0)
  return c(options[1]) < c(options[0]) ? options[1] : options[0]
}

/**
 * Next round from every fixture so far. The last round must be fully
 * scored. Winners of court k move to k-1 (court 1's winners stay), losers
 * move to k+1. The bottom court's losers swap with the bench, players with
 * the fewest games going on first.
 */
export function kotcNextRound(players, fixtures) {
  if (!fixtures.length) throw new Error('Make round 1 first.')
  const last = Math.max(...fixtures.map(f => f.round))
  const round = fixtures.filter(f => f.round === last).sort((a, b) => a.court - b.court)
  if (round.some(f => f.status !== 'completed')) throw new Error(`Enter every score in round ${last} first.`)

  const partners = new Map(); const played = new Map(players.map(p => [p, 0])); const lastPlayed = new Map(players.map(p => [p, 0]))
  for (const f of fixtures) {
    bump(partners, key(f.a1, f.a2)); bump(partners, key(f.b1, f.b2))
    for (const p of [f.a1, f.a2, f.b1, f.b2]) { played.set(p, (played.get(p) || 0) + 1); lastPlayed.set(p, f.round) }
  }
  const C = round.length
  const W = round.map(f => (f.score_a > f.score_b ? [f.a1, f.a2] : [f.b1, f.b2]))
  const L = round.map(f => (f.score_a > f.score_b ? [f.b1, f.b2] : [f.a1, f.a2]))

  // Bottom court: its losers and the bench compete for two places.
  const onCourt = new Set(round.flatMap(f => [f.a1, f.a2, f.b1, f.b2]))
  const pool = [...L[C - 1], ...players.filter(p => !onCourt.has(p))].filter(p => players.includes(p))
  pool.sort((a, b) => (played.get(a) - played.get(b)) || (lastPlayed.get(a) - lastPlayed.get(b)))
  const bottomIn = pool.slice(0, 2)

  const out = []
  for (let k = 0; k < C; k++) {
    let p, q
    if (C === 1) { p = W[0]; q = bottomIn }
    else if (k === 0) { p = W[0]; q = W[1] }
    else if (k === C - 1) { p = L[k - 1]; q = bottomIn }
    else { p = L[k - 1]; q = W[k + 1] }
    const [[a1, a2], [b1, b2]] = splitPairs(p, q, partners)
    out.push({ round: last + 1, court: k + 1, a1, a2, b1, b2 })
  }
  // Anyone who has left the roster since the last round gives their place
  // to the bench player with the fewest games.
  const active = new Set(players)
  const bench = players.filter(p => !out.some(f => [f.a1, f.a2, f.b1, f.b2].includes(p)))
    .sort((a, b) => (played.get(a) - played.get(b)) || (lastPlayed.get(a) - lastPlayed.get(b)))
  for (const f of out) for (const k of ['a1', 'a2', 'b1', 'b2']) {
    if (!active.has(f[k])) {
      if (!bench.length) throw new Error('Not enough players left for every court. Use fewer courts or add a player.')
      f[k] = bench.shift()
    }
  }
  return out
}

// ── Scores and standings ────────────────────────────────────────────────

// Any format can be a DUPR event or played just for fun. DUPR does not
// take tied games, so in a DUPR event even Americano needs a winner (pick
// an odd points total, such as 21).
export function scoreError(format, a, b, { pointsTotal, dupr = false } = {}) {
  if (!FORMATS[format]?.allowTies || dupr) {
    const e = winLossScoreError(a, b)
    if (e) return e
  }
  const ok = (v) => Number.isInteger(v) && v >= 0 && v <= 99
  if (!ok(a) || !ok(b)) return 'Scores must be whole numbers from 0 to 99.'
  if (pointsTotal && a + b !== pointsTotal) return `The two scores should add up to ${pointsTotal}.`
  return null
}

// Americano points total for the time available; odd for DUPR events.
export function americanoTarget(gameMinutes, { dupr = false } = {}) {
  const even = americanoPointsFor(gameMinutes)
  return dupr ? even + 1 : even
}

/**
 * Standings for any format. Rows are per player, or per team in fixed
 * doubles (name "A & B"). Sort keys by format:
 *   wins      wins, point difference, points scored
 *   points    points scored, wins, point difference (Americano)
 *   court     court points (a win on court k of C is worth C-k+1), wins, PD
 */
export function standings(format, players, fixtures, { perGame = false, seeds } = {}) {
  const fmt = FORMATS[format]
  const nameOf = new Map(players.map(p => [p.id, p.name]))
  const rows = new Map()
  const rowFor = (ids) => {
    const id = fmt.fixedTeams ? ids.slice().sort().join('+') : ids[0]
    if (!rows.has(id)) rows.set(id, { id, name: ids.map(i => nameOf.get(i) || '?').join(' & '), played: 0, won: 0, lost: 0, tied: 0, pf: 0, pa: 0, courtPts: 0 })
    return rows.get(id)
  }
  if (!fmt.fixedTeams) for (const p of players) rowFor([p.id])
  const completed = fixtures.filter(f => f.status === 'completed' && f.score_a != null && f.score_b != null)
  const courtsInRound = new Map()
  for (const f of completed) courtsInRound.set(f.round, Math.max(courtsInRound.get(f.round) || 0, f.court))

  for (const f of completed) {
    const sides = [[[f.a1, f.a2].filter(Boolean), f.score_a, f.score_b], [[f.b1, f.b2].filter(Boolean), f.score_b, f.score_a]]
    for (const [ids, mine, theirs] of sides) {
      const units = fmt.fixedTeams ? [ids] : ids.map(i => [i])
      for (const u of units) {
        const r = rowFor(u)
        r.played++; r.pf += mine; r.pa += theirs
        if (mine > theirs) { r.won++; r.courtPts += courtsInRound.get(f.round) - f.court + 1 }
        else if (mine < theirs) r.lost++
        else r.tied++
      }
    }
  }
  const list = [...rows.values()].map(r => ({ ...r, pd: r.pf - r.pa }))
  let keys = fmt.rankBy === 'points' ? ['pf', 'won', 'pd'] : fmt.rankBy === 'court' ? ['courtPts', 'won', 'pd'] : ['won', 'pd', 'pf']
  // perGame: when some played more games than others (a group with sit-outs
  // that don't divide evenly), rank on the per-game rate first.
  if (perGame && new Set(list.map(r => r.played)).size > 1) {
    for (const r of list) r.avg = r.played ? Math.round(((fmt.rankBy === 'points' ? r.pf : r.won) / r.played) * 100) / 100 : 0
    keys = ['avg', ...keys]
  }
  // seeds: an order to settle exact ties (a final settles them by group finish).
  const seedOf = (r) => (seeds ? (seeds.has(r.id) ? seeds.get(r.id) : 1e9) : 0)
  list.sort((x, y) => { for (const k of keys) if (y[k] !== x[k]) return y[k] - x[k]; return (seedOf(x) - seedOf(y)) || x.name.localeCompare(y.name) })
  list.forEach((r, i) => {
    const prev = list[i - 1]
    r.rank = prev && keys.every(k => prev[k] === r[k]) ? prev.rank : i + 1
  })
  return list
}
