// What a Ladders link shows in WhatsApp and other link previews.
//
// Kinds, from the path vercel.json sends here:
//   join    /join/:id?t=token   the sign-up link (token checked, any status)
//   event   /c/:slug/:id        a club's event page (approved club, not draft)
//   club    /c/:slug            a club's page (approved club)
//   score   /score/:id?t=&court= a scoring link (event or court token checked)
//   clubs   /clubs              the club directory
//   ladders /ladders            the product page
// Each returns { title, description, alt, card, stamp }, or null when the
// link is not one we should describe (then the caller falls back to the
// generic Ladders preview, never to anything private).
import { createHash } from 'node:crypto';
import supabase from './supabase.js';
import { FORMATS } from '../../frontend/src/lib/formats.js';
import { fmtClock } from '../../frontend/src/lib/clock.js';

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function fmtDate(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) return '';
  const [y, m, d] = date.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return `${DOW[dt.getUTCDay()]} ${d} ${MON[m - 1]}`;
}
export function timeText(e) {
  if (e.start_time && e.end_time) return `${fmtClock(e.start_time)} to ${fmtClock(e.end_time)}`;
  return e.start_time ? fmtClock(e.start_time) : '';
}
export const whenWhere = (e) => [fmtDate(e.event_date), timeText(e), e.venue].filter(Boolean).join(' · ');
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

export const LADDERS = {
  title: 'Playladder by Dink Over Coffee · Run your pickleball ladder',
  description: 'For clubs and groups: fixtures fitted to your courts and time, a sign-up link, live scores from the court and a DUPR upload file.',
  alt: 'Playladder by Dink Over Coffee',
  card: { eyebrow: 'For clubs and groups', title: 'Run your ladder here', note: 'built on our own courts', facts: ['Rotating', 'Americano', 'King of the Court', 'DUPR'], cta: 'Get started' },
  stamp: 'playladder-1',
};

export const CLUBS = {
  title: 'Clubs on Playladder',
  description: 'Pickleball clubs and groups running their ladders on Playladder: fixtures, live scores and results.',
  alt: 'Clubs on Playladder',
  card: { eyebrow: 'Playladder', title: 'Clubs using Playladder', note: 'find your people', facts: ['Live scores', 'Results', 'Sign-up links'], cta: 'See clubs →' },
  stamp: 'clubs-1',
};

