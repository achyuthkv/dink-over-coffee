// Link-preview card for /live: 1200×630, drawn on demand with the current
// top 3 of the ladder that's on the Live page. Pure: takes data, returns
// an image Response, so it can be tested without Supabase.
import { readFileSync } from 'node:fs';
import { ImageResponse } from '@vercel/og';

// Static paths so Vercel's file tracing bundles them with the function
// (vercel.json also lists the folder, belt and braces). Fonts: Lexend and
// Caveat, both SIL Open Font License, from Google Fonts.
const ASSETS = {
  lexend600: new URL('./og/Lexend-600.ttf', import.meta.url),
  lexend800: new URL('./og/Lexend-800.ttf', import.meta.url),
  lexend900: new URL('./og/Lexend-900.ttf', import.meta.url),
  caveat700: new URL('./og/Caveat-700.ttf', import.meta.url),
  logo: new URL('./og/logo-outline.svg', import.meta.url),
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
let logo;
const logoSrc = () => (logo ??= `data:image/svg+xml;base64,${readFileSync(ASSETS.logo).toString('base64')}`);

const C = {
  cream: '#F3EEDF', surface: '#FBF8EF', surfaceAlt: '#EFE9D8', forest: '#003D30', green: '#00805F',
  mint: '#A8EDD0', lime: '#DDF870', muted: '#3C5A50', border: '#CED3BE', onBlockMuted: '#C9E9DC', error: '#C0342A',
};

// Tiny element builder in place of JSX.
const h = (type, style, ...children) => {
  const kids = children.flat().filter(c => c != null && c !== false);
  return { type, props: { style: { display: 'flex', ...style }, children: kids.length === 1 ? kids[0] : kids } };
};
const signed = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0');

function nameSize(name, base) {
  const n = name.length;
  return n <= 11 ? base : n <= 15 ? Math.round(base * 0.8) : Math.round(base * 0.68);
}

function titleSize(name) {
  const n = name.length;
  return n <= 14 ? 66 : n <= 20 ? 56 : n <= 28 ? 46 : 38;
}

/**
 * @param {object} d
 * @param {string} d.name      event name
 * @param {string} d.meta      e.g. "Thu 10 Dec · Jayanagar Courts"
 * @param {boolean} d.final
 * @param {string} d.progress  e.g. "Round 4 of 8" or "9 players · 2 courts"
 * @param {Array<{rank:number,name:string,won:number,lost:number,pd:number}>} d.top
 */
export function liveCardElement(d) {
  const badge = [
    { bg: C.forest, fg: C.lime },
    { bg: C.mint, fg: C.forest },
    { bg: C.surfaceAlt, fg: C.forest },
  ];
  const left = h('div', {
    flexDirection: 'column', width: 620, height: '100%', background: C.forest, borderRadius: 36,
    padding: '44px 48px', color: C.cream, position: 'relative', overflow: 'hidden',
  },
    // court lines
    h('div', { position: 'absolute', left: 330, top: 20, width: 270, height: 534, border: `2px solid rgba(168,237,208,0.14)`, borderRadius: 4 }),
    h('div', { position: 'absolute', left: 330, top: 287, width: 270, height: 0, borderTop: `2px solid rgba(168,237,208,0.14)` }),
    h('div', { position: 'absolute', left: 464, top: 0, width: 0, height: 630, borderLeft: `3px dashed rgba(221,248,112,0.3)` }),
    h('div', { alignItems: 'center', justifyContent: 'space-between' },
      { type: 'img', props: { src: logoSrc(), width: 70, height: 54 } },
      h('div', { alignItems: 'center', gap: 10, background: C.lime, color: C.forest, borderRadius: 999, padding: '8px 20px', fontSize: 20, fontWeight: 800, letterSpacing: 2 },
        d.final ? null : h('div', { width: 11, height: 11, borderRadius: 999, background: C.forest }),
        d.final ? 'FINAL' : 'LIVE'),
    ),
    h('div', { marginTop: 34, fontFamily: 'Caveat', fontWeight: 700, fontSize: 42, color: C.lime, transform: 'rotate(-3deg)' }, d.final ? 'that’s a wrap!' : 'who’s on top today?'),
    h('div', { marginTop: 8, fontSize: titleSize(d.name), fontWeight: 900, lineHeight: 1.02, textTransform: 'uppercase', letterSpacing: -0.5 }, d.name),
    h('div', { marginTop: 16, fontSize: 24, fontWeight: 600, color: C.onBlockMuted }, d.meta),
    h('div', { marginTop: 'auto', justifyContent: 'space-between', alignItems: 'center', fontSize: 20, fontWeight: 600, color: C.onBlockMuted },
      'dinkovercoffee.com/live',
      d.progress ? h('div', { color: C.mint, fontWeight: 800 }, d.progress) : null,
    ),
  );

  const rows = d.top.length
    ? d.top.map((r, i) => h('div', {
        alignItems: 'center', gap: 20, padding: '18px 0',
        borderTop: i ? `2px solid ${C.border}` : 'none',
      },
        h('div', {
          width: 60, height: 60, flexShrink: 0, borderRadius: 999, background: badge[Math.min(r.rank, 3) - 1].bg, color: badge[Math.min(r.rank, 3) - 1].fg,
          alignItems: 'center', justifyContent: 'center', fontSize: 28, fontWeight: 900,
        }, String(r.rank)),
        h('div', { flexDirection: 'column', flex: 1, minWidth: 0 },
          h('div', { display: 'block', fontSize: nameSize(r.name, i === 0 ? 40 : 34), fontWeight: 800, color: C.forest, lineHeight: 1.15, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }, r.name),
          h('div', { fontSize: 22, fontWeight: 600, color: C.muted, marginTop: 4 }, `${r.won} won · ${r.lost} lost`),
        ),
        h('div', { flexShrink: 0, fontSize: 30, fontWeight: 900, color: r.pd > 0 ? C.green : r.pd < 0 ? C.error : C.muted }, signed(r.pd)),
      ))
    : [h('div', { flexDirection: 'column', marginTop: 40 },
        h('div', { fontSize: 44, fontWeight: 900, color: C.forest, lineHeight: 1.1 }, 'First serve soon.'),
        h('div', { fontSize: 24, fontWeight: 600, color: C.muted, marginTop: 14 }, 'Rotating partners — everyone plays with and against everyone.'),
      )];

  const right = h('div', {
    flexDirection: 'column', flex: 1, height: '100%', background: C.surface, borderRadius: 36,
    border: `2px solid ${C.border}`, padding: '40px 40px',
  },
    h('div', { fontSize: 18, fontWeight: 800, letterSpacing: 3, color: C.green }, d.top.length ? (d.final ? 'THE PODIUM' : 'LEADING SO FAR') : 'DUPR LADDER'),
    h('div', { flexDirection: 'column', marginTop: 10 }, rows),
  );

  return h('div', { width: 1200, height: 630, background: C.cream, padding: 28, gap: 24, fontFamily: 'Lexend' }, left, right);
}

export function renderLiveCard(d) {
  return new ImageResponse(liveCardElement(d), { width: 1200, height: 630, fonts: loadFonts() });
}
