import { describe, it, expect } from 'vitest';
import { buildPlayersCsv, playladderRoster } from '../frontend/src/lib/rosterExport.js';
import { parseCsv } from '../frontend/src/lib/csv.js';

const players = [
  { name: 'Jane Doe', dupr_id: 'ab12c3', phone: '9999999999', status: 'confirmed', paid: true },
  { name: 'Sam "Ace" Lee', dupr_id: 'GH78I9', partner_name: 'Alex, Jr', partner_dupr_id: 'JK11L2', status: 'confirmed' },
  { name: 'Riya', dupr_id: null, status: 'confirmed' },
  { name: 'Late', dupr_id: 'ZZ99Z9', status: 'waitlisted' },
];

describe('roster export', () => {
  it('puts DUPR IDs in the CSV, partners included', () => {
    const rows = parseCsv(buildPlayersCsv(players));
    expect(rows).toHaveLength(4);
    expect(rows[0]['DUPR ID']).toBe('AB12C3');
    expect(rows[1].Name).toBe('Sam "Ace" Lee');
    expect(rows[1]['Partner DUPR ID']).toBe('JK11L2');
  });
  it('writes confirmed players in the format PlayLadder reads', () => {
    expect(playladderRoster(players)).toBe('Jane Doe, AB12C3\nSam "Ace" Lee (GH78I9) & Alex Jr (JK11L2)\nRiya');
  });
});
