// Link-preview card for a session: 1200×630, in the club's look. Pure: takes
// data, returns an image Response.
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

const h = (type, style, ...children) => {
  const kids = children.flat().filter(c => c != null && c !== false && c !== '');
  return { type, props: { style: { display: 'flex', ...style }, children: kids.length === 1 ? kids[0] : kids } };
};

export function titleSize(text) {
  const n = String(text || '').length;
  return n <= 14 ? 84 : n <= 20 ? 70 : n <= 28 ? 58 : n <= 40 ? 48 : 40;
}

// ── Dink Over Coffee session card (/events?session=…) ───────────────────
// The site's own brand, not Ladders: the DOC mark, forest block on cream,
// one lime call to action.
const LOGO = new URL('./og/logo-outline.svg', import.meta.url);
let docLogo;
const docLogoSrc = () => (docLogo ??= `data:image/svg+xml;base64,${readFileSync(LOGO).toString('base64')}`);
const D = { surface: '#FBF8EF', border: '#CED3BE', muted: '#3C5A50', green: '#00805F' };

/**
 * @param {object} d  from sessionPreview().card
 */
export function sessionCardElement(d) {
  const left = h('div', {
    flexDirection: 'column', width: 680, height: '100%', background: C.forest, borderRadius: 36,
    padding: '44px 52px', color: C.cream, position: 'relative', overflow: 'hidden',
  },
    h('div', { alignItems: 'center', justifyContent: 'space-between' },
      { type: 'img', props: { src: docLogoSrc(), width: 78, height: 60 } },
      d.dupr ? h('div', { border: `3px solid ${C.lime}`, color: C.lime, borderRadius: 999, padding: '6px 18px', fontSize: 20, fontWeight: 800, letterSpacing: 2 }, 'DUPR') : null,
    ),
    h('div', { flexDirection: 'column', marginTop: 'auto' },
      h('div', { fontFamily: 'Caveat', fontWeight: 700, fontSize: 44, color: C.lime, transform: 'rotate(-3deg)', marginBottom: 18, marginLeft: -4 }, 'see you on court'),
      h('div', { fontSize: 22, fontWeight: 800, letterSpacing: 4, color: C.mint }, 'DINK OVER COFFEE'),
      h('div', { marginTop: 8, fontSize: titleSize(d.heading) - 6, fontWeight: 900, lineHeight: 1.04, letterSpacing: -1 }, d.heading),
      h('div', { marginTop: 18, fontSize: 28, fontWeight: 800, color: C.cream }, d.date),
      h('div', { marginTop: 6, fontSize: 26, fontWeight: 600, color: C.soft }, [d.time, d.where].filter(Boolean).join(' · ')),
    ),
  );
  const right = h('div', {
    flexDirection: 'column', flex: 1, height: '100%', background: D.surface, borderRadius: 36,
    border: `2px solid ${D.border}`, padding: '44px 40px', color: C.forest,
  },
    h('div', { fontSize: 18, fontWeight: 800, letterSpacing: 3, color: D.green }, 'ENTRY'),
    h('div', { fontSize: 76, fontWeight: 900, lineHeight: 1, marginTop: 8 }, d.price),
    h('div', { fontSize: 22, fontWeight: 600, color: D.muted, marginTop: 6 }, d.price === 'Free' ? 'no charge' : 'per head'),
    d.spots ? h('div', { flexDirection: 'column', marginTop: 34, paddingTop: 26, borderTop: `2px solid ${D.border}` },
      h('div', { fontSize: 36, fontWeight: 900, color: d.full ? '#C0342A' : C.forest }, d.spots),
      d.split ? h('div', { fontSize: 20, fontWeight: 600, color: D.muted, marginTop: 8 }, d.split) : null,
    ) : null,
    h('div', { marginTop: 'auto', background: C.lime, color: C.forest, borderRadius: 999, padding: '18px 0', justifyContent: 'center', fontSize: 26, fontWeight: 900, letterSpacing: 1 }, d.full ? 'Join the waitlist' : 'Reserve a spot'),
  );
  return h('div', { width: 1200, height: 630, background: C.cream, padding: 24, gap: 24, fontFamily: 'Lexend' }, left, right);
}

export function renderSessionCard(d) {
  return new ImageResponse(sessionCardElement(d), { width: 1200, height: 630, fonts: loadFonts() });
}
