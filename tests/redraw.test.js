import { describe, it, expect } from 'vitest'
import { firstOpenRound, rosterDrift, groupForNewcomer, redrawFrom } from '../frontend/src/lib/redraw.js'
import { generateDraw, kotcFirstRound, kotcNextRound } from '../frontend/src/lib/formats.js'
import { drawGroups } from '../frontend/src/lib/stages.js'
import { windowMinutes, fmtClock, roundStart, fmtDuration } from '../frontend/src/lib/clock.js'
import { roundText, standingsText } from '../frontend/src/lib/share.js'

const ids = (n) => Array.from({ length: n }, (_, i) => `p${i + 1}`)
const rows = (list, extra = {}) => list.map(id => ({ id, name: id.toUpperCase(), active: true, ...extra }))
const withIds = (fx) => fx.map((f, i) => ({ id: `f${i}`, status: 'scheduled', ...f }))
const score = (fx, upTo) => fx.map(f => f.round <= upTo ? { ...f, status: 'completed', score_a: 11, score_b: 7 } : f)
const seats = (f) => [f.a1, f.a2, f.b1, f.b2]

describe('roster changes after the draw', () => {
  it('finds the first open round and who joined or left', () => {
    const players = rows(ids(8))
    const fx = score(withIds(generateDraw('rotating', { players: ids(8), courts: 2, rounds: 6, seed: 2 })), 2)
    expect(firstOpenRound(fx)).toBe(3)
    const late = [...players, { id: 'p9', name: 'P9', active: true }]
    late[0] = { ...late[0], active: false }
    const d = rosterDrift(late, fx, 3)
    expect(d.joined.map(p => p.id)).toEqual(['p9'])
    expect(d.left.map(p => p.id)).toEqual(['p1'])
  })

  it('redraws the unplayed rounds with the late arrival in and the leaver out', () => {
    const fx = score(withIds(generateDraw('americano', { players: ids(8), courts: 2, rounds: 7, seed: 4 })), 3)
    const players = [...rows(ids(8)), { id: 'p9', name: 'P9', active: true }, { id: 'p10', name: 'P10', active: true }]
    players[1] = { ...players[1], active: false } // 9 playing for 8 places: one sits out each round
    const { remove, add } = redrawFrom({ event: { format: 'americano', courts: 2 }, players, fixtures: fx, from: 4, rounds: 4, seed: 9 })
    expect(remove).toHaveLength(fx.filter(f => f.round >= 4).length)
    expect(add.map(f => f.round)).toEqual([4, 4, 5, 5, 6, 6, 7, 7])
    for (const f of add) expect(seats(f)).not.toContain('p2')
    const games = (id) => add.filter(f => seats(f).includes(id)).length
    expect(games('p9')).toBeGreaterThan(0)
    const counts = players.filter(p => p.active).map(p => games(p.id))
    expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(1) // games shared evenly
    // earlier partners aren't repeated when they don't have to be
    const pairs = new Set(fx.filter(f => f.round < 4).flatMap(f => [[f.a1, f.a2].sort().join(), [f.b1, f.b2].sort().join()]))
    const repeats = add.flatMap(f => [[f.a1, f.a2].sort().join(), [f.b1, f.b2].sort().join()]).filter(k => pairs.has(k))
    expect(repeats.length).toBeLessThanOrEqual(2)
  })

  it('refuses to redraw over scores, and redraws groups on their own courts', () => {
    const fx = score(withIds(generateDraw('rotating', { players: ids(8), courts: 2, rounds: 5, seed: 1 })), 2)
    expect(() => redrawFrom({ event: { format: 'rotating', courts: 2 }, players: rows(ids(8)), fixtures: fx, from: 2, rounds: 3 })).toThrow(/Round 2 already has scores/)

    const { assign, fixtures } = drawGroups(ids(12), { groups: 2, courts: 2, rounds: [6, 6], seed: 3 })
    const players = rows(ids(12)).map(p => ({ ...p, group_no: assign.get(p.id) }))
    const g = groupForNewcomer(players, 2)
    players.push({ id: 'p13', name: 'P13', active: true, group_no: g })
    const played = score(withIds(fixtures), 2)
    const { add } = redrawFrom({ event: { format: 'americano', courts: 2, group_count: 2 }, players, fixtures: played, from: 3, rounds: 4, seed: 5 })
    for (const f of add) {
      expect(f.stage).toBe('group')
      expect(f.court).toBe(f.group_no)
      for (const p of seats(f)) expect(players.find(x => x.id === p).group_no).toBe(f.group_no)
    }
    expect(add.some(f => seats(f).includes('p13'))).toBe(true)
  })

  it('King of the Court fills a leaver\'s place from the bench', () => {
    const r1 = kotcFirstRound(ids(10), { courts: 2, seed: 3 }).map(f => ({ ...f, status: 'completed', score_a: 11, score_b: 5 }))
    const leaver = r1[0].a1
    const next = kotcNextRound(ids(10).filter(p => p !== leaver), r1)
    const on = next.flatMap(seats)
    expect(on).not.toContain(leaver)
    expect(new Set(on).size).toBe(8)
  })
})

describe('clock and WhatsApp text', () => {
  it('works out the window and round times', () => {
    expect(windowMinutes('06:30', '08:30')).toBe(120)
    expect(windowMinutes('22:00', '00:30')).toBe(150)
    expect(fmtClock('18:05:00')).toBe('6:05 pm')
    expect(fmtClock('00:15')).toBe('12:15 am')
    expect(fmtClock(roundStart('06:30', 17, 3))).toBe('7:04 am')
    expect(fmtDuration(160)).toBe('2h 40m')
  })

  it('writes a round and the standings', () => {
    const names = new Map([['a', 'Anu'], ['b', 'Ravi'], ['c', 'Sravan'], ['d', 'Arjun'], ['e', 'Meera']])
    const fx = [{ round: 2, court: 1, a1: 'a', a2: 'b', b1: 'c', b2: 'd', status: 'scheduled', stage: 'group', group_no: 1 }]
    const text = roundText({ event: { name: 'Wednesday Americano' }, names, fixtures: fx, round: 2, sitOuts: new Map([[2, ['Meera']]]), url: 'https://x.test/e', time: '7:04 am' })
    expect(text).toBe('Wednesday Americano: round 2, 7:04 am\n\nCourt 1 (Group A): Anu & Ravi v Sravan & Arjun\n\nSitting out: Meera\n\nLive scores: https://x.test/e')
    const st = standingsText({ event: { name: 'Wed', format: 'americano' }, rows: [{ rank: 1, name: 'Anu', pf: 47, played: 3 }, { rank: 2, name: 'Ravi', pf: 0, played: 0 }], title: 'final' })
    expect(st).toBe('Wed: final\n\n1. Anu, 47 pts')
  })
})
