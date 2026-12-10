import { describe, it, expect } from 'vitest';
import {
  generateFixtures, scheduleStats, suggestRounds, roundsForFullRotation, gamesPerRound,
  computeLadderStandings, currentRound, scoreError, rosterFromEntries
} from '../frontend/src/lib/ladder.js';

const ids = (n) => Array.from({ length: n }, (_, i) => `p${i}`);

describe('generateFixtures', () => {
  it('gives 8 players on 2 courts a perfect rotation in 7 rounds', () => {
    const players = ids(8);
    const f = generateFixtures(players, { courts: 2, rounds: 7 });
    const s = scheduleStats(players, f);
    expect(f).toHaveLength(14);
    expect(s.repeatPartners).toBe(0);
    expect(s.distinctPartners).toBe(28); // everyone partnered everyone
    expect([s.gamesMin, s.gamesMax]).toEqual([7, 7]);
  });

  it('never puts a player on two courts in the same round', () => {
    const f = generateFixtures(ids(11), { courts: 2, rounds: 8 });
    for (let r = 1; r <= 8; r++) {
      const inRound = f.filter(x => x.round === r).flatMap(x => [x.a1, x.a2, x.b1, x.b2]);
      expect(new Set(inRound).size).toBe(inRound.length);
    }
  });

  it('numbers courts 1..courts and fills every court when there are enough players', () => {
    const f = generateFixtures(ids(10), { courts: 2, rounds: 6 });
    for (let r = 1; r <= 6; r++) {
      expect(f.filter(x => x.round === r).map(x => x.court).sort()).toEqual([1, 2]);
    }
  });

  it('shares sit-outs fairly: games per player differ by at most one', () => {
    for (const n of [9, 10, 11, 13]) {
      const players = ids(n);
      const s = scheduleStats(players, generateFixtures(players, { courts: 2, rounds: 8 }));
      expect(s.gamesMax - s.gamesMin).toBeLessThanOrEqual(1);
    }
  });

  it('avoids repeat partners in a normal-length session', () => {
    const players = ids(12);
    const s = scheduleStats(players, generateFixtures(players, { courts: 2, rounds: 8 }));
    expect(s.repeatPartners).toBe(0);
  });

  it('is repeatable for the same seed and changes with a new one', () => {
    const a = generateFixtures(ids(10), { courts: 2, rounds: 5, seed: 7 });
    const b = generateFixtures(ids(10), { courts: 2, rounds: 5, seed: 7 });
    const c = generateFixtures(ids(10), { courts: 2, rounds: 5, seed: 8 });
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
  });

  it('refuses rosters it cannot schedule', () => {
    expect(() => generateFixtures(ids(3), { courts: 2, rounds: 3 })).toThrow(/at least 4/);
    expect(() => generateFixtures(['a', 'b', 'c', 'a'], { courts: 1, rounds: 1 })).toThrow(/twice/);
  });
});

describe('round planning', () => {
  it('limits games per round by courts and by groups of four', () => {
    expect(gamesPerRound(8, 2)).toBe(2);
    expect(gamesPerRound(7, 2)).toBe(1);
    expect(gamesPerRound(16, 2)).toBe(2);
  });

  it('works out the full rotation and caps the suggestion', () => {
    expect(roundsForFullRotation(8, 2)).toBe(7);
    expect(roundsForFullRotation(12, 2)).toBe(17);
    expect(suggestRounds(8, 2)).toBe(7);
    expect(suggestRounds(12, 2)).toBe(8);
  });
});

describe('scores and standings', () => {
  const players = ['A', 'B', 'C', 'D', 'E'].map(n => ({ id: n, name: n }));
  const done = (a1, a2, b1, b2, score_a, score_b, round = 1) => ({ round, court: 1, a1, a2, b1, b2, score_a, score_b, status: 'completed' });

  it('rejects ties and bad numbers', () => {
    expect(scoreError(11, 11)).toMatch(/tie/);
    expect(scoreError(-1, 11)).toMatch(/whole numbers/);
    expect(scoreError(11.5, 3)).toMatch(/whole numbers/);
    expect(scoreError(11, 9)).toBeNull();
  });

  it('credits each player with their side’s result', () => {
    const t = computeLadderStandings(players, [done('A', 'B', 'C', 'D', 11, 7)]);
    const a = t.find(r => r.id === 'A');
    const c = t.find(r => r.id === 'C');
    expect(a).toMatchObject({ played: 1, won: 1, lost: 0, pf: 11, pa: 7, pd: 4 });
    expect(c).toMatchObject({ played: 1, won: 0, lost: 1, pf: 7, pa: 11, pd: -4 });
    expect(t.find(r => r.id === 'E')).toMatchObject({ played: 0, won: 0 });
  });

  it('ranks by wins, then point difference, then points scored, sharing exact ties', () => {
    const t = computeLadderStandings(players, [
      done('A', 'B', 'C', 'D', 11, 9, 1),
      done('A', 'C', 'B', 'E', 11, 2, 2),
    ]);
    // A: 2 wins. C: 1 win, -2 +9 = +7. B: 1 win, +2 -9 = -7. D: 0 wins, -2. E: 0 wins, -9.
    expect(t.map(r => r.id)).toEqual(['A', 'C', 'B', 'D', 'E']);
    expect(t.map(r => r.rank)).toEqual([1, 2, 3, 4, 5]);
  });

  it('ignores games without a final score', () => {
    const t = computeLadderStandings(players, [{ round: 1, court: 1, a1: 'A', a2: 'B', b1: 'C', b2: 'D', score_a: null, score_b: null, status: 'scheduled' }]);
    expect(t.every(r => r.played === 0)).toBe(true);
    expect(new Set(t.map(r => r.rank))).toEqual(new Set([1]));
  });

  it('finds the round being played', () => {
    expect(currentRound([
      { round: 1, status: 'completed' }, { round: 1, status: 'completed' },
      { round: 2, status: 'completed' }, { round: 2, status: 'scheduled' },
      { round: 3, status: 'scheduled' }
    ])).toBe(2);
    expect(currentRound([{ round: 1, status: 'completed' }])).toBeNull();
  });
});

describe('rosterFromEntries', () => {
  it('takes confirmed entries and their partners once each', () => {
    const roster = rosterFromEntries([
      { id: 1, name: 'Asha', status: 'confirmed', partner_name: 'Ravi K' },
      { id: 2, name: ' ravi  k ', status: 'confirmed' },
      { id: 3, name: 'Meera', status: 'waitlisted' },
      { id: 4, name: 'Dev', status: 'confirmed', partner_name: '' }
    ]);
    expect(roster).toEqual([
      { name: 'Asha', source_player_id: 1, is_partner: false },
      { name: 'ravi k', source_player_id: 2, is_partner: false },
      { name: 'Dev', source_player_id: 4, is_partner: false }
    ]);
  });
});
