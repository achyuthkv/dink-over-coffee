// Groups and a final, for rotating partners and Americano.
//
// Stage 1: players are split into groups, each group on its own court(s),
// playing a rotating-partner draw among themselves. Stage 2: the top
// `advance` from each group play a final among themselves. A final of
// four is every partner pairing once (three games: 1&4 v 2&3, 1&3 v 2&4,
// 1&2 v 3&4), most points (or wins) takes it.
//
// Players who miss the final can play a plate final on the spare courts at
// the same time, over the same rounds, so everyone finishes together.
//
// Fixtures keep the usual shape plus `stage` ('group' | 'final' | 'plate') and
// `group_no` (1-based, group stage only). Rounds and courts are numbered
// across the whole event, so group A is court 1, group B court 2, and the
// final follows the last group round.

import { rng, generateFixtures as generateRotating } from './ladder.js'
import { CHANGEOVER_MINUTES, GAME_MINUTES, fullRotationRounds, standings } from './formats.js'

export const GROUP_FORMATS = ['rotating', 'americano']
export const groupLetter = (n) => String.fromCharCode(64 + n) // 1 → A

const SEATS = 4

function shuffle(list, rand) {
  const a = list.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

// Deal players into `groups` groups whose sizes differ by at most one.
export function splitGroups(ids, groups, seed = 1) {
  const order = shuffle(ids, rng(seed))
  const out = Array.from({ length: groups }, () => [])
  order.forEach((id, i) => out[i % groups].push(id))
  return out
}

// Courts for each group: shared out as evenly as possible, at least one each.
export function groupCourts(groups, courts) {
  return Array.from({ length: groups }, (_, i) => Math.floor(courts / groups) + (i < courts % groups ? 1 : 0))
}

const gamesIn = (n, c) => Math.min(c, Math.floor(n / SEATS))

// Rounds for a group of `n` on `c` courts, at most `max`: the most rounds
// after which everyone has played the same number of games, as long as
// that gives up no more than one round. Otherwise `max`, and games differ
// by one (group tables then rank per game).
export function fairRounds(n, c, max) {
  const playing = gamesIn(n, c) * SEATS
  if (!playing || max < 1) return Math.max(0, max)
  for (let r = max; r >= max - 1 && r >= 1; r--) if ((r * playing) % n === 0) return r
  return max
}

// Final rounds: four finalists play the three pairings. Larger finals play
// the fewest rounds that give everyone the same number of games, at least
// three, and no more than a full rotation.
export function finalRounds(finalists, courts) {
  if (finalists === 4) return 3
  const c = gamesIn(finalists, courts)
  if (!c) return 0
  const full = fullRotationRounds('rotating', finalists, c)
  for (let r = 1; r <= full; r++) {
    const each = (r * c * SEATS) / finalists
    if (Number.isInteger(each) && each >= 3) return r
  }
  return full
}

/**
 * Plan both stages inside the time window.
 *   players  how many are coming
 *   groups   how many groups (2 or more)
 *   advance  how many go through from each group
 * Returns { error } or the plan: per-group size, courts, rounds and games
 * each; the final's size, courts and rounds; and the minutes it all takes.
 */
export function planGroups({ players, groups, advance, courts, minutes, gameMinutes = GAME_MINUTES[11], changeover = CHANGEOVER_MINUTES }) {
  if (groups < 2) return { error: 'Pick at least two groups.' }
  if (groups > courts) return { error: `Each group needs its own court: ${groups} groups need ${groups} courts.` }
  const smallest = Math.floor(players / groups)
  if (smallest < SEATS) return { error: `Each group needs at least 4 players: ${groups} groups need ${groups * SEATS}.` }
  if (advance >= smallest) return { error: `Fewer than ${smallest} should go through from each group.` }
  const finalists = groups * advance
  if (finalists < SEATS) return { error: 'The final needs at least 4 players: send more through from each group.' }

  const slot = gameMinutes + changeover
  const slots = Math.floor((minutes + changeover) / slot)
  const finalCourts = gamesIn(finalists, courts)
  const fRounds = finalRounds(finalists, finalCourts)
  const budget = slots - fRounds

  const perGroupCourts = groupCourts(groups, courts)
  const list = perGroupCourts.map((c, i) => {
    const size = smallest + (i < players % groups ? 1 : 0)
    const full = fullRotationRounds('rotating', size, c)
    const rounds = budget >= 1 ? fairRounds(size, c, Math.min(budget, full)) : 0
    const playing = gamesIn(size, c) * SEATS
    const lo = Math.floor((rounds * playing) / size)
    const hi = Math.ceil((rounds * playing) / size)
    return { group: i + 1, size, courts: c, rounds, gamesLo: lo, gamesHi: hi, sittingOut: size - playing, fullRotation: full }
  })
  const groupRounds = Math.max(...list.map(g => g.rounds))
  const totalRounds = groupRounds + fRounds
  // Plate: the next players, as many as the spare courts hold.
  const plateCourts = Math.max(0, courts - finalCourts)
  const plateSize = Math.min(players - finalists, plateCourts * SEATS)
  return {
    groups: list,
    groupRounds,
    finalists,
    finalCourts,
    finalRounds: fRounds,
    plateCourts,
    plateSize: plateSize >= SEATS ? plateSize : 0,
    totalRounds,
    slotMinutes: slot,
    minutesUsed: totalRounds ? totalRounds * slot - changeover : 0,
    fits: budget >= 1 && list.every(g => g.rounds >= 1)
  }
}

/**
 * Draw the group stage. `ids` are ladder player ids. Returns the group of
 * each player (Map id → group_no) and the fixtures, numbered across the
 * event. `rounds` overrides the planned rounds for every group.
 */
export function drawGroups(ids, { groups, courts, rounds, seed = 1 }) {
  if (new Set(ids).size !== ids.length) throw new Error('A player is on the roster twice.')
  const split = splitGroups(ids, groups, seed)
  const perCourts = groupCourts(groups, courts)
  const assign = new Map()
  const fixtures = []
  let courtOffset = 0
  split.forEach((members, i) => {
    const g = i + 1
    for (const id of members) assign.set(id, g)
    if (members.length < SEATS) throw new Error(`Group ${groupLetter(g)} has fewer than 4 players.`)
    const c = perCourts[i]
    const full = fullRotationRounds('rotating', members.length, c)
    const r = rounds?.[i] ?? fairRounds(members.length, c, full)
    for (const f of generateRotating(members, { courts: c, rounds: r, seed: seed + g })) {
      fixtures.push({ ...f, court: f.court + courtOffset, stage: 'group', group_no: g })
    }
    courtOffset += c
  })
  return { assign, fixtures }
}

// Standings for each group, ranked per game if games played differ.
export function groupTables(format, players, fixtures) {
  const groups = [...new Set(players.map(p => p.group_no).filter(Boolean))].sort((a, b) => a - b)
  return groups.map(g => ({
    group: g,
    rows: standings(format, players.filter(p => p.group_no === g), fixtures.filter(f => f.stage === 'group' && f.group_no === g), { perGame: true })
  }))
}

// Who goes through: the top `advance` of each group, in seeding order
// (every group winner, then every runner-up, ...). `tied` lists groups
// where the last place through is level with the first one out.
export function proposeFinalists(tables, advance) {
  const ids = []
  for (let k = 0; k < advance; k++) for (const t of tables) if (t.rows[k]) ids.push(t.rows[k].id)
  const tied = tables.filter(t => t.rows[advance] && t.rows[advance - 1] && t.rows[advance].rank === t.rows[advance - 1].rank).map(t => t.group)
  return { ids, tied }
}

/**
 * The final's fixtures (or the plate's, with stage 'plate'). `seeds` are
 * player ids in seeding order. Four players over three rounds play the
 * three pairings on one court; otherwise a rotating draw. Rounds continue
 * after `afterRound`; courts start after `courtOffset`. `rounds` fixes the
 * number of rounds (the plate matches the final's).
 */
export function drawFinal(seeds, { courts, afterRound, seed = 1, stage = 'final', courtOffset = 0, rounds }) {
  const what = stage === 'plate' ? 'plate' : 'final'
  if (seeds.length < SEATS) throw new Error(`The ${what} needs at least 4 players.`)
  if (new Set(seeds).size !== seeds.length) throw new Error(`A player is in the ${what} twice.`)
  if (!(courts >= 1)) throw new Error(`No court is free for the ${what}.`)
  let list
  if (seeds.length === 4 && (rounds == null || rounds === 3)) {
    const [s1, s2, s3, s4] = seeds
    list = [
      { round: 1, court: 1, a1: s1, a2: s4, b1: s2, b2: s3 },
      { round: 2, court: 1, a1: s1, a2: s3, b1: s2, b2: s4 },
      { round: 3, court: 1, a1: s1, a2: s2, b1: s3, b2: s4 }
    ]
  } else {
    const c = gamesIn(seeds.length, courts)
    if (!c) throw new Error(`No court is free for the ${what}.`)
    list = generateRotating(seeds, { courts: c, rounds: rounds ?? finalRounds(seeds.length, c), seed })
  }
  return list.map(f => ({ ...f, round: f.round + afterRound, court: f.court + courtOffset, stage, group_no: null }))
}

// The final and, when there are players and a spare court for it, the
// plate on the courts the final doesn't use, over the same rounds.
export function drawFinals(finalSeeds, plateSeeds, { courts, afterRound, seed = 1 }) {
  const final = drawFinal(finalSeeds, { courts, afterRound, seed })
  if (!plateSeeds?.length) return final
  const used = Math.max(...final.map(f => f.court))
  const rounds = new Set(final.map(f => f.round)).size
  const plate = drawFinal(plateSeeds, { courts: courts - used, afterRound, seed: seed + 1, stage: 'plate', courtOffset: used, rounds })
  return [...final, ...plate]
}

// Final (or plate) standings, exact ties settled by seeding (group finish).
export function finalTable(format, players, fixtures, seeds, stage = 'final') {
  const finals = fixtures.filter(f => f.stage === stage)
  if (!finals.length) return []
  const ids = seeds?.length ? seeds : [...new Set(finals.flatMap(f => [f.a1, f.a2, f.b1, f.b2]))]
  const inFinal = players.filter(p => ids.includes(p.id))
  return standings(format, inFinal, finals, { seeds: new Map(ids.map((id, i) => [id, i])) })
}

// Seeding order of a drawn final (or plate), read back from the fixtures:
// four players from the first game (s1 & s4 v s2 & s3); otherwise in the
// order they first appear.
export function seedsFromFinal(fixtures, stage = 'final') {
  const finals = fixtures.filter(f => f.stage === stage).sort((a, b) => a.round - b.round || a.court - b.court)
  if (!finals.length) return []
  const ids = [...new Set(finals.flatMap(f => [f.a1, f.a2, f.b1, f.b2]))]
  if (ids.length === 4) { const f = finals[0]; return [f.a1, f.b1, f.b2, f.a2] }
  return ids
}

export const hasGroups = (event) => !!event?.group_count && GROUP_FORMATS.includes(event.format)
export const groupLabel = (f) => (f.stage === 'final' ? 'Final' : f.stage === 'plate' ? 'Plate' : f.stage === 'group' && f.group_no ? `Group ${groupLetter(f.group_no)}` : null)
