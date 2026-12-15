import { describe, it, expect } from 'vitest'
import {
  splitGroups, groupCourts, fairRounds, finalRounds, planGroups, drawGroups,
  groupTables, proposeFinalists, drawFinal, drawFinals, finalTable, seedsFromFinal
} from '../frontend/src/lib/stages.js'
import { standings } from '../frontend/src/lib/formats.js'

const ids = (n) => Array.from({ length: n }, (_, i) => `p${i + 1}`)

describe('groups and final', () => {
  it('splits into even groups and shares courts', () => {
    const g = splitGroups(ids(11), 2, 3)
    expect(g.map(x => x.length).sort()).toEqual([5, 6])
    expect(new Set(g.flat()).size).toBe(11)
    expect(groupCourts(2, 2)).toEqual([1, 1])
    expect(groupCourts(2, 3)).toEqual([2, 1])
  })

  it('picks rounds where everyone in a group plays the same number of games', () => {
    expect(fairRounds(6, 1, 7)).toBe(6) // 4 of 6 play each round: 6 rounds → 4 games each
    expect(fairRounds(6, 1, 5)).toBe(5) // equal games would cost two rounds: keep 5
    expect(fairRounds(5, 1, 6)).toBe(5)
    expect(fairRounds(8, 2, 7)).toBe(7)
    expect(finalRounds(4, 1)).toBe(3)
    expect(finalRounds(8, 2)).toBe(3)
  })

  it('plans the Wednesday group: 12 players, 2 groups, top 2 through, 2 courts', () => {
    const plan = planGroups({ players: 12, groups: 2, advance: 2, courts: 2, minutes: 160, gameMinutes: 15 })
    expect(plan.error).toBeUndefined()
    expect(plan.groups.map(g => [g.size, g.courts, g.rounds, g.gamesLo, g.gamesHi])).toEqual([[6, 1, 6, 4, 4], [6, 1, 6, 4, 4]])
    expect(plan.finalists).toBe(4)
    expect(plan.finalRounds).toBe(3)
    expect(plan.totalRounds).toBe(9)
    expect(plan.fits).toBe(true)
    expect(plan.plateCourts).toBe(1) // the final uses court 1, court 2 is free
    expect(plan.plateSize).toBe(4)
  })

  it('refuses plans that cannot work', () => {
    expect(planGroups({ players: 12, groups: 3, advance: 1, courts: 2, minutes: 120 }).error).toMatch(/own court/)
    expect(planGroups({ players: 7, groups: 2, advance: 1, courts: 2, minutes: 120 }).error).toMatch(/at least 4/)
    expect(planGroups({ players: 8, groups: 2, advance: 4, courts: 2, minutes: 120 }).error).toMatch(/Fewer than 4/)
    expect(planGroups({ players: 12, groups: 2, advance: 1, courts: 2, minutes: 120 }).error).toMatch(/final needs/)
    expect(planGroups({ players: 12, groups: 2, advance: 2, courts: 2, minutes: 30, gameMinutes: 15 }).fits).toBe(false)
  })

  it('draws groups on their own courts, and the final after the last group round', () => {
    const { assign, fixtures } = drawGroups(ids(12), { groups: 2, courts: 2, rounds: [6, 6], seed: 5 })
    expect(new Set(assign.values())).toEqual(new Set([1, 2]))
    for (const f of fixtures) {
      expect(f.stage).toBe('group')
      expect(f.court).toBe(f.group_no) // group A on court 1, B on court 2
      for (const p of [f.a1, f.a2, f.b1, f.b2]) expect(assign.get(p)).toBe(f.group_no)
    }
    const games = new Map()
    for (const f of fixtures) for (const p of [f.a1, f.a2, f.b1, f.b2]) games.set(p, (games.get(p) || 0) + 1)
    expect(new Set(games.values())).toEqual(new Set([4]))

    const final = drawFinal(['s1', 's2', 's3', 's4'], { courts: 2, afterRound: 6 })
    expect(final.map(f => f.round)).toEqual([7, 8, 9])
    const partners = final.flatMap(f => [[f.a1, f.a2].sort().join(), [f.b1, f.b2].sort().join()])
    expect(new Set(partners).size).toBe(6) // everyone partners everyone once
    expect(seedsFromFinal(final)).toEqual(['s1', 's2', 's3', 's4'])
  })

  it('ranks groups, proposes finalists, flags a tie at the cut and crowns a winner', () => {
    const players = ids(8).map((id, i) => ({ id, name: id.toUpperCase(), group_no: i < 4 ? 1 : 2 }))
    const g = (round, court, group_no, a1, a2, b1, b2, sa, sb) => ({ round, court, group_no, stage: 'group', a1, a2, b1, b2, score_a: sa, score_b: sb, status: 'completed' })
    const fixtures = [
      g(1, 1, 1, 'p1', 'p2', 'p3', 'p4', 15, 9),
      g(2, 1, 1, 'p1', 'p3', 'p2', 'p4', 15, 9),
      g(1, 2, 2, 'p5', 'p6', 'p7', 'p8', 12, 12),
      g(2, 2, 2, 'p5', 'p7', 'p6', 'p8', 20, 4)
    ]
    const tables = groupTables('americano', players, fixtures)
    expect(tables[0].rows.map(r => r.id)).toEqual(['p1', 'p2', 'p3', 'p4'])
    const { ids: through, tied } = proposeFinalists(tables, 2)
    expect(through.slice(0, 2)).toEqual(['p1', 'p5'])
    expect(tied).toEqual([1]) // p2 and p3 both have 24 points, level on wins and difference
    const final = drawFinal(through, { courts: 1, afterRound: 2 }).map(f => ({ ...f, status: 'completed', score_a: 12, score_b: 12 }))
    const table = finalTable('americano', players, [...fixtures, ...final], through)
    expect(table).toHaveLength(4)
    expect(table[0].id).toBe('p1') // all level: settled by seeding
  })

  it('ranks per game only when games played differ', () => {
    const players = [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C' }, { id: 'd', name: 'D' }, { id: 'e', name: 'E' }]
    const f = [
      { round: 1, court: 1, a1: 'a', a2: 'b', b1: 'c', b2: 'd', score_a: 13, score_b: 11, status: 'completed' },
      { round: 2, court: 1, a1: 'e', a2: 'c', b1: 'a', b2: 'd', score_a: 20, score_b: 4, status: 'completed' }
    ]
    const plain = standings('americano', players, f)
    const fair = standings('americano', players, f, { perGame: true })
    expect(plain[0].id).toBe('c') // 31 points in 2 games
    expect(fair[0].id).toBe('e') // 20 points in 1 game
  })

  it('plays a plate on the spare court over the same rounds as the final', () => {
    const list = drawFinals(['f1', 'f2', 'f3', 'f4'], ['q1', 'q2', 'q3', 'q4'], { courts: 2, afterRound: 6 })
    const final = list.filter(f => f.stage === 'final'), plate = list.filter(f => f.stage === 'plate')
    expect(final.map(f => [f.round, f.court])).toEqual([[7, 1], [8, 1], [9, 1]])
    expect(plate.map(f => [f.round, f.court])).toEqual([[7, 2], [8, 2], [9, 2]])
    expect(seedsFromFinal(list, 'plate')).toEqual(['q1', 'q2', 'q3', 'q4'])
    const players = ['f1', 'f2', 'f3', 'f4', 'q1', 'q2', 'q3', 'q4'].map(id => ({ id, name: id }))
    const done = list.map(f => ({ ...f, status: 'completed', score_a: 11, score_b: 9 }))
    expect(finalTable('rotating', players, done, seedsFromFinal(done, 'plate'), 'plate').map(r => r.id).sort()).toEqual(['q1', 'q2', 'q3', 'q4'])
    // More plate players than the spare court holds: a rotating draw, same three rounds.
    const big = drawFinals(['f1', 'f2', 'f3', 'f4'], ['q1', 'q2', 'q3', 'q4', 'q5', 'q6'], { courts: 2, afterRound: 6 }).filter(f => f.stage === 'plate')
    expect(big.map(f => f.round)).toEqual([7, 8, 9])
    expect(() => drawFinals(['f1', 'f2', 'f3', 'f4'], ['q1', 'q2', 'q3', 'q4'], { courts: 1, afterRound: 6 })).toThrow(/No court is free/)
  })
})
