import { describe, it, expect, vi, beforeEach } from 'vitest';

// Supabase mock: each table returns its rows, filtered by .eq() calls.
let tables = {};
function query(table) {
  const filters = [];
  const rows = () => (tables[table] ?? []).filter(r => filters.every(([k, v]) => r[k] === v));
  const q = {
    select: () => q, neq: () => q, order: () => q, limit: () => q, gt: () => q,
    eq: (k, v) => { filters.push([k, v]); return q; },
    maybeSingle: () => Promise.resolve({ data: rows()[0] ?? null, error: null }),
    then: (ok, bad) => Promise.resolve({ data: rows(), error: null }).then(ok, bad),
  };
  return q;
}
vi.mock('../api/_lib/supabase.js', () => ({ default: { from: vi.fn(query) } }));
vi.mock('../api/_lib/ladderCard.js', () => ({
  renderLadderCard: vi.fn(() => new Response(new Uint8Array([137, 80]))),
  renderSessionCard: vi.fn(() => new Response(new Uint8Array([137, 80]))),
}));

const { loadPreview, joinPreview, courtToken, LADDERS } = await import('../api/_lib/ladderPreview.js');
const { loadSessionPreview, sessionPreview } = await import('../api/_lib/sessionPreview.js');
const { default: handler } = await import('../api/live.js');
const { signupText } = await import('../frontend/src/lib/share.js');

const EID = '0b0e7c1a-1111-4222-8333-444455556666';
const TOKEN = '39229b58-4ece-4ba4-a4e7-55a1ed7de2b8';
const SCORE = '11111111-2222-4333-8444-555555555555';
const club = { id: 'c1', name: 'Smash Club', slug: 'smash-club', city: 'Bengaluru', about: null, status: 'approved' };
const event = {
  id: EID, name: 'Thursday smashes', event_date: '2026-12-17', start_time: '19:00:00', end_time: '21:00:00', venue: 'Play Arena',
  format: 'rotating', courts: 3, is_dupr: false, status: 'draft', signup_open: true, community_id: 'c1', communities: club,
};

beforeEach(() => {
  tables = {
    ladder_events: [event], communities: [club],
    ladder_event_links: [{ event_id: EID, signup_token: TOKEN, score_token: SCORE }],
    ladder_players: [{ id: 'p1', event_id: EID, active: true }, { id: 'p2', event_id: EID, active: false }],
    ladder_signups: [{ id: 's1', event_id: EID, ladder_player_id: null }, { id: 's2', event_id: EID, ladder_player_id: 'p1' }],
  };
});

describe('join preview', () => {
  it('describes a sign-up link with a valid token, even for a draft event', async () => {
    const p = await loadPreview({ kind: 'join', id: EID, token: TOKEN });
    expect(p.title).toBe('Sign up: Thursday smashes · Smash Club');
    expect(p.card).toMatchObject({ eyebrow: 'Smash Club', title: 'Thursday smashes', pill: 'SIGN-UPS OPEN', meta: 'Thu 17 Dec · 7:00 pm to 9:00 pm · Play Arena' });
    expect(p.card.facts).toContain('2 in so far'); // one active player + one unlinked sign-up
  });
  it('says nothing about the event when the token is wrong', async () => {
    expect(await loadPreview({ kind: 'join', id: EID, token: '00000000-0000-4000-8000-000000000000' })).toBeNull();
    expect(await loadPreview({ kind: 'join', id: EID, token: 'nope' })).toBeNull();
  });
  it('shows closed sign-ups', () => {
    const p = joinPreview({ ...event, signup_open: false }, club, 0);
    expect(p.card.pill).toBe('SIGN-UPS CLOSED');
    expect(p.card.cta).toBeNull();
  });
});

