import { describe, it, expect } from 'vitest';
import { buildDuprCsv, missingDuprIds, csvField } from '../frontend/src/lib/duprCsv.js';
import { parseCsv } from '../frontend/src/lib/csv.js';

// Header copied verbatim from DUPR's bulk-match-import sample.
const SAMPLE_HEADER = 'matchType,event,date,playerA1,playerA1DuprId,playerA1ExternalId,playerA2,playerA2DuprId,playerA2ExternalId,playerB1,playerB1DuprId,playerB1ExternalId,playerB2,playerB2DuprId,playerB2ExternalId,teamAGame1,teamBGame1,teamAGame2,teamBGame2,teamAGame3,teamBGame3,teamAGame4,teamBGame4,teamAGame5,teamBGame5,clubId,location,scoreType';

const event = { name: 'Tuesday Night League', event_date: '2025-01-15', venue: 'Madison Square Garden, 4 Pennsylvania Plaza, New York, NY 10001' };
const players = [
  { id: 'p1', name: 'Jane Doe' }, { id: 'p2', name: 'Alex Smith' },
  { id: 'p3', name: 'Sam Lee' }, { id: 'p4', name: 'Chris Park' },
];
const ids = { p1: 'ab12c3', p2: 'DE45F6', p3: 'GH78I9', p4: '' };
const fixtures = [
  { round: 2, court: 1, a1: 'p1', a2: 'p2', b1: 'p3', b2: 'p4', score_a: 9, score_b: 11, status: 'completed' },
  { round: 1, court: 1, a1: 'p1', a2: 'p2', b1: 'p3', b2: 'p4', score_a: 11, score_b: 5, status: 'completed' },
  { round: 3, court: 1, a1: 'p1', a2: 'p3', b1: 'p2', b2: 'p4', score_a: null, score_b: null, status: 'scheduled' },
];

describe('DUPR bulk upload CSV', () => {
  const csv = buildDuprCsv({ event, players, fixtures, duprId: (pid) => ids[pid] });
  const lines = csv.trimEnd().split('\n');

  it('uses the exact DUPR header', () => {
    expect(lines[0]).toBe(SAMPLE_HEADER);
  });

  it('writes one row per completed game, in round order, matching the sample layout', () => {
    expect(lines).toHaveLength(3);
    expect(lines[1]).toBe('D,Tuesday Night League,2025-01-15,Jane Doe,AB12C3,,Alex Smith,DE45F6,,Sam Lee,GH78I9,,Chris Park,,,11,5,,,,,,,,,4539630984,"Madison Square Garden, 4 Pennsylvania Plaza, New York, NY 10001",SIDEOUT');
    const rows = parseCsv(csv);
    expect(rows[1].teamAGame1).toBe('9');
    expect(rows[1].teamBGame1).toBe('11');
    expect(Object.keys(rows[0])).toHaveLength(28);
  });

  it('marks singles games as S', () => {
    const out = buildDuprCsv({ event, players, fixtures: [{ a1: 'p1', b1: 'p3', score_a: 11, score_b: 3, status: 'completed' }] });
    expect(out.split('\n')[1].startsWith('S,')).toBe(true);
  });

  it('lists players missing a DUPR ID', () => {
    expect(missingDuprIds({ players, fixtures, duprId: (pid) => ids[pid] })).toEqual(['Chris Park']);
  });

  it('quotes only fields that need it', () => {
    expect(csvField('plain')).toBe('plain');
    expect(csvField('a "b"')).toBe('"a ""b"""');
  });
});
