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
import { renderLadderCard } from './_lib/ladderCard.js';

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

// Ladders links (sign-up, club, event, /ladders). vercel.json sends link
// preview bots here with ?p=<kind>; this lives in live.js rather than its
// own function to stay inside the plan's function count.
const PREVIEW_KINDS = new Set(['join', 'event', 'club', 'ladders']);
const PAGE_PATH = {
  join: (q) => `/join/${q.get('id')}?t=${q.get('t')}`,
  event: (q) => `/c/${q.get('slug')}/${q.get('id')}`,
  club: (q) => `/c/${q.get('slug')}`,
  ladders: () => '/ladders',
};

async function ladderLink(req, res, url, origin) {
  const q = url.searchParams;
  const kind = q.get('p');
  const args = { kind, id: q.get('id'), slug: q.get('slug'), token: q.get('t') };
  let preview = LADDERS;
  try { preview = (await loadPreview(args)) || LADDERS; } catch (err) { console.error('ladder preview', err); }

  if (q.has('img')) {
    try {
      const png = Buffer.from(await renderLadderCard(preview.card).arrayBuffer());
      return send(res, 200, 'image/png', png, 'public, max-age=60, s-maxage=60, stale-while-revalidate=600');
    } catch (err) {
      console.error('ladder card', err);
      return redirect(res, '/og-image.jpg');
    }
  }

  let html;
  try {
    const r = await fetch(`${origin}/index.html`);
    if (!r.ok) throw new Error(`index.html ${r.status}`);
    html = await r.text();
  } catch (err) {
    console.error('ladder page', err);
    return redirect(res, PAGE_PATH[kind](q));
  }
  const img = new URLSearchParams({ p: kind, img: '1', s: preview.stamp });
  for (const k of ['id', 'slug', 't']) if (q.get(k)) img.set(k, q.get(k));
  html = swapMeta(html, { ...preview, image: `${origin}/api/live?${img}` })
    .replace(/(<meta property="og:url" content=")[^"]*/, `$1${esc(origin + PAGE_PATH[kind](q))}`)
    .replace(/(<meta property="og:site_name" content=")[^"]*/, '$1Ladders by Dink Over Coffee')
    .replace(/(<meta property="og:image:type" content=")[^"]*/, '$1image/png');
  return send(res, 200, 'text/html; charset=utf-8', html, 'public, max-age=0, s-maxage=60, stale-while-revalidate=300');
}

export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'text/plain', 'Method not allowed');
  const url = new URL(req.url, 'http://x');
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  const origin = `${req.headers['x-forwarded-proto'] || 'https'}://${host}`;
  if (PREVIEW_KINDS.has(url.searchParams.get('p'))) return ladderLink(req, res, url, origin);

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
