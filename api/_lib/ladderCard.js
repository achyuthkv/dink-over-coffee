// Link-preview card for Ladders links (sign-up, club page, event page, the
// product page): 1200×630, in the Ladders brand (docs/brand/README.md,
// "Ladders"). Pure: takes data, returns an image Response.
import { readFileSync } from 'node:fs';
import { ImageResponse } from '@vercel/og';

const ASSETS = {
  lexend600: new URL('./og/Lexend-600.ttf', import.meta.url),
  lexend800: new URL('./og/Lexend-800.ttf', import.meta.url),
  lexend900: new URL('./og/Lexend-900.ttf', import.meta.url),
  caveat700: new URL('./og/Caveat-700.ttf', import.meta.url),
};
let fonts;
function loadFonts() {
  fonts ??= [
    { name: 'Lexend', data: readFileSync(ASSETS.lexend600), weight: 600, style: 'normal' },
    { name: 'Lexend', data: readFileSync(ASSETS.lexend800), weight: 800, style: 'normal' },
    { name: 'Lexend', data: readFileSync(ASSETS.lexend900), weight: 900, style: 'normal' },
    { name: 'Caveat', data: readFileSync(ASSETS.caveat700), weight: 700, style: 'normal' },
  ];
  return fonts;
}

const C = { cream: '#F3EEDF', forest: '#003D30', tile: '#12352B', mint: '#A8EDD0', green: '#00B08A', lime: '#DDF870', soft: '#C9E9DC' };

// The Ladders mark, same drawing as frontend/public/ladders-mark.svg (on-block tile).
const MARK = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect x="0.75" y="0.75" width="46.5" height="46.5" rx="13" fill="${C.tile}" stroke="${C.mint}" stroke-opacity="0.4" stroke-width="1.5"/><rect x="11" y="27" width="7" height="11" rx="3.5" fill="${C.mint}"/><rect x="20.5" y="19" width="7" height="19" rx="3.5" fill="${C.green}"/><rect x="30" y="10" width="7" height="28" rx="3.5" fill="${C.lime}"/></svg>`;
const markSrc = `data:image/svg+xml;base64,${Buffer.from(MARK).toString('base64')}`;

const h = (type, style, ...children) => {
  const kids = children.flat().filter(c => c != null && c !== false && c !== '');
  return { type, props: { style: { display: 'flex', ...style }, children: kids.length === 1 ? kids[0] : kids } };
};

export function titleSize(text) {
  const n = String(text || '').length;
  return n <= 14 ? 84 : n <= 20 ? 70 : n <= 28 ? 58 : n <= 40 ? 48 : 40;
}

/**
 * @param {object} d
 * @param {string} d.eyebrow   small caps line above the title (the club, or "Ladders")
 * @param {string} d.title     the big line (event or club name)
 * @param {string} [d.note]    Caveat hand note
 * @param {string} [d.meta]    date · time · venue
 * @param {string} [d.pill]    lime status pill, e.g. "SIGN-UPS OPEN"
 * @param {string[]} [d.facts] small mint chips along the bottom
 * @param {string} [d.cta]     lime button text, bottom right
 */
export function ladderCardElement(d) {
  const block = h('div', {
    flexDirection: 'column', width: '100%', height: '100%', background: C.forest, borderRadius: 40,
    padding: '44px 56px', color: C.cream, position: 'relative', overflow: 'hidden',
  },
    // court lines, faint, like the Ladders hero
    h('div', { position: 'absolute', left: 700, top: 28, width: 420, height: 518, border: '2px solid rgba(168,237,208,0.12)', borderRadius: 6 }),
    h('div', { position: 'absolute', left: 700, top: 287, width: 420, height: 0, borderTop: '2px solid rgba(168,237,208,0.12)' }),
    h('div', { position: 'absolute', left: 910, top: 28, width: 0, height: 518, borderLeft: '2px solid rgba(168,237,208,0.12)' }),

    h('div', { alignItems: 'center', justifyContent: 'space-between' },
      h('div', { alignItems: 'center', gap: 18 },
        { type: 'img', props: { src: markSrc, width: 72, height: 72 } },
        h('div', { flexDirection: 'column' },
          h('div', { fontSize: 40, fontWeight: 900, letterSpacing: -1, lineHeight: 1 }, 'Ladders'),
          h('div', { fontSize: 20, fontWeight: 600, color: C.mint, marginTop: 6 }, 'by Dink Over Coffee'),
        ),
      ),
      // Outline pill: the lime fill is kept for the one call to action.
      d.pill ? h('div', { border: `3px solid ${C.lime}`, color: C.lime, borderRadius: 999, padding: '8px 22px', fontSize: 22, fontWeight: 800, letterSpacing: 2 }, d.pill) : null,
    ),

    h('div', { flexDirection: 'column', marginTop: 'auto' },
      d.note ? h('div', { fontFamily: 'Caveat', fontWeight: 700, fontSize: 44, color: C.lime, transform: 'rotate(-3deg)', marginBottom: 20, marginLeft: -4 }, d.note) : null,
      d.eyebrow ? h('div', { fontSize: 24, fontWeight: 800, letterSpacing: 4, color: C.mint, textTransform: 'uppercase' }, d.eyebrow) : null,
      h('div', { marginTop: 8, fontSize: titleSize(d.title), fontWeight: 900, lineHeight: 1.02, letterSpacing: -1, maxWidth: 1000 }, d.title),
      d.meta ? h('div', { marginTop: 16, fontSize: 28, fontWeight: 600, color: C.soft }, d.meta) : null,
    ),

    h('div', { marginTop: 30, alignItems: 'center', justifyContent: 'space-between' },
      h('div', { gap: 12, flexWrap: 'wrap', maxWidth: 760 },
        (d.facts || []).map(f => h('div', { border: '2px solid rgba(168,237,208,0.45)', color: C.mint, borderRadius: 999, padding: '8px 20px', fontSize: 22, fontWeight: 800 }, f)),
      ),
      d.cta ? h('div', { background: C.lime, color: C.forest, borderRadius: 999, padding: '16px 34px', fontSize: 28, fontWeight: 900, letterSpacing: 1 }, d.cta) : null,
    ),
  );
  return h('div', { width: 1200, height: 630, background: C.cream, padding: 24, fontFamily: 'Lexend' }, block);
}

export function renderLadderCard(d) {
  return new ImageResponse(ladderCardElement(d), { width: 1200, height: 630, fonts: loadFonts() });
}
