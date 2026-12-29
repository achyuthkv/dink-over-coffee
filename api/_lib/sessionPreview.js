// What a Dink Over Coffee session link (/events?session=<id>) shows in
// WhatsApp: the session, when and where, price and spots left. Static Dink
// Over Coffee pages (/fame, /shop) get their own titles on the site card.
import supabase from './supabase.js';
import { getSlotCounts } from './slots.js';
import { formatDate, formatTimeRange } from '../../frontend/src/lib/sessionAnnouncement.js';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const SITE_IMAGE = '/og-image.jpg?v=3';

export const PAGES = {
  fame: {
    title: 'Hall of Fame · Dink Over Coffee',
    description: 'Ladder winners and podiums from Dink Over Coffee’s pickleball sessions in Bangalore.',
    alt: 'Dink Over Coffee Hall of Fame',
    image: SITE_IMAGE,
  },
  shop: {
    title: 'Shop · Dink Over Coffee',
    description: 'Dink Over Coffee merch and pickleball gear, picked up at the next session.',
    alt: 'Dink Over Coffee shop',
    image: SITE_IMAGE,
  },
};

function partOfDay(time) {
  const h = Number(String(time || '').match(/^(\d{1,2})/)?.[1]);
  if (Number.isNaN(h)) return '';
  return h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening';
}
export function sessionHeading(s) {
  if (s.title?.trim()) return s.title.trim();
  const day = DAYS[new Date(`${s.date}T00:00:00Z`).getUTCDay()] || '';
  return `${day} ${partOfDay(s.time)} pickleball`.replace(/\s+/g, ' ').trim();
}

/** Pure: a sessions row, its venue and slot counts → preview. */
export function sessionPreview(s, venue, counts) {
  const max = Number(s.max_slots || 0);
  const left = max ? Math.max(0, max - counts.takenSlots) : null;
  const full = left === 0;
  const price = Number(s.price || 0);
  const where = venue?.name || s.venue || '';
  const when = [formatDate(s.date), formatTimeRange(s.time)].filter(Boolean).join(' · ');
  const heading = sessionHeading(s);
  const dupr = s.event_type?.startsWith('dupr');
  const spots = left == null ? null : full ? 'Full · waitlist open' : `${left} spot${left === 1 ? '' : 's'} left`;
  // Spots left per level, not the session's set split: once the beginner
  // spots are taken the card must not still offer them.
  const beginnerSlots = Number(s.beginner_slots) || 0;
  let split = null;
  if (beginnerSlots > 0 && beginnerSlots < max && !full && left != null) {
    const beginnerLeft = Math.min(left, Math.max(0, beginnerSlots - (counts.confirmedBeginner || 0)));
    const otherLeft = Math.max(0, Math.min(left - beginnerLeft, max - beginnerSlots - (counts.confirmedOther || 0)));
    split = [
      beginnerLeft ? `${beginnerLeft} beginner` : 'Beginner full',
      otherLeft ? `${otherLeft} intermediate` : 'Intermediate full',
    ].join(' · ');
  }
  return {
    title: `${heading} · Dink Over Coffee`,
    description: [when, where, price > 0 ? `₹${price} per head` : 'Free', spots].filter(Boolean).join(' · ') + '. All levels welcome, no partner needed.',
    alt: `${heading}, ${when}${where ? `, ${where}` : ''}`,
    card: {
      heading, when, date: formatDate(s.date), time: formatTimeRange(s.time), where, dupr,
      price: price > 0 ? `₹${price % 1 ? price.toFixed(2) : price}` : 'Free',
      spots, full,
      split,
    },
    stamp: `x${String(s.id).slice(0, 10)}-${left ?? 'n'}-${max}b${beginnerSlots}-${split ? split.replace(/\D+/g, '.') : ''}`,
  };
}

export async function loadSessionPreview(id) {
  if (!/^[A-Za-z0-9_-]{4,64}$/.test(id || '')) return null;
  const { data: s } = await supabase.from('sessions').select('*, venues(name)').eq('id', id).maybeSingle();
  if (!s || s.active === false) return null;
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
  if (s.date < today) return null; // played: the site card is right for an old link
  return sessionPreview(s, s.venues, await getSlotCounts(s.id, s));
}
