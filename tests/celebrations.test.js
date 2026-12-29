import { describe, it, expect } from 'vitest';
import {
  PRESETS, EFFECT_IDS, PALETTES, PAGES, pageForPath, pickActive, isLive, status,
  nextFixedWindow, newCelebration, shouldShowOn
} from '../frontend/src/lib/celebrations.js';

const at = (s) => new Date(s);

describe('celebration presets', () => {
  it('only use known effects, palettes and pages, with unique keys', () => {
    const keys = new Set();
    const pageIds = PAGES.map(p => p.id);
    for (const p of PRESETS) {
      expect(keys.has(p.key)).toBe(false);
      keys.add(p.key);
      expect(p.effects.length).toBeGreaterThan(0);
      p.effects.forEach(e => expect(EFFECT_IDS).toContain(e));
      expect(PALETTES[p.palette]).toBeTruthy();
      p.pages.forEach(pg => expect(pageIds).toContain(pg));
      expect(p.title && p.message).toBeTruthy();
    }
  });

  it('keep booking calm by default', () => {
    PRESETS.forEach(p => expect(p.pages).not.toContain('events'));
  });

  it('cover the year, including the big Karnataka festivals', () => {
    const keys = PRESETS.map(p => p.key);
    ['new-year', 'sankranti', 'republic-day', 'holi', 'ugadi', 'eid-ul-fitr', 'independence-day', 'ganesh-chaturthi', 'dasara', 'diwali', 'rajyotsava', 'christmas']
      .forEach(k => expect(keys).toContain(k));
  });
});

describe('pageForPath', () => {
  it('maps public pages and leaves everything else out', () => {
    expect(pageForPath('/')).toBe('home');
    expect(pageForPath('/events')).toBe('events');
    expect(pageForPath('/shop')).toBe('shop');
    expect(pageForPath('/c/some-club')).toBe('clubs');
    expect(pageForPath('/terms')).toBeNull();
    expect(pageForPath('/score/abc')).toBeNull();
  });
});

describe('isLive / status / pickActive', () => {
  const now = at('2027-11-08T12:00:00Z');
  const row = (o) => ({ key: 'k', enabled: true, starts_at: null, ends_at: null, updated_at: '2027-11-01T00:00:00Z', pages: ['home'], ...o });

  it('needs the switch on, and respects the window', () => {
    expect(isLive(row({ enabled: false }), now)).toBe(false);
    expect(isLive(row({}), now)).toBe(true);
    expect(isLive(row({ starts_at: '2027-11-09T00:00:00Z' }), now)).toBe(false);
    expect(isLive(row({ ends_at: '2027-11-07T00:00:00Z' }), now)).toBe(false);
    expect(status(row({ starts_at: '2027-11-09T00:00:00Z' }), now)).toBe('scheduled');
    expect(status(row({ ends_at: '2027-11-07T00:00:00Z' }), now)).toBe('ended');
    expect(status(null, now)).toBe('off');
  });

  it('picks the most recently started of overlapping themes', () => {
    const diwali = row({ key: 'diwali', starts_at: '2027-11-06T00:00:00Z' });
    const openEnded = row({ key: 'brand', updated_at: '2027-10-01T00:00:00Z' });
    const guru = row({ key: 'gurpurab', starts_at: '2027-11-07T00:00:00Z' });
    expect(pickActive([openEnded, diwali, guru], now).key).toBe('gurpurab');
    expect(pickActive([openEnded, row({ key: 'off', enabled: false })], now).key).toBe('brand');
    expect(pickActive([], now)).toBeNull();
  });

  it('shows only on the chosen pages', () => {
    expect(shouldShowOn(row({}), 'home')).toBe(true);
    expect(shouldShowOn(row({}), 'events')).toBe(false);
    expect(shouldShowOn(row({}), null)).toBe(false);
  });
});

describe('nextFixedWindow', () => {
  const xmas = PRESETS.find(p => p.key === 'christmas').fixed;

  it("gives this year's window when it hasn't ended", () => {
    const w = nextFixedWindow(xmas, new Date(2027, 11, 1));
    expect(new Date(w.starts_at).getDate()).toBe(24);
    expect(new Date(w.ends_at).getDate()).toBe(26);
    expect(new Date(w.ends_at).getFullYear()).toBe(2027);
  });

  it("rolls over to next year once it's over", () => {
    const w = nextFixedWindow(xmas, new Date(2027, 11, 28));
    expect(new Date(w.starts_at).getFullYear()).toBe(2028);
  });

  it('starts New Year on 31 December', () => {
    const w = nextFixedWindow(PRESETS.find(p => p.key === 'new-year').fixed, new Date(2027, 11, 20));
    const start = new Date(w.starts_at);
    expect([start.getMonth(), start.getDate()]).toEqual([11, 31]);
  });
});

describe('newCelebration', () => {
  it('copies a preset without sharing its arrays, and starts switched off', () => {
    const p = PRESETS[0];
    const row = newCelebration(p);
    expect(row.enabled).toBe(false);
    row.effects.push('snow');
    expect(p.effects).not.toContain('snow');
  });

  it('makes a unique custom key', () => {
    expect(newCelebration(null).key).toMatch(/^custom-/);
  });
});
