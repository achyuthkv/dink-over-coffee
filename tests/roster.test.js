import { describe, it, expect } from 'vitest';
import { parseRoster, freshRows, rowsFromSignups, teamsFromRoster, sitOutsByRound } from '../frontend/src/lib/roster.js';

describe('parseRoster', () => {
  it('reads names, numbered lists and DUPR IDs', () => {
    expect(parseRoster('1. Jane Doe, ab12c3\n2) Alex  Smith\n\nSam Lee\tGH78I9')).toEqual([
      { name: 'Jane Doe', dupr_id: 'AB12C3' },
      { name: 'Alex Smith', dupr_id: null },
      { name: 'Sam Lee', dupr_id: 'GH78I9' },
    ]);
  });
  it('splits teams into consecutive rows', () => {
    expect(parseRoster('Jane (AB12C3) & Alex\nSam / Chris\nRiya and Dev')).toEqual([
      { name: 'Jane', dupr_id: 'AB12C3' }, { name: 'Alex', dupr_id: null },
      { name: 'Sam', dupr_id: null }, { name: 'Chris', dupr_id: null },
      { name: 'Riya', dupr_id: null }, { name: 'Dev', dupr_id: null },
    ]);
  });
  it('ignores a malformed DUPR ID', () => {
    expect(parseRoster('Jane, not an id!')[0].dupr_id).toBeNull();
  });
});

describe('roster helpers', () => {
  it('skips names already on the roster', () => {
    expect(freshRows([{ name: 'jane doe' }, { name: 'Sam' }, { name: 'SAM' }], [{ name: 'Jane Doe' }]).map(r => r.name)).toEqual(['Sam']);
  });
  it('adds partners after the player who signed up', () => {
    expect(rowsFromSignups([{ id: 's1', name: 'Jane', dupr_id: 'ab12c3', partner_name: 'Alex' }])).toEqual([
      { name: 'Jane', dupr_id: 'AB12C3', signup_id: 's1' }, { name: 'Alex', dupr_id: null, signup_id: null },
    ]);
  });
  it('pairs roster rows into teams and finds sit-outs', () => {
    const players = ['a', 'b', 'c', 'd', 'e'].map(id => ({ id, name: id.toUpperCase() }));
    expect(teamsFromRoster(players)).toEqual([['a', 'b'], ['c', 'd']]);
    expect(sitOutsByRound(players, [{ round: 1, a1: 'a', a2: 'b', b1: 'c', b2: 'd' }]).get(1)).toEqual(['E']);
  });
});
