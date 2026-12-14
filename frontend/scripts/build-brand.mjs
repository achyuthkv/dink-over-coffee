// Builds the brand book page (frontend/public/brand/index.html) from the
// sources in docs/brand/. Run `npm run brand` after editing any of them and
// commit the output; the page is a plain static file, not part of the app.
//
// The page is a neutral reference viewer (sidebar, tables, previews), not a
// site page: brand colour and type appear only inside the previews.
import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { marked } from 'marked'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const src = join(root, 'docs', 'brand')
const out = join(root, 'frontend', 'public', 'brand', 'index.html')

const read = (...p) => readFileSync(join(src, ...p), 'utf8')
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')
const words = (s) => s.replace(/([a-z])([A-Z])/g, '$1 $2')
// Markdown sections start with "# Title"; the page supplies its own heading.
const md = (text) => marked.parse(text.replace(/^# .*\n+/, ''))

const tokens = JSON.parse(read('tokens.json'))

// Fixed-size art is drawn at its real size and scaled to the frame's width.
const scaled = (html, w, h, max, bg = '') =>
  `<div class="stage" style="aspect-ratio:${w}/${h};max-width:${max}px;${bg}"><div class="scaled" data-w="${w}" style="width:${w}px;height:${h}px">${html}</div></div>`

// ── Components ──────────────────────────────────────────────────────────
const order = ['Logo', 'ColourCombinations', 'Motifs', 'PhotoPost', 'ResultsPost', 'FameStory', 'SessionPost', 'SessionStory', 'CountdownStory', 'TournamentPoster', 'StatsPost', 'CarouselSet', 'QuotePost', 'PollStory', 'ReelCover', 'ReelEndCard', 'WhatsAppBanner', 'OgCard', 'ProfileAvatar', 'HighlightCovers', 'BlankStoryForest', 'BlankStoryLime', 'BlankPostForest', 'BlankPostCream', 'Buttons', 'Cards', 'Chips']
// Templates exported as PNGs by scripts/export-brand-png.cjs into public/brand/social/.
const pngs = order.filter(n => !['Logo', 'ColourCombinations', 'Motifs', 'Buttons', 'Cards', 'Chips', 'ProfileAvatar', 'HighlightCovers'].includes(n))
const names = readdirSync(join(src, 'templates')).filter(f => f.endsWith('.html')).map(f => f.slice(0, -5))
// The exported PNGs for a piece: one per slide for a set, else one file.
const social = (f) => existsSync(join(root, 'frontend', 'public', 'brand', 'social', f))
const pngFiles = (name) => {
  const slides = [1, 2, 3, 4, 5, 6].map(i => `${name}-${i}.png`).filter(social)
  return slides.length ? slides : social(`${name}.png`) ? [`${name}.png`] : []
}
const pngLinks = (p) => {
  if (!pngs.includes(p.name)) return ''
  const files = pngFiles(p.name)
  return files.length ? `<div class="pngs">${files.map((f, i) => `<a class="png" href="/brand/social/${f}" download>Download ${files.length > 1 ? `slide ${i + 1}` : 'PNG'}</a>`).join('')}</div>` : ''
}
const pieces = [...order.filter(n => names.includes(n)), ...names.filter(n => !order.includes(n))].map(name => {
  const html = read('templates', `${name}.html`)
  const meta = html.split('\n', 1)[0]
  const attr = (k) => (meta.match(new RegExp(`${k}="([^"]+)"`)) || [])[1]
  const num = (k) => Number((meta.match(new RegExp(`${k}=(\\d+)`)) || [])[1]) || null
  const notes = read('templates', `${name}.md`).replace(/^# .*\n+/, '')
  const summary = notes.split('\n')[0]
  return { name, group: attr('group'), title: attr('title'), width: num('width'), height: num('height'), html: html.slice(meta.length + 1), summary, rest: notes.slice(summary.length) }
})
const groups = [...new Set(pieces.map(p => p.group))]
const componentRows = groups.map(g => `<tr class="group-row"><td colspan="2">${esc(g)}</td></tr>` + pieces.filter(p => p.group === g).map(p => `
<tr id="c-${slug(p.name)}">
  <td class="name-cell"><b>${esc(words(p.name))}</b><span class="sub">${esc(p.title)}</span>
    <div class="desc">${marked.parseInline(p.summary)}</div>
    <details><summary>Guidelines</summary><div class="doc small">${md(p.rest)}</div></details></td>
  <td class="preview-cell">${p.width
    ? scaled(p.html, p.width, p.height, p.width > 2000 ? 900 : p.height > p.width ? 360 : 640) + pngLinks(p)
    : `<div class="inline">${p.html}</div>`}</td>
</tr>`).join('')).join('')

// ── Colours ─────────────────────────────────────────────────────────────
const colourGroups = [
  ['Brand art', 'Fixed colours for social posts, print and the logo. Same in both themes.', (n) => n.startsWith('art-') || n.startsWith('logo-')],
  ['Brand surfaces', 'The site’s signature fills and the text that goes on them.', (n) => ['lime', 'on-lime', 'mint', 'on-mint', 'block', 'on-block', 'on-block-muted', 'coffee', 'header', 'strip'].includes(n)],
  ['Text and backgrounds', '', (n) => n.startsWith('text-') || n.startsWith('bg-')],
  ['Interactive and borders', '', (n) => n.startsWith('interactive') || n.startsWith('border')],
  ['Status and skill', '', (n) => /^(success|warning|error|info|skill)/.test(n)],
  ['Green scale', '', (n) => n.startsWith('brand-')]
]
const chip = (v) => `<span class="sw" style="background:${v}" title="${esc(v)}"></span>`
const colours = colourGroups.map(([title, note, test]) => `<h3>${esc(title)}</h3>${note ? `<p class="muted">${esc(note)}</p>` : ''}
<table class="list"><thead><tr><th>Name</th><th>Light</th><th>Dark</th><th>Usage</th></tr></thead><tbody>
${tokens.color.tokens.filter(t => test(t.name)).map(t => `<tr><td><code>${esc(t.name)}</code></td><td class="val">${chip(t.value.light)}<span>${esc(t.value.light)}</span></td><td class="val">${chip(t.value.dark)}<span>${esc(t.value.dark)}</span></td><td class="usage">${esc(t.usage || '')}</td></tr>`).join('')}
</tbody></table>`).join('\n')

// ── Type ────────────────────────────────────────────────────────────────
const type = `<p class="muted">Lexend and Caveat, both from Google Fonts. Samples above 64px are shown at 64px.</p>` + tokens.type.groups.map(g => `<h3>${esc(g.name)}</h3>
<table class="list"><thead><tr><th>Style</th><th>Sample</th><th>Spec</th></tr></thead><tbody>
${g.styles.map(s => {
  const fam = s.family || g.family
  const size = parseInt(s.fontSize, 10)
  const upper = /display-xl|eyebrow|button|text-2xs|social-label/.test(s.name)
  return `<tr><td><code>${esc(s.name)}</code></td>
  <td class="sample" style="font-family:var(--font-${fam});font-size:${Math.min(size, 64)}px;font-weight:${s.fontWeight};line-height:${s.lineHeight};${s.letterSpacing ? `letter-spacing:${s.letterSpacing};` : ''}${upper ? 'text-transform:uppercase;' : ''}">${esc(s.sample || s.name)}</td>
  <td class="usage"><span class="spec">${fam === 'hand' ? 'Caveat' : 'Lexend'} ${s.fontWeight} · ${esc(s.fontSize)} / ${esc(String(s.lineHeight))}${s.letterSpacing ? ` · ${esc(s.letterSpacing)}` : ''}</span>${esc(s.usage || '')}</td></tr>`
}).join('')}</tbody></table>`).join('\n')

// ── Spacing, radius, borders ────────────────────────────────────────────
const px = (v) => parseFloat(v) || 0
const spacing = `<table class="list"><thead><tr><th>Name</th><th>Value</th><th></th><th>Usage</th></tr></thead><tbody>${tokens.spacing.tokens.map(t => `<tr><td><code>${esc(t.name)}</code></td><td>${esc(t.value)}</td><td><span class="bar" style="width:${Math.min(px(t.value), 260)}px"></span></td><td class="usage">${esc(t.usage || '')}</td></tr>`).join('')}</tbody></table>`
const radius = `<table class="list"><thead><tr><th>Name</th><th>Value</th><th></th><th>Usage</th></tr></thead><tbody>${tokens.radius.tokens.map(t => `<tr><td><code>${esc(t.name)}</code></td><td>${esc(t.value)}</td><td><span class="corner" style="border-top-left-radius:${Math.min(px(t.value), 48)}px"></span></td><td class="usage">${esc(t.usage || '')}</td></tr>`).join('')}</tbody></table>`
const borders = `<table class="list"><thead><tr><th>Name</th><th>Value</th><th></th><th>Usage</th></tr></thead><tbody>${[...tokens.borderWidth.tokens, ...tokens.shadow.tokens.map(t => ({ ...t, value: `${t.value.light} / ${t.value.dark}` }))].map(t => `<tr><td><code>${esc(t.name)}</code></td><td>${esc(t.value)}</td><td></td><td class="usage">${esc(t.usage || '')}</td></tr>`).join('')}</tbody></table>`

// ── Assets ──────────────────────────────────────────────────────────────
const assetGroups = [
  ['Logos', [
    ['/logo-full.svg', 'logo-full.svg', 'Cream, mint, lime and white grounds'],
    ['/logo-outline-full.svg', 'logo-outline-full.svg', 'Forest, dark mode and photos'],
    ['/logo.svg', 'logo.svg', 'Mark for light grounds'],
    ['/logo-outline.svg', 'logo-outline.svg', 'Mark for dark grounds'],
    ['/logo-horizontal.svg', 'logo-horizontal.svg', 'Mark and name side by side, light grounds'],
    ['/logo-horizontal-outline.svg', 'logo-horizontal-outline.svg', 'Mark and name side by side, dark grounds'],
    ['/favicon.svg', 'favicon.svg', 'Browser tab icon']]],
  ['Motifs', [
    ['/brand/diamond-lime.svg', 'diamond-lime.svg', 'Separators and bullets'],
    ['/brand/diamond-forest.svg', 'diamond-forest.svg', 'On light grounds'],
    ['/brand/spin-badge.svg', 'spin-badge.svg', 'Merch tags, stickers'],
    ['/brand/court-lines-wide.svg', 'court-lines-wide.svg', 'Crop, never stretch'],
    ['/brand/court-lines-tall.svg', 'court-lines-tall.svg', 'Stories and posters']]],
  ['Photography', [
    ['/session-photo.jpg', 'session-photo.jpg', '1600 × 900'],
    ['/photos/crew-rooftop.jpg', 'crew-rooftop.jpg', '1400 × 1400'],
    ['/photos/ball-on-line.jpg', 'ball-on-line.jpg', '1400 × 788'],
    ['/photos/paddle-hit.jpg', 'paddle-hit.jpg', '1400 × 788'],
    ['/og-image.jpg', 'og-image.jpg', 'Link preview, 1200 × 630']]],
  ['Social templates (PNG, full size)', pieces.filter(p => pngs.includes(p.name)).flatMap(p => pngFiles(p.name).map(f => [`/brand/social/${f}`, f, /-\d\.png$/.test(f) ? '1080 × 1350 slide' : `${p.width} × ${p.height}`]))]
]
const assets = assetGroups.map(([g, files]) => `<h3>${esc(g)}</h3><ul class="tiles">${files.map(([href, name, note]) => `<li><a href="${href}" download><span class="tile${/outline/.test(name) ? ' dark' : ''}"><img src="${href}" alt="" loading="lazy"></span><code>${esc(name)}</code><span class="muted">${esc(note)}</span></a></li>`).join('')}</ul>`).join('')

// ── Page ────────────────────────────────────────────────────────────────
const nav = [
  ['overview', 'Overview'], ['colors', 'Colors'], ['typography', 'Typography'], ['spacing', 'Spacing'],
  ['radius', 'Corner radius'], ['borders', 'Borders and shadows'], ['components', 'Components'], ['assets', 'Assets'],
  ['-'], ['social-media', 'Social media'], ['content-playbook', 'Content playbook'], ['copy-bank', 'Copy bank']
]
const sections = {
  overview: `<div class="cover-frame">${scaled(read('cover.html'), 960, 340, 2000, 'background:var(--bg-primary);border:0;border-radius:0')}</div><div class="doc">${md(read('README.md'))}</div>`,
  colors: colours,
  typography: type,
  spacing,
  radius,
  borders,
  components: `<table class="components"><thead><tr><th>Name</th><th>Preview</th></tr></thead><tbody>${componentRows}</tbody></table>`,
  assets,
  'social-media': `<div class="doc">${md(read('social-media.md'))}</div>`,
  'content-playbook': `<div class="doc">${md(read('content-playbook.md'))}</div>`,
  'copy-bank': `<div class="doc">${md(read('copy-bank.md'))}</div>`
}

const page = `<!DOCTYPE html>
<!-- Generated by frontend/scripts/build-brand.mjs from docs/brand/. Do not edit by hand. -->
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Brand book · Dink Over Coffee</title>
<meta name="robots" content="noindex">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<style>
${read('brand.css')}
/* ── Viewer chrome: neutral, independent of the brand theme ── */
:root { --ui-bg: #F4F3F0; --ui-panel: #FFFFFF; --ui-ink: #1F1E1D; --ui-muted: #6B6A66; --ui-line: #E4E2DD; --ui-hover: #ECEAE5; --ui-code: #F1EFEA;
  --ui-sans: -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif; --ui-serif: "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif; }
html.ui-dark { --ui-bg: #1B1A18; --ui-panel: #262522; --ui-ink: #ECEAE4; --ui-muted: #A3A19B; --ui-line: #3A3935; --ui-hover: #312F2C; --ui-code: #33312D; }
html { scroll-behavior: smooth; }
body { margin: 0; background: var(--ui-bg); color: var(--ui-ink); font-family: var(--ui-sans); font-size: 15px; line-height: 1.6; -webkit-font-smoothing: antialiased; }
a { color: inherit; }
.app { display: grid; grid-template-columns: 248px minmax(0, 1fr); min-height: 100vh; }
.side { position: sticky; top: 0; height: 100vh; overflow-y: auto; padding: 16px 12px; box-sizing: border-box; }
.brand { text-decoration: none; display: flex; align-items: center; gap: 10px; padding: 6px 10px 18px; font-weight: 600; font-size: 14px; }
.brand img { width: 26px; height: auto; }
.side nav a { display: block; padding: 6px 10px; border-radius: 8px; text-decoration: none; font-size: 14px; color: var(--ui-ink); }
.side nav a:hover { background: var(--ui-hover); }
.side nav a.on { background: var(--ui-hover); font-weight: 600; }
.side nav hr { border: 0; border-top: 1px solid var(--ui-line); margin: 10px 6px; }
.side .theme { margin: 18px 10px 0; display: inline-flex; border: 1px solid var(--ui-line); border-radius: 8px; overflow: hidden; }
.side .theme button { font: inherit; font-size: 12px; border: 0; background: transparent; color: var(--ui-muted); padding: 5px 10px; cursor: pointer; }
.side .theme button[aria-pressed="true"] { background: var(--ui-hover); color: var(--ui-ink); font-weight: 600; }
.side .hint { margin: 6px 10px 0; font-size: 11px; color: var(--ui-muted); }
main { padding: 16px 16px 16px 0; min-width: 0; }
.panel { background: var(--ui-panel); border: 1px solid var(--ui-line); border-radius: 16px; overflow: hidden; }
section { scroll-margin-top: 16px; border-top: 1px solid var(--ui-line); padding: 36px 40px 44px; }
section:first-child { border-top: 0; padding-top: 0; }
section > h2 { font-family: var(--ui-serif); font-weight: 400; font-size: 34px; letter-spacing: -.01em; margin: 0 0 20px; line-height: 1.15; }
section:first-child > h2 { display: none; }
h3 { font-size: 15px; font-weight: 600; margin: 32px 0 6px; }
.muted { color: var(--ui-muted); font-size: 13px; margin: 0 0 10px; }
code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12.5px; background: var(--ui-code); border-radius: 5px; padding: 1px 5px; }
.cover-frame { margin: 0 -40px 32px; border-bottom: 1px solid var(--ui-line); }
.cover-frame .stage { max-width: none !important; }
.cover-frame .cover h1 { font-family: var(--font-display); }
.doc { max-width: 720px; }
.doc h2 { font-family: var(--ui-serif); font-weight: 400; font-size: 24px; margin: 36px 0 8px; }
.doc h3 { margin-top: 24px; }
.doc li { margin: 3px 0; }
.doc pre { background: var(--ui-code); border-radius: 10px; padding: 14px 16px; overflow-x: auto; }
.doc pre code { background: none; padding: 0; }
.doc blockquote { margin: 10px 0; padding: 2px 16px; border-left: 2px solid var(--ui-line); color: var(--ui-muted); }
.doc table, table.list { width: 100%; border-collapse: collapse; font-size: 13.5px; margin: 10px 0; }
.doc th, table.list > thead > tr > th, .components > thead > tr > th { text-align: left; font-weight: 500; color: var(--ui-muted); font-size: 13px; padding: 10px 12px; border-bottom: 1px solid var(--ui-line); }
.doc td, table.list > tbody > tr > td { padding: 10px 12px; border-bottom: 1px solid var(--ui-line); vertical-align: top; }
.doc.small { font-size: 13px; }
.doc.small ul { padding-left: 18px; }
table.list td.val { white-space: nowrap; font-family: ui-monospace, Menlo, monospace; font-size: 12px; }
table.list td.val span:last-child { vertical-align: middle; }
.sw { display: inline-block; width: 22px; height: 22px; border-radius: 6px; border: 1px solid rgba(0, 0, 0, .12); vertical-align: middle; margin-right: 8px; }
table.list code { white-space: nowrap; }
td.usage { color: var(--ui-muted); font-size: 13px; }
td.sample { color: var(--ui-ink); overflow-wrap: anywhere; }
.spec { display: block; color: var(--ui-ink); font-size: 12px; margin-bottom: 2px; }
.bar { display: inline-block; height: 12px; background: #A8EDD0; border-radius: 3px; vertical-align: middle; }
.corner { display: inline-block; width: 48px; height: 48px; border-top: 2px solid var(--ui-ink); border-left: 2px solid var(--ui-ink); }
.components { width: calc(100% + 80px); margin: 0 -40px; border-collapse: collapse; table-layout: fixed; }
.components > thead > tr > th:first-child, .components > tbody > tr > td:first-child { padding-left: 40px; }
.components > tbody > tr > td { border-top: 1px solid var(--ui-line); padding: 24px 20px; vertical-align: top; }
.components > tbody > .group-row > td { padding: 18px 40px 8px; font-size: 12px; font-weight: 600; text-transform: uppercase; letter-spacing: .08em; color: var(--ui-muted); background: var(--ui-bg); }
.name-cell { width: 30%; font-size: 14px; }
.name-cell b { display: block; font-weight: 600; }
.name-cell .sub { display: block; color: var(--ui-muted); font-size: 12.5px; }
.name-cell .desc { margin-top: 10px; font-size: 13px; }
.name-cell details { margin-top: 10px; }
.name-cell summary { cursor: pointer; font-size: 12.5px; color: var(--ui-muted); }
.preview-cell { padding-right: 40px !important; }
.stage { position: relative; width: 100%; overflow: hidden; border-radius: 10px; border: 1px solid var(--ui-line); }
.scaled { position: absolute; left: 0; top: 0; transform-origin: 0 0; }
.guide { pointer-events: none; }
.stage, .inline { font-family: var(--font-display); color: var(--text-primary); }
.inline { border-radius: 10px; border: 1px solid var(--ui-line); background: var(--bg-primary); overflow-x: auto; }
.tiles { list-style: none; padding: 0; margin: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 14px; }
.tiles a { display: flex; flex-direction: column; gap: 4px; text-decoration: none; font-size: 12.5px; }
.tiles .muted { margin: 0; font-size: 12px; }
.tile { display: grid; place-items: center; height: 130px; border-radius: 10px; border: 1px solid var(--ui-line); background: #FAF9F6; overflow: hidden; margin-bottom: 4px; }
.tile.dark { background: #003D30; }
.tile img { max-width: 78%; max-height: 100px; object-fit: contain; }
.pngs { display: flex; gap: 16px; }
.png { display: inline-block; margin-top: 10px; font-size: 12.5px; color: var(--ui-muted); }
.png:hover { color: var(--ui-ink); }
.tiles a:hover .tile { border-color: var(--ui-muted); }
@media (max-width: 860px) {
  .app { display: block; }
  .side { position: sticky; z-index: 5; height: auto; padding: 8px; background: var(--ui-bg); border-bottom: 1px solid var(--ui-line); display: flex; align-items: center; gap: 8px; }
  .brand { padding: 4px; } .brand span, .side .hint { display: none; }
  .side nav { display: flex; overflow-x: auto; scrollbar-width: none; }
  .side nav a { white-space: nowrap; }
  .side nav hr { display: none; }
  .side .theme { margin: 0; flex: none; }
  main { padding: 8px; }
  section { padding: 28px 18px 32px; }
  .cover-frame { margin: 0 -18px 24px; }
  .components, .components > tbody, .components > tbody > tr, .components > tbody > tr > td { display: block; width: auto; margin: 0; }
  .components > thead { display: none; }
  .components > tbody > tr > td { padding: 16px 18px !important; }
  .components .name-cell { border-top: 1px solid var(--ui-line); padding-bottom: 0 !important; }
  .components .preview-cell { border-top: 0; }
  table.list > thead { display: none; }
  table.list > tbody > tr { display: grid; grid-template-columns: 1fr 1fr; border-bottom: 1px solid var(--ui-line); padding: 6px 0; }
  table.list > tbody > tr > td { border: 0; padding: 4px 6px; }
  table.list td:first-child, table.list td.usage, table.list td.sample { grid-column: 1 / -1; }
  .doc table { display: block; overflow-x: auto; }
  .doc td { overflow-wrap: anywhere; min-width: 90px; }
  .inline > div { grid-template-columns: repeat(2, minmax(0, 1fr)) !important; padding: 12px !important; gap: 10px !important; }
  .inline figure { padding: 16px !important; height: 130px !important; gap: 12px !important; }
  .inline img { max-width: 100%; object-fit: contain; }
  .inline figure:has(img + img) img { max-width: 28%; }
}
</style>
</head>
<body>
<div class="app">
<aside class="side">
  <a class="brand" href="/"><img src="/logo.svg" alt="Dink Over Coffee"><span>Dink Over Coffee brand book</span></a>
  <nav aria-label="Sections">${nav.map(([id, t]) => id === '-' ? '<hr>' : `<a href="#${id}">${esc(t)}</a>`).join('')}</nav>
  <div class="theme" role="group" aria-label="Preview theme"><button type="button" data-t="light" aria-pressed="true">Light</button><button type="button" data-t="dark" aria-pressed="false">Dark</button></div>
  <p class="hint">Switches the site colours in the previews. Social art stays fixed.</p>
</aside>
<main><div class="panel">
${nav.filter(([id]) => id !== '-').map(([id, t]) => `<section id="${id}"><h2>${esc(t)}</h2>${sections[id]}</section>`).join('\n')}
</div></main>
</div>
<script>
  // Scale fixed-size art to its frame.
  const fit = () => document.querySelectorAll('.scaled').forEach(el => {
    el.style.transform = 'scale(' + el.parentElement.clientWidth / Number(el.dataset.w) + ')'
  })
  fit(); addEventListener('resize', fit)
  document.querySelectorAll('details').forEach(d => d.addEventListener('toggle', fit))

  // Light / dark for the previews (and the viewer with them).
  const btns = document.querySelectorAll('.theme button')
  const setTheme = (t) => {
    document.documentElement.dataset.theme = t
    document.documentElement.classList.toggle('ui-dark', t === 'dark')
    btns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.t === t)))
  }
  btns.forEach(b => b.addEventListener('click', () => setTheme(b.dataset.t)))

  // Highlight the section in view.
  const links = new Map([...document.querySelectorAll('.side nav a')].map(a => [a.hash.slice(1), a]))
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { links.forEach(a => a.classList.remove('on')); links.get(e.target.id)?.classList.add('on') }
  }), { rootMargin: '-20% 0px -70% 0px' })
  document.querySelectorAll('main section').forEach(s => io.observe(s))
</script>
</body>
</html>
`

writeFileSync(out, page)
console.log(`brand book: ${pieces.length} components, ${tokens.color.tokens.length} colours → ${out}`)
