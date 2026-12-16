// Link previews for /live with the current standings.
//
// WhatsApp, Instagram, X and friends read a page's meta tags without running
// JavaScript, so vercel.json sends *their* requests for /live here (matched
// on user agent); people still get the static page. Two modes:
//   GET /api/live          → /live's HTML with this ladder's title, summary
//                            and image swapped in
//   GET /api/live?img=1    → the 1200×630 preview image (api/_lib/liveCard.js)
// The image URL carries a stamp that changes as scores come in, so previews
// cached by WhatsApp et al. don't stay stuck on an old table.
import supabase from './_lib/supabase.js';
import { renderLiveCard } from './_lib/liveCard.js';
import { computeLadderStandings, currentRound } from '../frontend/src/lib/ladder.js';
import { loadPreview, LADDERS } from './_lib/ladderPreview.js';
import { loadSessionPreview, PAGES } from './_lib/sessionPreview.js';
import { renderLadderCard, renderSessionCard } from './_lib/ladderCard.js';

const KEEP_FINISHED_DAYS = 3; // same as the Live page
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function isoDaysAgo(days) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date(Date.now() - days * 864e5));
}
function fmtDate(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) return '';
  const [y, m, d] = date.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return `${DOW[dt.getUTCDay()]} ${d} ${MON[m - 1]}`;
}
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// The ladder the Live page opens on: a live one first, else the newest
// finished one from the last few days. Drafts never show.
export async function loadLadder() {
  const { data: events, error } = await supabase
    .from('ladder_events')
    .select('id, name, event_date, venue, courts, status, communities!inner(slug)')
    .eq('communities.slug', 'dink-over-coffee')
    .neq('status', 'draft')
    .order('event_date', { ascending: false, nullsFirst: false })
    .order('created_at', { ascending: false })
    .limit(10);
  if (error) throw error;
  const cutoff = isoDaysAgo(KEEP_FINISHED_DAYS);
  const visible = (events || []).filter(e => e.status === 'live' || !e.event_date || e.event_date >= cutoff);
  const event = visible.find(e => e.status === 'live') || visible[0];
  if (!event) return null;
  const [{ data: players, error: pErr }, { data: fixtures, error: fErr }] = await Promise.all([
    supabase.from('ladder_players').select('id, name').eq('event_id', event.id),
    supabase.from('ladder_fixtures').select('id, round, court, a1, a2, b1, b2, score_a, score_b, status').eq('event_id', event.id),
  ]);
  if (pErr || fErr) throw pErr || fErr;
  return { event, players: players || [], fixtures: fixtures || [] };
}

export function summarise({ event, players, fixtures }) {
  const final = event.status === 'completed';
  const rows = computeLadderStandings(players, fixtures);
  const top = rows.filter(r => r.played > 0).slice(0, 3);
  const done = fixtures.filter(f => f.status === 'completed').length;
  const rounds = fixtures.reduce((m, f) => Math.max(m, f.round), 0);
  const now = final ? null : currentRound(fixtures);
  const progress = !top.length
    ? `${players.length} players · ${event.courts} court${event.courts === 1 ? '' : 's'}`
    : final
      ? `${rounds} rounds · ${players.length} players`
      : now ? `Round ${now} of ${rounds}` : `${done} games played`;
  const meta = [fmtDate(event.event_date), event.venue].filter(Boolean).join(' · ');
  const lead = top[0];
  const description = !lead
    ? 'DUPR ladder with rotating partners: play with everyone, beat everyone. Who’s on top today?'
    : final
      ? `${lead.name} is king / queen of the court (${lead.won} won, ${lead.lost} lost). Podium: ${top.map(r => r.name).join(', ')}.`
      : `${lead.name} leads with ${lead.won} won, ${lead.lost} lost. Who’s on top today?`;
  return {
    card: { name: event.name, meta, final, progress, top },
    title: `${event.name} · ${final ? 'Final results' : 'Live'} | Dink Over Coffee`,
    description,
    alt: top.length ? `${event.name} ${final ? 'podium' : 'leaders'}: ${top.map(r => `${r.rank}. ${r.name}`).join(', ')}` : `${event.name}, DUPR ladder`,
    stamp: `${event.id.slice(0, 8)}-${event.status[0]}${done}`,
  };
}

