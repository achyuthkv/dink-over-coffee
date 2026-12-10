import { describe, it, expect, vi, beforeEach } from 'vitest';

// Minimal Supabase query mock: every chain resolves to the rows for its table.
let tables = {};
function query(table) {
  const q = {
    select: () => q, neq: () => q, eq: () => q, order: () => q, limit: () => q,
    then: (ok, bad) => Promise.resolve({ data: tables[table] ?? [], error: null }).then(ok, bad),
  };
  return q;
}
const mockSupabase = { from: vi.fn(query) };
vi.mock('../api/_lib/supabase.js', () => ({ default: mockSupabase }));

const { default: handler, summarise, swapMeta } = await import('../api/live.js');

const STATIC_HTML = `<html><head><title>King / Queen of the Court · Dink Over Coffee</title>
<meta name="description" content="static" />
<meta property="og:title" content="static" />
<meta property="og:description" content="static" />
<meta property="og:image" content="https://www.dinkovercoffee.com/og-live.jpg?v=3" />
<meta property="og:image:alt" content="static" />
<meta name="twitter:title" content="static" />
<meta name="twitter:description" content="static" />
<meta name="twitter:image" content="https://www.dinkovercoffee.com/og-live.jpg?v=3" />
</head><body><div id="root"></div></body></html>`;

const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
const players = ['Asha', 'Ravi', 'Meera', 'Dev', 'Kiran'].map((name, i) => ({ id: `p${i}`, name }));
const fixtures = [
  { id: 'f1', round: 1, court: 1, a1: 'p0', a2: 'p1', b1: 'p2', b2: 'p3', score_a: 11, score_b: 6, status: 'completed' },
  { id: 'f2', round: 2, court: 1, a1: 'p0', a2: 'p2', b1: 'p1', b2: 'p4', score_a: 11, score_b: 9, status: 'completed' },
  { id: 'f3', round: 3, court: 1, a1: 'p0', a2: 'p3', b1: 'p1', b2: 'p4', score_a: null, score_b: null, status: 'scheduled' },
];
const liveEvent = { id: 'abcdef12-0000', name: 'King of the Court', event_date: today, venue: 'Jayanagar Courts', courts: 1, status: 'live' };

function call(url, headers = {}) {
  return new Promise((resolve) => {
    const res = {
      statusCode: 200, headers: {},
      setHeader(k, v) { this.headers[k.toLowerCase()] = v; },
      end(body) { resolve({ status: this.statusCode, headers: this.headers, body }); },
    };
    handler({ method: 'GET', url, headers: { host: 'www.dinkovercoffee.com', ...headers } }, res);
  });
}

beforeEach(() => {
  tables = { ladder_events: [liveEvent], ladder_players: players, ladder_fixtures: fixtures };
  globalThis.fetch = vi.fn(async () => new Response(STATIC_HTML, { status: 200 }));
});

describe('summarise', () => {
  it('describes the leader of a live ladder', () => {
    const s = summarise({ event: liveEvent, players, fixtures });
    expect(s.card.top[0]).toMatchObject({ name: 'Asha', won: 2, lost: 0, rank: 1 });
    expect(s.card.progress).toBe('Round 3 of 3');
    expect(s.title).toBe('King of the Court · Live | Dink Over Coffee');
    expect(s.description).toBe('Asha leads with 2 won, 0 lost. Who’s on top today?');
    expect(s.stamp).toBe('abcdef12-l2');
  });

  it('names the winner once final', () => {
    const s = summarise({ event: { ...liveEvent, status: 'completed' }, players, fixtures });
    expect(s.title).toContain('Final results');
    expect(s.description).toMatch(/^Asha is king \/ queen of the court \(2 won, 0 lost\)\. Podium: Asha, /);
    expect(s.card.progress).toBe('3 rounds · 5 players');
  });

  it('has no podium before the first score', () => {
    const s = summarise({ event: liveEvent, players, fixtures: fixtures.map(f => ({ ...f, score_a: null, score_b: null, status: 'scheduled' })) });
    expect(s.card.top).toEqual([]);
    expect(s.card.progress).toBe('5 players · 1 court');
  });
});

describe('swapMeta', () => {
  it('escapes names inside attributes', () => {
    const out = swapMeta(STATIC_HTML, { title: 'A "B" <C> & D', description: 'x', alt: 'y', image: 'https://x/i?a=1&b=2' });
    expect(out).toContain('<title>A &quot;B&quot; &lt;C&gt; &amp; D</title>');
    expect(out).toContain('og:image" content="https://x/i?a=1&amp;b=2"');
  });
});

describe('GET /api/live (page)', () => {
  it('serves the static page with this ladder’s preview tags', async () => {
    const r = await call('/api/live');
    expect(r.status).toBe(200);
    expect(r.headers['content-type']).toMatch(/text\/html/);
    expect(fetch).toHaveBeenCalledWith('https://www.dinkovercoffee.com/live.html');
    expect(r.body).toContain('<title>King of the Court · Live | Dink Over Coffee</title>');
    expect(r.body).toContain('og:image" content="https://www.dinkovercoffee.com/api/live?img=1&amp;s=abcdef12-l2"');
    expect(r.body).toContain('<div id="root"></div>');
  });

  it('keeps the static preview when nothing is on', async () => {
    tables.ladder_events = [];
    const r = await call('/api/live');
    expect(r.body).toBe(STATIC_HTML);
  });

  it('hides drafts and old finished ladders', async () => {
    tables.ladder_events = [{ ...liveEvent, status: 'completed', event_date: '2020-01-01' }];
    const r = await call('/api/live');
    expect(r.body).toBe(STATIC_HTML);
  });

  it('keeps the static preview if the database fails', async () => {
    mockSupabase.from.mockImplementationOnce(() => { throw new Error('down'); });
    const r = await call('/api/live');
    expect(r.status).toBe(200);
    expect(r.body).toBe(STATIC_HTML);
  });

  it('redirects to the static page if it cannot be fetched', async () => {
    globalThis.fetch = vi.fn(async () => new Response('', { status: 500 }));
    const r = await call('/api/live');
    expect(r.status).toBe(302);
    expect(r.headers.location).toBe('/live.html');
  });
});

describe('GET /api/live?img=1 (image)', () => {
  it('draws a PNG', async () => {
    const r = await call('/api/live?img=1&s=abc');
    expect(r.status).toBe(200);
    expect(r.headers['content-type']).toBe('image/png');
    expect(r.body.subarray(1, 4).toString()).toBe('PNG');
  }, 20000);

  it('falls back to the static card when nothing is on', async () => {
    tables.ladder_events = [];
    const r = await call('/api/live?img=1');
    expect(r.status).toBe(302);
    expect(r.headers.location).toBe('/og-live.jpg');
  });
});
