import { describe, it, expect } from 'vitest'
import { podiumFor, buildWall } from '../frontend/src/lib/fame.js'

const P = (id, ev = 'e1') => ({ id, event_id: ev, name: id.toUpperCase() })
const G = (a1, a2, b1, b2, sa, sb, ev = 'e1') => ({ event_id: ev, a1, a2, b1, b2, score_a: sa, score_b: sb, status: sa == null ? 'scheduled' : 'completed' })

describe('wall of fame', () => {
  const players = ['a', 'b', 'c', 'd', 'e'].map(id => P(id))
  const fixtures = [
    G('a', 'b', 'c', 'd', 11, 5),
    G('a', 'c', 'b', 'e', 11, 9),
    G('b', 'd', 'c', 'e', null, null),
  ]

  it('ranks the podium by wins, then point difference', () => {
    const top = podiumFor(players, fixtures)
    expect(top[0].name).toBe('A')
    expect(top[0].won).toBe(2)
    expect(top.map(r => r.rank)).toEqual([1, 2, 3])
  })

  it('leaves out players who have not played', () => {
    const top = podiumFor([...players, P('z')], fixtures)
    expect(top.some(r => r.name === 'Z')).toBe(false)
  })

  it('lists finished ladders newest first and skips ones with no scores', () => {
    const events = [
      { id: 'e1', name: 'Old', event_date: '2026-12-06' },
      { id: 'e2', name: 'New', event_date: '2026-12-13' },
      { id: 'e3', name: 'Empty', event_date: '2026-12-20' },
    ]
    const ps = [...players, ...['a', 'b', 'c', 'd'].map(id => P(id + '2', 'e2')), P('x', 'e3')]
    const fx = [...fixtures, G('a2', 'b2', 'c2', 'd2', 9, 11, 'e2')]
    const wall = buildWall(events, ps, fx)
    expect(wall.map(w => w.event.name)).toEqual(['New', 'Old'])
    expect(wall[0].podium.filter(r => r.rank === 1).map(r => r.name)).toEqual(['C2', 'D2'])
    expect(wall[1].games).toBe(2)
  })
})
