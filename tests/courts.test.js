import { describe, it, expect } from 'vitest'
import { courtsOf, courtQueue, byRound, waitingOn } from '../frontend/src/lib/courts.js'

const g = (id, round, court, players, score) => ({
  id, round, court, a1: players[0], a2: players[1], b1: players[2], b2: players[3],
  status: score ? 'completed' : 'scheduled', score_a: score?.[0] ?? null, score_b: score?.[1] ?? null
})

// Court 1 is a round ahead of Court 2.
const fixtures = [
  g('r1c1', 1, 1, ['a', 'b', 'c', 'd'], [11, 5]),
  g('r1c2', 1, 2, ['e', 'f', 'g', 'h']),
  g('r2c1', 2, 1, ['a', 'e', 'b', 'f']),
  g('r2c2', 2, 2, ['c', 'g', 'd', 'h']),
  g('r3c1', 3, 1, ['a', 'c', 'e', 'g']),
  g('r3c2', 3, 2, ['b', 'd', 'f', 'h'])
]

describe('courtsOf', () => {
  it('lists the courts with games, in order', () => {
    expect(courtsOf([...fixtures].reverse())).toEqual([1, 2])
  })
})

describe('courtQueue', () => {
  it('puts each court’s first unscored game on court now', () => {
    const q = courtQueue(fixtures, [1, 2])
    expect(q.now.map(f => f.id)).toEqual(['r2c1', 'r1c2'])
    expect(q.upNext.map(f => f.id)).toEqual(['r2c2', 'r3c1', 'r3c2'])
    expect(q.done.map(f => f.id)).toEqual(['r1c1'])
  })

  it('shows only the chosen court', () => {
    const q = courtQueue(fixtures, [2])
    expect(q.now.map(f => f.id)).toEqual(['r1c2'])
    expect(q.upNext.map(f => f.id)).toEqual(['r2c2', 'r3c2'])
    expect(q.done).toEqual([])
  })

  it('lists scored games newest first', () => {
    const all = fixtures.map(f => ({ ...f, status: 'completed', score_a: 11, score_b: 3 }))
    const q = courtQueue(all, [1, 2])
    expect(q.now).toEqual([])
    expect(q.done.map(f => f.id)).toEqual(['r3c2', 'r3c1', 'r2c2', 'r2c1', 'r1c2', 'r1c1'])
  })
})

describe('byRound', () => {
  it('stacks consecutive games of a round together', () => {
    expect(byRound(fixtures).map(([r, games]) => [r, games.length])).toEqual([[1, 2], [2, 2], [3, 2]])
  })
})

describe('waitingOn', () => {
  it('names players still on an earlier round elsewhere', () => {
    const r2c1 = fixtures.find(f => f.id === 'r2c1')
    expect(waitingOn(r2c1, fixtures)).toEqual({ players: ['e', 'f'], courts: [2] })
  })

  it('is null when everyone is free', () => {
    expect(waitingOn(fixtures[1], fixtures)).toBeNull()
  })
})
