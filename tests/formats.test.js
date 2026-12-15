import { describe, it, expect } from 'vitest';
import { americanoTarget, generateDraw, kotcFirstRound, kotcNextRound, planEvent, standings, scoreError, fullRotationRounds, americanoPointsFor } from '../frontend/src/lib/formats.js';

const ids = (n) => Array.from({ length: n }, (_, i) => `p${i + 1}`);
const onePerRound = (fx) => {
  const byRound = new Map();
  for (const f of fx) {
    const seen = byRound.get(f.round) || new Set();
    for (const p of [f.a1, f.a2, f.b1, f.b2].filter(Boolean)) { expect(seen.has(p)).toBe(false); seen.add(p); }
    byRound.set(f.round, seen);
  }
};

describe('singles', () => {
  it('8 players on 4 courts: full round robin, everyone meets everyone once', () => {
    const fx = generateDraw('singles', { players: ids(8), courts: 4 });
    expect(fx).toHaveLength(28);
    onePerRound(fx);
    const pairs = new Set(fx.map(f => [f.a1, f.b1].sort().join()));
    expect(pairs.size).toBe(28);
    expect(fx.every(f => f.a2 === null && f.b2 === null)).toBe(true);
  });
  it('7 players on 2 courts: games shared within one', () => {
    const fx = generateDraw('singles', { players: ids(7), courts: 2, rounds: 7 });
    onePerRound(fx);
    const count = new Map();
    for (const f of fx) for (const p of [f.a1, f.b1]) count.set(p, (count.get(p) || 0) + 1);
    const c = [...count.values()];
    expect(Math.max(...c) - Math.min(...c)).toBeLessThanOrEqual(1);
  });
});

describe('fixed doubles', () => {
  it('6 teams on 3 courts: each team plays every other team once', () => {
    const teams = [['a', 'b'], ['c', 'd'], ['e', 'f'], ['g', 'h'], ['i', 'j'], ['k', 'l']];
    const fx = generateDraw('doubles', { teams, courts: 3 });
    expect(fx).toHaveLength(15);
    onePerRound(fx);
    for (const f of fx) expect(teams.some(t => t[0] === f.a1 && t[1] === f.a2)).toBe(true);
    const rows = standings('doubles', 'abcdefghijkl'.split('').map(id => ({ id, name: id.toUpperCase() })), fx.map(f => ({ ...f, status: 'completed', score_a: 11, score_b: 5 })));
    expect(rows).toHaveLength(6);
    expect(rows[0].name).toMatch(/ & /);
  });
  it('refuses a player on two teams', () => {
    expect(() => generateDraw('doubles', { teams: [['a', 'b'], ['a', 'c']] })).toThrow(/two teams/);
  });
});

describe('americano', () => {
  it('ranks by points scored and allows a points-total score', () => {
    expect(scoreError('americano', 12, 12, { pointsTotal: 24 })).toBeNull();
    expect(scoreError('americano', 12, 11, { pointsTotal: 24 })).toMatch(/add up to 24/);
    expect(scoreError('rotating', 12, 12)).toMatch(/tie/);
    const players = ids(4).map(id => ({ id, name: id }));
    const fx = [
      { round: 1, court: 1, a1: 'p1', a2: 'p2', b1: 'p3', b2: 'p4', score_a: 13, score_b: 11, status: 'completed' },
      { round: 2, court: 1, a1: 'p1', a2: 'p3', b1: 'p2', b2: 'p4', score_a: 4, score_b: 20, status: 'completed' },
    ];
    const rows = standings('americano', players, fx);
    expect(rows[0].id).toBe('p2'); // 33 points, more than p4 (31) and p1 (17)
    expect(rows[0].pf).toBe(33);
  });
  it('points target fits the game time', () => {
    expect(americanoPointsFor(15)).toBe(24);
    expect(americanoTarget(15, { dupr: true })).toBe(25);
  });
  it('a DUPR Americano cannot end in a tie', () => {
    expect(scoreError('americano', 12, 12, { pointsTotal: 24, dupr: true })).toMatch(/tie/);
    expect(scoreError('americano', 13, 12, { pointsTotal: 25, dupr: true })).toBeNull();
  });
});

describe('king / queen of the court', () => {
  const players = ids(10);
  const score = (fx, aWins) => fx.map(f => ({ ...f, status: 'completed', score_a: aWins ? 11 : 4, score_b: aWins ? 4 : 11 }));

  it('round 1 fills the courts and benches the rest', () => {
    const r1 = kotcFirstRound(players, { courts: 2, seed: 3 });
    expect(r1).toHaveLength(2);
    onePerRound(r1);
  });

  it('winners move up, losers move down, partners split, bench comes on', () => {
    const r1 = score(kotcFirstRound(players, { courts: 2, seed: 3 }), true);
    const bench = players.filter(p => !r1.some(f => [f.a1, f.a2, f.b1, f.b2].includes(p)));
    const r2 = kotcNextRound(players, r1);
    onePerRound(r2);
    const on = (f) => [f.a1, f.a2, f.b1, f.b2];
    const [c1, c2] = r1;
    // Court 1 now holds court 1's winners and court 2's winners.
    expect(new Set(on(r2[0]))).toEqual(new Set([c1.a1, c1.a2, c2.a1, c2.a2]));
    // Court 2 holds court 1's losers and two players off the bench.
    expect(on(r2[1])).toEqual(expect.arrayContaining([c1.b1, c1.b2]));
    expect(on(r2[1]).filter(p => bench.includes(p))).toHaveLength(2);
    // Nobody keeps their partner.
    const was = new Set(r1.flatMap(f => [[f.a1, f.a2].sort().join(), [f.b1, f.b2].sort().join()]));
    for (const f of r2) { expect(was.has([f.a1, f.a2].sort().join())).toBe(false); expect(was.has([f.b1, f.b2].sort().join())).toBe(false); }
  });

  it('needs the last round scored first', () => {
    expect(() => kotcNextRound(players, kotcFirstRound(players, { courts: 2 }).map(f => ({ ...f, status: 'scheduled' })))).toThrow(/Enter every score/);
  });

  it('a win on the top court counts more', () => {
    const p = ids(8).map(id => ({ id, name: id }));
    const fx = [
      { round: 1, court: 1, a1: 'p1', a2: 'p2', b1: 'p3', b2: 'p4', score_a: 11, score_b: 9, status: 'completed' },
      { round: 1, court: 2, a1: 'p5', a2: 'p6', b1: 'p7', b2: 'p8', score_a: 11, score_b: 0, status: 'completed' },
    ];
    const rows = standings('kotc', p, fx);
    expect(rows[0].courtPts).toBe(2);
    expect(['p1', 'p2']).toContain(rows[0].id);
  });
});

describe('planner', () => {
  it('16 players, 4 courts, 2 hours of games to 11', () => {
    const { recommended, options } = planEvent({ format: 'rotating', units: 16, courts: 6, minutes: 120 });
    expect(options).toHaveLength(4); // courts 5 and 6 cannot be filled
    expect(recommended.courts).toBe(4);
    expect(recommended.rounds).toBe(7); // 17-minute slots
    expect(recommended.sittingOut).toBe(0);
    expect(recommended.gamesEach).toBe(7);
    expect(fullRotationRounds('rotating', 16, 4)).toBe(15);
  });
  it('shows sit-outs when courts are short', () => {
    const { options } = planEvent({ format: 'singles', units: 9, courts: 3, minutes: 90, gameMinutes: 20 });
    expect(options[2]).toMatchObject({ courts: 3, gamesPerRound: 3, sittingOut: 3 });
  });
});