describe('event and club previews', () => {
  it('hides draft events and unapproved clubs', async () => {
    expect(await loadPreview({ kind: 'event', id: EID, slug: 'smash-club' })).toBeNull();
    tables.ladder_events = [{ ...event, status: 'live' }];
    expect((await loadPreview({ kind: 'event', id: EID, slug: 'smash-club' })).card.pill).toBe('LIVE');
    expect(await loadPreview({ kind: 'event', id: EID, slug: 'other-club' })).toBeNull();
    tables.communities = [{ ...club, status: 'pending' }];
    expect(await loadPreview({ kind: 'club', slug: 'smash-club' })).toBeNull();
  });
  it('describes an approved club', async () => {
    tables.ladder_events = [{ ...event, status: 'completed' }];
    const p = await loadPreview({ kind: 'club', slug: 'smash-club' });
    expect(p.title).toBe('Smash Club · Playladder');
    expect(p.card.eyebrow).toBe('Bengaluru');
  });
});

const html = `<html><head><title>x</title><link rel="canonical" href="https://dinkovercoffee.com/" /><meta name="description" content="x" /><meta property="og:site_name" content="Dink Over Coffee" />
<meta property="og:title" content="x" /><meta property="og:description" content="x" /><meta property="og:url" content="https://www.dinkovercoffee.com/" />
<meta property="og:image" content="x" /><meta property="og:image:type" content="image/jpeg" /><meta property="og:image:alt" content="x" />
<meta name="twitter:title" content="x" /><meta name="twitter:description" content="x" /><meta name="twitter:image" content="x" /></head></html>`;
function call(url, host = 'www.dinkovercoffee.com') {
    globalThis.fetch = vi.fn(async () => new Response(html, { status: 200 }));
    return new Promise((resolve) => {
      const res = { statusCode: 200, headers: {}, setHeader(k, v) { this.headers[k.toLowerCase()] = v; }, end(body) { resolve({ status: this.statusCode, headers: this.headers, body }); } };
      handler({ method: 'GET', url, headers: { host } }, res);
    });
}
describe('handler', () => {
  it('serves the sign-up page with its own preview tags', async () => {
    const r = await call(`/api/live?p=join&id=${EID}&t=${TOKEN}`);
    expect(r.body).toContain('<title>Sign up: Thursday smashes · Smash Club</title>');
    expect(r.body).toContain(`og:url" content="https://www.dinkovercoffee.com/join/${EID}?t=${TOKEN}`);
    expect(r.body).toContain('og:site_name" content="Playladder"');
    expect(r.body).toMatch(/og:image" content="https:\/\/www\.dinkovercoffee\.com\/api\/live\?p=join&amp;img=1&amp;s=[^"]+&amp;id=/);
  });
  it('falls back to the Playladder preview for a bad link', async () => {
    const r = await call(`/api/live?p=join&id=${EID}&t=wrong`);
    expect(r.body).toContain(`<title>${LADDERS.title}</title>`);
    expect(r.body).not.toContain('Thursday smashes');
  });
  it('on playladder.in, the product page is the home page', async () => {
    const r = await call('/api/live?p=ladders', 'playladder.in');
    expect(r.body).toContain('og:url" content="https://playladder.in/"');
    expect(r.body).toContain('rel="canonical" href="https://playladder.in/"');
    expect(r.body).toContain('og:image" content="https://playladder.in/api/live?p=ladders&amp;img=1&amp;s=pl2-');
  });
  it('serves the card image', async () => {
    const r = await call(`/api/live?p=join&id=${EID}&t=${TOKEN}&img=1`);
    expect(r.headers['content-type']).toBe('image/png');
  });
});

describe('signupText', () => {
  it('leads with what, when and where, link last', () => {
    expect(signupText({ event, club: 'Smash Club', url: 'https://x/join/1?t=2', count: 5 })).toBe([
      '🏓 Thursday smashes · Smash Club',
      '📅 Thu 17 Dec, 7:00 pm to 9:00 pm',
      '📍 Play Arena',
      'Rotating partners · 5 in so far',
      '',
      'Sign up here: https://x/join/1?t=2',
    ].join('\n'));
  });
  it('skips what is not set', () => {
    expect(signupText({ event: { ...event, event_date: null, start_time: null, venue: null, is_dupr: true }, url: 'u' }))
      .toBe('🏓 Thursday smashes\nRotating partners · DUPR, add your DUPR ID\n\nSign up here: u');
  });
});

describe('score preview', () => {
  it('matches the database court token', () => {
    // select ladder_court_token('11111111-2222-4333-8444-555555555555', 2)
    expect(courtToken(SCORE, 2)).toBe('0ab3f4c0-519b-8818-d99d-ab82305ec9f9');
  });
  it('describes a court link only with the right court token', async () => {
    tables.ladder_events = [{ ...event, status: 'live', score_link_on: true }];
    const p = await loadPreview({ kind: 'score', id: EID, token: courtToken(SCORE, 2), court: '2' });
    expect(p.title).toBe('Scoring · Court 2 · Thursday smashes');
    expect(p.card.pill).toBe('COURT 2');
    expect(await loadPreview({ kind: 'score', id: EID, token: courtToken(SCORE, 2), court: '1' })).toBeNull();
    expect((await loadPreview({ kind: 'score', id: EID, token: SCORE })).card.pill).toBe('ALL COURTS');
    expect(await loadPreview({ kind: 'score', id: EID, token: TOKEN })).toBeNull();
  });
});

describe('session preview', () => {
  const s = { id: 's6b1f7da520e3', date: '2099-12-17', time: '20:00 - 22:00', title: null, price: 350, max_slots: 14, beginner_slots: 4, event_type: 'social', active: true, venues: { name: 'Jayanagar Courts' } };
  it('shows when, where, price and spots left', () => {
    const p = sessionPreview(s, s.venues, { takenSlots: 9 });
    expect(p.title).toBe('Thursday evening pickleball · Dink Over Coffee');
    expect(p.card).toMatchObject({ price: '₹350', spots: '5 spots left', split: '4 beginner · 1 intermediate', where: 'Jayanagar Courts' });
    expect(p.description).toContain('Thursday, Dec 17th · 8:00 PM – 10:00 PM · Jayanagar Courts · ₹350 per head · 5 spots left');
    expect(sessionPreview(s, s.venues, { takenSlots: 14 }).card).toMatchObject({ spots: 'Full · waitlist open', full: true, split: null });
  });
  it('splits the spots left by level, not the set split', () => {
    const left = (c) => sessionPreview(s, s.venues, { takenSlots: c.b + c.o, confirmedBeginner: c.b, confirmedOther: c.o }).card.split;
    expect(left({ b: 4, o: 0 })).toBe('Beginner full · 10 intermediate');
    expect(left({ b: 1, o: 7 })).toBe('3 beginner · 3 intermediate');
    expect(left({ b: 0, o: 10 })).toBe('4 beginner · Intermediate full');
    expect(sessionPreview({ ...s, max_slots: 10, beginner_slots: 0 }, s.venues, { takenSlots: 0 }).card).toMatchObject({ spots: '10 spots left', split: null });
  });
  it('changes the image stamp when the slots are edited', () => {
    const a = sessionPreview(s, s.venues, { takenSlots: 0 }).stamp;
    expect(sessionPreview({ ...s, beginner_slots: 0 }, s.venues, { takenSlots: 0 }).stamp).not.toBe(a);
    expect(sessionPreview({ ...s, max_slots: 16, beginner_slots: 6 }, s.venues, { takenSlots: 2 }).stamp).not.toBe(a);
  });
  it('skips inactive and played sessions', async () => {
    tables.sessions = [{ ...s, active: false }]; tables.players = []; tables.holds = [];
    expect(await loadSessionPreview(s.id)).toBeNull();
    tables.sessions = [{ ...s, date: '2020-01-01' }];
    expect(await loadSessionPreview(s.id)).toBeNull();
    tables.sessions = [s];
    expect((await loadSessionPreview(s.id)).card.spots).toBe('14 spots left');
  });
  it('serves the session page with its own tags, and the site card for an old link', async () => {
    tables.sessions = [s]; tables.players = []; tables.holds = [];
    const r = await call(`/api/live?p=session&id=${s.id}&session=${s.id}`);
    expect(r.body).toContain('<title>Thursday evening pickleball · Dink Over Coffee</title>');
    expect(r.body).toContain(`og:url" content="https://www.dinkovercoffee.com/events?session=${s.id}`);
    expect(r.body).toContain('og:site_name" content="Dink Over Coffee');
    tables.sessions = [];
    const old = await call(`/api/live?p=session&id=nope1234`);
    expect(old.body).toContain('<title>x</title>');
  });
});