// Same as the database's ladder_court_token (migration 0022):
// md5(token || ':court:' || n) read as a uuid.
export function courtToken(token, court) {
  const hex = createHash('md5').update(`${token}:court:${court}`).digest('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

// ── Pure: rows in, preview out ───────────────────────────────────────────

export function joinPreview(event, club, count) {
  const fmt = FORMATS[event.format] || FORMATS.rotating;
  const open = event.signup_open && event.status !== 'completed';
  const meta = whenWhere(event);
  const facts = [fmt.label, plural(event.courts, 'court'), event.is_dupr ? 'DUPR' : null, count ? `${count} in so far` : null].filter(Boolean);
  const description = open
    ? [meta, `${fmt.label}. ${count ? `${count} in so far. ` : ''}Tap to add your name.`].filter(Boolean).join('. ')
    : `Sign-ups for ${event.name} are closed.`;
  return {
    title: `Sign up: ${event.name} · ${club.name}`,
    description,
    alt: `Sign up for ${event.name}, ${club.name}${meta ? `, ${meta}` : ''}`,
    card: { eyebrow: club.name, title: event.name, note: open ? 'you in?' : null, meta, pill: open ? 'SIGN-UPS OPEN' : 'SIGN-UPS CLOSED', facts, cta: open ? 'Sign up →' : null },
    stamp: `j${event.id.slice(0, 8)}-${open ? 'o' : 'c'}${count}`,
  };
}

export function eventPreview(event, club, count) {
  const fmt = FORMATS[event.format] || FORMATS.rotating;
  const meta = whenWhere(event);
  const live = event.status === 'live', final = event.status === 'completed';
  const pill = live ? 'LIVE' : final ? 'FINAL' : null;
  return {
    title: `${event.name} · ${live ? 'Live scores' : final ? 'Results' : 'Fixtures'} · ${club.name}`,
    description: [meta, `${fmt.label}${count ? `, ${plural(count, 'player')}` : ''}. ${live ? 'Follow the scores as they come in.' : final ? 'Final standings and every game.' : 'Fixtures and standings.'}`].filter(Boolean).join('. '),
    alt: `${event.name}, ${club.name}`,
    card: { eyebrow: club.name, title: event.name, note: live ? 'who’s on top?' : final ? 'that’s a wrap!' : null, meta, pill, facts: [fmt.label, count ? plural(count, 'player') : null, plural(event.courts, 'court')].filter(Boolean), cta: live ? 'Live scores →' : final ? 'Results →' : null },
    stamp: `e${event.id.slice(0, 8)}-${event.status[0]}${count}`,
  };
}

export function scorePreview(event, club, court) {
  const where = court ? `Court ${court}` : 'All courts';
  const open = event.score_link_on && event.status === 'live';
  return {
    title: `Scoring · ${where} · ${event.name}`,
    description: open
      ? `${club.name}. Tap your game on ${court ? `Court ${court}` : 'any court'} and enter the score. No sign-in needed.`
      : `${club.name}. This scoring link opens when the event is Live.`,
    alt: `Scoring link for ${where}, ${event.name}`,
    card: { eyebrow: club.name, title: event.name, note: 'game on!', meta: whenWhere(event), pill: where.toUpperCase(), facts: [open ? 'Scoring open' : 'Opens when Live', 'No sign-in'], cta: 'Enter scores →' },
    stamp: `s${event.id.slice(0, 8)}-${court || 0}${open ? 'o' : 'c'}`,
  };
}

export function clubPreview(club, eventCount) {
  return {
    title: `${club.name} · Playladder`,
    description: club.about || `${club.name}${club.city ? ` in ${club.city}` : ''}: ladders, live scores and results.`,
    alt: club.name,
    card: { eyebrow: club.city || 'Club', title: club.name, note: 'come play', facts: [eventCount ? plural(eventCount, 'event') : null, 'Live scores', 'Results'].filter(Boolean), cta: 'See ladders →' },
    stamp: `c${club.slug.slice(0, 12)}-${eventCount}`,
  };
}

// ── Loaders ──────────────────────────────────────────────────────────────

const EVENT_COLS = 'id, name, event_date, start_time, end_time, venue, format, courts, is_dupr, status, signup_open, score_link_on, community_id, communities!inner(name, slug, city, status)';

async function rosterCount(eventId) {
  const [{ data: players }, { data: signups }] = await Promise.all([
    supabase.from('ladder_players').select('id, active').eq('event_id', eventId),
    supabase.from('ladder_signups').select('id, ladder_player_id').eq('event_id', eventId),
  ]);
  const active = (players || []).filter(p => p.active !== false).length;
  const waiting = (signups || []).filter(s => !s.ladder_player_id).length;
  return active + waiting;
}

export async function loadPreview({ kind, id, slug, token, court }) {
  if (kind === 'ladders') return LADDERS;
  if (kind === 'clubs') return CLUBS;

  if (kind === 'score') {
    if (!UUID.test(id || '') || !UUID.test(token || '')) return null;
    const n = court == null || court === '' ? null : Number(court);
    if (n != null && !(Number.isInteger(n) && n >= 1 && n <= 99)) return null;
    const [{ data: event }, { data: link }] = await Promise.all([
      supabase.from('ladder_events').select(EVENT_COLS).eq('id', id).maybeSingle(),
      supabase.from('ladder_event_links').select('score_token').eq('event_id', id).maybeSingle(),
    ]);
    if (!event || !link?.score_token) return null;
    const ok = n ? token === courtToken(link.score_token, n) || token === link.score_token : token === link.score_token;
    if (!ok) return null;
    return scorePreview(event, event.communities, n);
  }

  if (kind === 'join') {
    if (!UUID.test(id || '') || !UUID.test(token || '')) return null;
    const [{ data: event }, { data: link }] = await Promise.all([
      supabase.from('ladder_events').select(EVENT_COLS).eq('id', id).maybeSingle(),
      supabase.from('ladder_event_links').select('signup_token').eq('event_id', id).maybeSingle(),
    ]);
    if (!event || !link || link.signup_token !== token) return null;
    return joinPreview(event, event.communities, await rosterCount(id));
  }

  if (kind === 'event') {
    if (!UUID.test(id || '')) return null;
    const { data: event } = await supabase.from('ladder_events').select(EVENT_COLS).eq('id', id).maybeSingle();
    const club = event?.communities;
    if (!event || event.status === 'draft' || club.status !== 'approved' || club.slug !== slug) return null;
    return eventPreview(event, club, await rosterCount(id));
  }

  if (kind === 'club') {
    if (!/^[a-z0-9-]{3,40}$/.test(slug || '')) return null;
    const { data: club } = await supabase.from('communities').select('id, name, slug, city, about, status').eq('slug', slug).maybeSingle();
    if (!club || club.status !== 'approved') return null;
    const { data: events } = await supabase.from('ladder_events').select('id').eq('community_id', club.id).neq('status', 'draft');
    return clubPreview(club, (events || []).length);
  }
  return null;
}
