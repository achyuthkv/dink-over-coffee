import { describe, it, expect } from 'vitest';
import { parseStartTime, sessionStart, nextOpenSession, countdownParts, spotsLeft } from '../frontend/src/lib/sessionTime.js';

describe('parseStartTime', () => {
  it('reads 24h ranges', () => {
    expect(parseStartTime('07:00 - 09:00')).toEqual({ h: 7, m: 0 });
    expect(parseStartTime('19:30 - 21:30')).toEqual({ h: 19, m: 30 });
  });

  it('reads 12h ranges', () => {
    expect(parseStartTime('7am - 9am')).toEqual({ h: 7, m: 0 });
    expect(parseStartTime('6:30 PM - 8:30 PM')).toEqual({ h: 18, m: 30 });
    expect(parseStartTime('12pm - 2pm')).toEqual({ h: 12, m: 0 });
    expect(parseStartTime('12am - 2am')).toEqual({ h: 0, m: 0 });
  });

  it('accepts en dashes and "to"', () => {
    expect(parseStartTime('7am – 9am')).toEqual({ h: 7, m: 0 });
    expect(parseStartTime('7pm to 9pm')).toEqual({ h: 19, m: 0 });
  });

  it('returns null for text it cannot read', () => {
    expect(parseStartTime('')).toBeNull();
    expect(parseStartTime('evening')).toBeNull();
    expect(parseStartTime('25:00 - 26:00')).toBeNull();
  });
});

describe('sessionStart', () => {
  it('builds the start in Bangalore time', () => {
    const at = sessionStart({ date: '2026-12-12', time: '7am - 9am' });
    expect(at.toISOString()).toBe('2026-12-12T01:30:00.000Z');
  });

  it('returns null without a usable date or time', () => {
    expect(sessionStart({ date: 'soon', time: '7am' })).toBeNull();
    expect(sessionStart({ date: '2026-12-12', time: 'tbd' })).toBeNull();
    expect(sessionStart(null)).toBeNull();
  });
});

describe('nextOpenSession', () => {
  const now = new Date('2026-12-10T00:00:00Z');
  const s = (id, date, time, maxSlots, takenSlots) => ({ id, date, time, maxSlots, takenSlots });

  it('picks the soonest upcoming session with spots', () => {
    const next = nextOpenSession([
      s('sun', '2026-12-13', '7am - 9am', 16, 3),
      s('fri', '2026-12-11', '19:00 - 21:00', 16, 16),
      s('sat', '2026-12-12', '7am - 9am', 16, 10)
    ], now);
    expect(next.s.id).toBe('sat');
  });

  it('skips sessions that already started', () => {
    const next = nextOpenSession([
      s('past', '2026-12-09', '7am - 9am', 16, 0),
      s('later', '2026-12-11', '7am - 9am', 16, 0)
    ], now);
    expect(next.s.id).toBe('later');
  });

  it('returns null when every session is full', () => {
    expect(nextOpenSession([s('a', '2026-12-11', '7am', 4, 4)], now)).toBeNull();
    expect(nextOpenSession([], now)).toBeNull();
  });
});

describe('spotsLeft and countdownParts', () => {
  it('never goes below zero', () => {
    expect(spotsLeft({ maxSlots: 4, takenSlots: 6 })).toBe(0);
    expect(countdownParts(new Date(0), new Date(1000))).toEqual({ days: 0, hours: 0, minutes: 0, seconds: 0 });
  });

  it('splits the time left', () => {
    const now = new Date('2026-12-10T00:00:00Z');
    const at = new Date('2026-12-11T02:03:04Z');
    expect(countdownParts(at, now)).toEqual({ days: 1, hours: 2, minutes: 3, seconds: 4 });
  });
});