export function swapMeta(html, { title, description, alt, image }) {
  const t = esc(title), d = esc(description), a = esc(alt), i = esc(image);
  return html
    .replace(/<title>[^<]*<\/title>/, `<title>${t}</title>`)
    .replace(/(<meta name="description" content=")[^"]*/, `$1${d}`)
    .replace(/(<meta property="og:title" content=")[^"]*/, `$1${t}`)
    .replace(/(<meta property="og:description" content=")[^"]*/, `$1${d}`)
    .replace(/(<meta property="og:image" content=")[^"]*/, `$1${i}`)
    .replace(/(<meta property="og:image:alt" content=")[^"]*/, `$1${a}`)
    .replace(/(<meta name="twitter:title" content=")[^"]*/, `$1${t}`)
    .replace(/(<meta name="twitter:description" content=")[^"]*/, `$1${d}`)
    .replace(/(<meta name="twitter:image" content=")[^"]*/, `$1${i}`);
}

function send(res, status, type, body, cache) {
  res.statusCode = status;
  res.setHeader('Content-Type', type);
  if (cache) res.setHeader('Cache-Control', cache);
  res.end(body);
}
function redirect(res, to) {
  res.statusCode = 302;
  res.setHeader('Location', to);
  res.setHeader('Cache-Control', 'public, s-maxage=60');
  res.end();
}

// Link previews for every page we share (sign-up, scoring, club, event,
// session, and the static pages). vercel.json sends link-preview bots here
// with ?p=<kind>; this lives in live.js rather than its own function to stay
// inside the plan's function count.
const LADDER_KINDS = new Set(['join', 'score', 'event', 'club', 'clubs', 'ladders']);
const PREVIEW_KINDS = new Set([...LADDER_KINDS, 'session', 'fame', 'shop']);
const enc = encodeURIComponent;
const PAGE_PATH = {
  join: (q) => `/join/${enc(q.get('id'))}?t=${enc(q.get('t'))}`,
  score: (q) => `/score/${enc(q.get('id'))}?t=${enc(q.get('t'))}${q.get('court') ? `&court=${enc(q.get('court'))}` : ''}`,
  event: (q) => `/c/${enc(q.get('slug'))}/${enc(q.get('id'))}`,
  club: (q) => `/c/${enc(q.get('slug'))}`,
  clubs: () => '/clubs',
  ladders: (q, home) => (home ? '/' : '/ladders'),
  session: (q) => `/events?session=${enc(q.get('id'))}`,
  fame: () => '/fame',
  shop: () => '/shop',
};

// The site's index.html, kept for a few minutes per warm instance so a
// preview needs one round trip less (WhatsApp gives up after a few seconds).
let shell = null;
async function siteShell(origin) {
  if (shell && shell.origin === origin && Date.now() - shell.at < 5 * 60e3) return shell.html;
  const r = await fetch(`${origin}/index.html`);
  if (!r.ok) throw new Error(`index.html ${r.status}`);
  shell = { origin, at: Date.now(), html: await r.text() };
  return shell.html;
}
// If the shell can't be fetched, bots still get the tags they read.
const BARE = `<!doctype html><html lang="en"><head><meta charset="utf-8" /><title>Dink Over Coffee</title>
<meta name="description" content="" /><meta property="og:type" content="website" /><meta property="og:site_name" content="Dink Over Coffee" />
<meta property="og:title" content="" /><meta property="og:description" content="" /><meta property="og:url" content="" />
<meta property="og:image" content="" /><meta property="og:image:width" content="1200" /><meta property="og:image:height" content="630" />
<meta property="og:image:type" content="image/png" /><meta property="og:image:alt" content="" /><meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="" /><meta name="twitter:description" content="" /><meta name="twitter:image" content="" /></head><body></body></html>`;

async function previewFor(kind, q) {
  if (kind === 'fame' || kind === 'shop') return PAGES[kind];
  if (kind === 'session') return loadSessionPreview(q.get('id'));
  return (await loadPreview({ kind, id: q.get('id'), slug: q.get('slug'), token: q.get('t'), court: q.get('court') })) || LADDERS;
}

