// Roster changes after the draw: a late arrival, or someone who has to
// leave. Rounds that have scores stay as played; the rest are drawn again
// for whoever is playing now, remembering who has already partnered whom.
//
// King of the Court needs none of this: each round is made from the roster as it is.

import { generateFixtures as generateRotating } from './ladder.js'
import { generateDraw } from './formats.js'
import { groupLetter } from './stages.js'

const seatsOf = (f) => [f.a1, f.a2, f.b1, f.b2].filter(Boolean)

// The first round with no scores after the last scored one.
export function firstOpenRound(fixtures) {
  const scored = fixtures.filter(f => f.status === 'completed').map(f => f.round)
  return scored.length ? Math.max(...scored) + 1 : 1
}

// Does the draw from round `from` still match the roster? Returns who is
// missing from it and who is in it but has left.
export function rosterDrift(players, fixtures, from) {
  const ahead = fixtures.filter(f => f.round >= from && f.status !== 'completed' && f.stage !== 'final' && f.stage !== 'plate')
  const onDraw = new Set(ahead.flatMap(seatsOf))
  const everDrawn = new Set(fixtures.flatMap(seatsOf))
  const joined = players.filter(p => p.active !== false && !everDrawn.has(p.id))
  const left = players.filter(p => p.active === false && onDraw.has(p.id))
  return { joined, left, hasFuture: ahead.length > 0 }
}

// The group a late arrival joins: the smallest, then the lowest numbered.
export function groupForNewcomer(players, groups) {
  const size = (g) => players.filter(p => p.active !== false && p.group_no === g).length
  let best = 1
  for (let g = 2; g <= groups; g++) if (size(g) < size(best)) best = g
  return best
}

/**
 * Redraw from round `from` for `rounds` rounds. `players` are ladder player
 * rows (with `active` and, for groups, `group_no`). Returns the ids of the
 * unscored games to remove and the new games to add.
 */
export function redrawFrom({ event, players, fixtures, from, rounds, seed = 1, teams }) {
  if (event.format === 'kotc') throw new Error('King of the Court picks up roster changes in the next round.')
  if (fixtures.some(f => f.stage === 'final' || f.stage === 'plate')) throw new Error('The final is already drawn. Change finalists instead.')
  if (!(from >= 1) || !(rounds >= 1)) throw new Error('Pick a round to start from and at least one round.')
  const late = fixtures.find(f => f.round >= from && f.status === 'completed')
  if (late) throw new Error(`Round ${late.round} already has scores. Start from round ${firstOpenRound(fixtures)}.`)

  const remove = fixtures.filter(f => f.round >= from).map(f => f.id)
  const history = fixtures.filter(f => f.round < from)
  const active = players.filter(p => p.active !== false)
  let add = []

  if (event.group_count) {
    for (let g = 1; g <= event.group_count; g++) {
      const ids = active.filter(p => p.group_no === g).map(p => p.id)
      if (ids.length < 4) throw new Error(`Group ${groupLetter(g)} needs at least 4 players.`)
      const courts = [...new Set(fixtures.filter(f => f.group_no === g).map(f => f.court))].sort((a, b) => a - b)
      if (!courts.length) throw new Error(`Group ${groupLetter(g)} has no court.`)
      const list = generateRotating(ids, { courts: courts.length, rounds, seed: seed + g, history: history.filter(f => f.group_no === g), startRound: from })
      add.push(...list.map(f => ({ ...f, court: courts[f.court - 1], stage: 'group', group_no: g })))
    }
  } else if (event.format === 'rotating' || event.format === 'americano') {
    const ids = active.map(p => p.id)
    if (ids.length < 4) throw new Error('Need at least 4 players.')
    add = generateRotating(ids, { courts: event.courts, rounds, seed, history, startRound: from })
  } else {
    add = generateDraw(event.format, { players: active.map(p => p.id), teams, courts: event.courts, rounds, seed })
      .map(f => ({ ...f, round: f.round + from - 1 }))
  }
  return { remove, add }
}

// Players for tables: everyone still playing, plus anyone who left after
// playing (their games still count).
export function tablePlayers(players, fixtures) {
  const played = new Set(fixtures.filter(f => f.status === 'completed').flatMap(seatsOf))
  return players.filter(p => p.active !== false || played.has(p.id))
}
export const activeOnly = (players) => players.filter(p => p.active !== false)