async function linkPreview(req, res, url, origin) {
  const q = url.searchParams;
  const kind = q.get('p');
  const ladders = LADDER_KINDS.has(kind);
  // On playladder.in the product page is the home page.
  const playladder = /(^|\.)playladder\.in$/.test(new URL(origin).hostname);

  if (q.has('img')) {
    let preview = null;
    try { preview = await previewFor(kind, q); } catch (err) { console.error('preview', err); }
    if (!preview?.card) return redirect(res, ladders ? '/api/live?p=ladders&img=1' : '/og-image.jpg?v=3');
    try {
      const png = Buffer.from(await (kind === 'session' ? renderSessionCard : renderLadderCard)(preview.card).arrayBuffer());
      // The URL carries a stamp that changes with the content, so it can be kept.
      return send(res, 200, 'image/png', png, 'public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400');
    } catch (err) {
      console.error('preview card', err);
      return redirect(res, '/og-image.jpg?v=3');
    }
  }

  // Page and data in parallel: both are on the clock.
  const [page, data] = await Promise.allSettled([siteShell(origin), previewFor(kind, q)]);
  if (data.status === 'rejected') console.error('preview', data.reason);
  if (page.status === 'rejected') console.error('preview page', page.reason);
  const preview = data.status === 'fulfilled' ? data.value : (ladders ? LADDERS : null);
  let html = page.status === 'fulfilled' ? page.value : BARE;
  if (!preview) {
    // Not a session we describe (played, hidden, unknown): the site's own card.
    return send(res, 200, 'text/html; charset=utf-8', page.status === 'fulfilled' ? html : BARE, 'public, max-age=0, s-maxage=60');
  }
  let image = preview.image ? origin + preview.image : null;
  if (!image) {
    // pl1: the cards say Playladder now; older ones are cached under the old stamp.
    const img = new URLSearchParams({ p: kind, img: '1', s: ladders ? `pl1-${preview.stamp}` : preview.stamp });
    for (const k of ['id', 'slug', 't', 'court']) if (q.get(k)) img.set(k, q.get(k));
    image = `${origin}/api/live?${img}`;
  }
  const pageUrl = esc(origin + PAGE_PATH[kind](q, playladder));
  html = swapMeta(html, { ...preview, image })
    .replace(/(<meta property="og:url" content=")[^"]*/, `$1${pageUrl}`)
    .replace(/(<link rel="canonical" href=")[^"]*/, `$1${pageUrl}`);
  if (ladders) html = html.replace(/(<meta property="og:site_name" content=")[^"]*/, '$1Playladder by Dink Over Coffee');
  if (!preview.image) html = html.replace(/(<meta property="og:image:type" content=")[^"]*/, '$1image/png');
  return send(res, 200, 'text/html; charset=utf-8', html, 'public, max-age=0, s-maxage=60, stale-while-revalidate=300');
}

export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'text/plain', 'Method not allowed');
  const url = new URL(req.url, 'http://x');
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  const origin = `${req.headers['x-forwarded-proto'] || 'https'}://${host}`;
  if (PREVIEW_KINDS.has(url.searchParams.get('p'))) return linkPreview(req, res, url, origin);

  if (url.searchParams.has('img')) {
    try {
      const data = await loadLadder();
      if (!data) return redirect(res, '/og-live.jpg');
      const png = Buffer.from(await renderLiveCard(summarise(data).card).arrayBuffer());
      return send(res, 200, 'image/png', png, 'public, max-age=60, s-maxage=60, stale-while-revalidate=600');
    } catch (err) {
      console.error('live card', err);
      return redirect(res, '/og-live.jpg');
    }
  }

  // Page mode: the static /live page with this ladder's preview tags.
  let html;
  try {
    const r = await fetch(`${origin}/live.html`);
    if (!r.ok) throw new Error(`live.html ${r.status}`);
    html = await r.text();
  } catch (err) {
    console.error('live page', err);
    return redirect(res, '/live.html');
  }
  try {
    const data = await loadLadder();
    if (data) {
      const s = summarise(data);
      html = swapMeta(html, { ...s, image: `${origin}/api/live?img=1&s=${encodeURIComponent(s.stamp)}` });
    }
  } catch (err) {
    console.error('live meta', err); // fall back to the static preview
  }
  return send(res, 200, 'text/html; charset=utf-8', html, 'public, max-age=0, s-maxage=60, stale-while-revalidate=300');
}
