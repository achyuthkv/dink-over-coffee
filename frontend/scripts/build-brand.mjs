// Builds the public brand book page (frontend/public/brand/index.html) from
// the sources in docs/brand/. Run `npm run brand` after editing any of them
// and commit the output; the page is a plain static file, not part of the app.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { marked } from 'marked'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const src = join(root, 'docs', 'brand')
const out = join(root, 'frontend', 'public', 'brand', 'index.html')

const read = (...p) => readFileSync(join(src, ...p), 'utf8')
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')
// Markdown sections start with "# Title"; the page supplies its own h2.
const body = (md) => marked.parse(md.replace(/^# .*\n+/, ''))

const tokens = JSON.parse(read('tokens.json'))

// ── Templates and interface pieces ──────────────────────────────────────
const order = ['Logo', 'ColourCombinations', 'Motifs', 'ResultsPost', 'FameStory', 'SessionPost', 'SessionStory', 'QuotePost', 'WhatsAppBanner', 'OgCard', 'ProfileAvatar', 'HighlightCovers', 'Buttons', 'Cards', 'Chips']
const names = readdirSync(join(src, 'templates')).filter(f => f.endsWith('.html')).map(f => f.slice(0, -5))
const pieces = [...order.filter(n => names.includes(n)), ...names.filter(n => !order.includes(n))].map(name => {
  const html = read('templates', `${name}.html`)
  const meta = html.split('\n', 1)[0]
  const attr = (k) => (meta.match(new RegExp(`${k}="([^"]+)"`)) || [])[1]
  const num = (k) => Number((meta.match(new RegExp(`${k}=(\\d+)`)) || [])[1]) || null
  return { name, group: attr('group'), title: attr('title'), width: num('width'), height: num('height'), html: html.slice(meta.length + 1), notes: read('templates', `${name}.md`) }
})

const piece = (p) => {
  const stage = p.width
    ? `<div class="stage" style="aspect-ratio:${p.width}/${p.height};max-width:${p.height > p.width ? 420 : 720}px"><div class="scaled" data-w="${p.width}" style="width:${p.width}px;height:${p.height}px">${p.html}</div></div>`
    : `<div class="inline">${p.html}</div>`
  return `<article class="piece" id="${slug(p.name)}">
  <header><h3>${esc(p.name.replace(/([a-z])([A-Z])/g, '$1 $2'))}</h3><p>${esc(p.title)}</p></header>
  ${stage}
  <div class="notes">${body(p.notes)}</div>
</article>`
}
const group = (g) => pieces.filter(p => p.group === g).map(piece).join('\n')

// ── Colours ─────────────────────────────────────────────────────────────
const swatch = (t) => {
  const { light, dark } = t.value
  return `<li class="sw"><span class="chip" style="background:${light}"></span>${dark !== light ? `<span class="chip" style="background:${dark}"></span>` : ''}
  <div><code>${esc(t.name)}</code><span class="hex">${esc(light)}${dark !== light ? ` / ${esc(dark)}` : ''}</span><p>${esc(t.usage || '')}</p></div></li>`
}
const colourGroups = [
  ['Fixed brand art (social, print, logo)', (n) => n.startsWith('art-') || n.startsWith('logo-')],
  ['Brand surfaces', (n) => ['lime', 'on-lime', 'mint', 'on-mint', 'block', 'on-block', 'on-block-muted', 'coffee', 'header', 'strip'].includes(n)],
  ['Text and backgrounds', (n) => n.startsWith('text-') || n.startsWith('bg-')],
  ['Interactive and borders', (n) => n.startsWith('interactive') || n.startsWith('border')],
  ['Status and skill', (n) => /^(success|warning|error|info|skill)/.test(n)],
  ['Green scale', (n) => n.startsWith('brand-')]
]
const colours = colourGroups.map(([title, test]) => `<h3>${esc(title)}</h3><ul class="swatches">${tokens.color.tokens.filter(t => test(t.name)).map(swatch).join('')}</ul>`).join('\n')

// ── Type ────────────────────────────────────────────────────────────────
const type = tokens.type.groups.map(g => `<h3>${esc(g.name)}</h3>` + g.styles.map(s => {
  const fam = s.family || g.family
  const size = parseInt(s.fontSize, 10)
  const shown = Math.min(size, 64)
  return `<div class="spec"><div class="spec-sample" style="font-family:var(--font-${fam});font-size:${shown}px;font-weight:${s.fontWeight};line-height:${s.lineHeight};${s.letterSpacing ? `letter-spacing:${s.letterSpacing};` : ''}${/display-xl|eyebrow|button|text-2xs/.test(s.name) ? 'text-transform:uppercase;' : ''}">${esc(s.sample || s.name)}</div>
  <div class="spec-meta"><code>${esc(s.name)}</code> ${esc(fam === 'hand' ? 'Caveat' : 'Lexend')} ${s.fontWeight} · ${esc(s.fontSize)}${shown < size ? ` (shown at ${shown}px)` : ''} · ${esc(String(s.lineHeight))}<p>${esc(s.usage || '')}</p></div></div>`
}).join('')).join('\n')

const scale = (fam) => tokens[fam].tokens.map(t => `<tr><td><code>${esc(t.name)}</code></td><td>${esc(String(t.value))}</td><td>${esc(t.usage || '')}</td></tr>`).join('')

// ── Downloads ───────────────────────────────────────────────────────────
const dl = [
  ['/logo-full.svg', 'Full logo', 'For cream, mint, lime and white grounds'],
  ['/logo-outline-full.svg', 'Full logo, outline', 'For forest, dark mode and photos'],
  ['/logo.svg', 'Mark', 'Light grounds, avatars, stickers'],
  ['/logo-outline.svg', 'Mark, outline', 'Dark grounds'],
  ['/brand/diamond-lime.svg', 'Diamond, lime', 'Separators and bullets'],
  ['/brand/diamond-forest.svg', 'Diamond, forest', 'Separators on light grounds'],
  ['/brand/spin-badge.svg', 'Spin badge', 'Merch tags, stickers'],
  ['/brand/court-lines-wide.svg', 'Court lines, wide', 'Crop, never stretch'],
  ['/brand/court-lines-tall.svg', 'Court lines, tall', 'Stories and posters'],
  ['/session-photo.jpg', 'Session photo', '1600 × 900'],
  ['/photos/crew-rooftop.jpg', 'Crew on the rooftop', '1400 × 1400'],
  ['/og-image.jpg', 'Link preview', '1200 × 630']
]
const downloads = dl.map(([href, name, note]) => `<li><a class="dl" href="${href}" download><span class="thumb ${/outline/.test(href) ? 'dark' : ''}"><img src="${href}" alt="" loading="lazy"></span><b>${esc(name)}</b><span>${esc(note)}</span></a></li>`).join('')

const sections = [
  ['overview', 'Overview', body(read('README.md'))],
  ['colour', 'Colour', colours],
  ['type', 'Typography', type],
  ['space', 'Spacing and corners', `<table><thead><tr><th>Token</th><th>Value</th><th>Use</th></tr></thead><tbody>${scale('spacing')}${scale('radius')}${scale('borderWidth')}</tbody></table>`],
  ['brand', 'Logo and motifs', group('Brand')],
  ['templates', 'Templates', group('Templates')],
  ['social', 'Social media', body(read('social-media.md'))],
  ['copy', 'Copy bank', body(read('copy-bank.md'))],
  ['interface', 'Interface pieces', group('Interface')],
  ['downloads', 'Downloads', `<ul class="downloads">${downloads}</ul>`]
]

const page = `<!DOCTYPE html>
<!-- Generated by frontend/scripts/build-brand.mjs from docs/brand/. Do not edit by hand. -->
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Brand book · Dink Over Coffee</title>
<meta name="description" content="Colours, logos, type, templates and copy for Dink Over Coffee.">
<meta name="robots" content="noindex">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<style>
${read('brand.css')}
/* Page layout */
html { scroll-behavior: smooth; }
body { line-height: 1.7; font-size: 15px; }
.top { position: sticky; top: 0; z-index: 10; background: var(--header); color: var(--on-lime); border-bottom: 1.5px solid var(--border); }
[data-theme="dark"] .top { color: var(--text-primary); }
.top-in { max-width: 1180px; margin: 0 auto; padding: 10px 20px; display: flex; align-items: center; gap: 16px; }
.top img { height: 34px; }
.top b { font-weight: 900; letter-spacing: -.01em; white-space: nowrap; }
.top nav { display: flex; gap: 4px; overflow-x: auto; scrollbar-width: none; margin-left: auto; }
.top nav a { color: inherit; text-decoration: none; font-size: 13px; font-weight: 700; padding: 6px 10px; border-radius: 9999px; white-space: nowrap; }
.top nav a:hover { background: rgba(0, 61, 48, .1); }
main { max-width: 1180px; margin: 0 auto; padding: 24px 20px 80px; }
.hero { border-radius: 36px; background: var(--block); color: var(--on-block); box-shadow: var(--block-edge); padding: 48px 40px; margin-bottom: 48px; position: relative; overflow: hidden; isolation: isolate; }
.hero h1 { margin: 0; font-size: clamp(2.5rem, 6vw, 4.5rem); font-weight: 900; line-height: .95; letter-spacing: -.02em; text-transform: uppercase; }
.hero p { margin: 16px 0 0; color: var(--on-block-muted); max-width: 560px; }
.hero .hand { color: var(--lime); font-size: 30px; transform: rotate(-3deg); display: inline-block; margin-bottom: 12px; }
section { scroll-margin-top: 80px; margin-top: 72px; }
section > h2 { font-size: clamp(1.75rem, 3vw, 2.5rem); font-weight: 900; letter-spacing: -.01em; margin: 0 0 20px; line-height: 1.05; }
h3 { font-size: 20px; font-weight: 800; margin: 32px 0 12px; }
.prose { max-width: 760px; }
.prose h2 { font-size: 24px; font-weight: 800; margin: 40px 0 8px; }
.prose h3 { font-size: 18px; }
.prose li { margin: 4px 0; }
code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: .86em; background: var(--bg-surface-alt); border-radius: 6px; padding: 1px 6px; }
pre { background: var(--bg-surface); border: 1.5px solid var(--border); border-radius: 20px; padding: 16px 20px; overflow-x: auto; }
pre code { background: none; padding: 0; font-size: 14px; }
blockquote { margin: 12px 0; padding: 14px 20px; border-radius: 20px; background: var(--bg-surface); border: 1.5px solid var(--border); }
blockquote p { margin: 0; }
table { width: 100%; border-collapse: collapse; font-size: 14px; margin: 12px 0; }
th { text-align: left; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: .12em; color: var(--text-muted); padding: 8px 10px; }
td { padding: 9px 10px; border-top: 1.5px solid var(--border-subtle); vertical-align: top; }
a { color: var(--text-primary); }
.swatches { list-style: none; padding: 0; margin: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 12px; }
.sw { display: flex; gap: 12px; align-items: flex-start; background: var(--bg-surface); border: 1.5px solid var(--border); border-radius: 20px; padding: 12px; }
.sw .chip { flex: none; width: 44px; height: 44px; border-radius: 14px; border: 1.5px solid var(--border); }
.sw .chip + .chip { margin-left: -20px; }
.sw div { min-width: 0; }
.sw .hex { display: block; font-size: 12px; font-weight: 600; color: var(--text-muted); }
.sw p { margin: 4px 0 0; font-size: 12px; line-height: 1.5; color: var(--text-muted); }
.spec { display: grid; grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr); gap: 20px; padding: 18px 0; border-top: 1.5px solid var(--border-subtle); align-items: center; }
.spec-sample { overflow-wrap: anywhere; }
.spec-meta { font-size: 13px; color: var(--text-muted); }
.spec-meta p { margin: 4px 0 0; }
.piece { display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr); gap: 28px; padding: 28px 0; border-top: 1.5px solid var(--border-subtle); }
.piece > header { grid-column: 1 / -1; }
.piece > header h3 { margin: 0; }
.piece > header p { margin: 2px 0 0; color: var(--text-muted); font-size: 14px; }
.stage { position: relative; width: 100%; overflow: hidden; border-radius: 20px; border: 1.5px solid var(--border); }
.scaled { position: absolute; left: 0; top: 0; transform-origin: 0 0; }
.inline { border-radius: 20px; border: 1.5px solid var(--border); background: var(--bg-primary); overflow-x: auto; }
.notes { font-size: 14px; }
.notes p:first-child { margin-top: 0; }
.downloads { list-style: none; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 14px; }
.dl { display: flex; flex-direction: column; gap: 2px; text-decoration: none; color: var(--text-primary); background: var(--bg-surface); border: 1.5px solid var(--border); border-radius: 20px; padding: 12px; font-size: 13px; }
.dl span:last-child { color: var(--text-muted); }
.dl:hover { border-color: var(--border-strong); }
.thumb { display: grid; place-items: center; height: 110px; border-radius: 14px; background: #F3EEDF; margin-bottom: 8px; overflow: hidden; }
.thumb.dark { background: #003D30; }
.thumb img { max-width: 80%; max-height: 80%; object-fit: contain; }
footer.foot { margin-top: 80px; color: var(--text-muted); font-size: 13px; }
@media (max-width: 760px) {
  .piece, .spec { grid-template-columns: 1fr; }
  .top b { display: none; }
  .hero { padding: 36px 24px; }
  .inline > div { grid-template-columns: repeat(2, minmax(0, 1fr)) !important; padding: 12px !important; gap: 10px !important; }
  .inline figure { padding: 16px !important; height: 130px !important; gap: 12px !important; }
  .inline img { max-width: 100%; object-fit: contain; }
  .inline figure:has(img + img) img { max-width: 28%; }
}
</style>
<script>
  // Follow the device theme, like the site.
  const mq = matchMedia('(prefers-color-scheme: dark)')
  const set = () => document.documentElement.dataset.theme = mq.matches ? 'dark' : 'light'
  set(); mq.addEventListener('change', set)
</script>
</head>
<body>
<div class="top"><div class="top-in">
  <a href="/" aria-label="Dink Over Coffee home"><picture><source srcset="/logo-outline.svg" media="(prefers-color-scheme: dark)"><img src="/logo.svg" alt=""></picture></a>
  <b>Brand book</b>
  <nav aria-label="Sections">${sections.map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('')}</nav>
</div></div>
<main>
<div class="hero on-block">
  <span class="hand">show up solo, leave with a crew</span>
  <h1>Dink Over Coffee<br>brand book</h1>
  <p>Colours, logos, type, templates and copy for anything we put out: the site, Instagram, WhatsApp and print.</p>
</div>
${sections.map(([id, t, html]) => `<section id="${id}"><h2>${esc(t)}</h2>${['overview', 'social', 'copy'].includes(id) ? `<div class="prose">${html}</div>` : html}</section>`).join('\n')}
<footer class="foot">Source: <code>docs/brand/</code> in the repository. Questions: <a href="mailto:connect@dinkovercoffee.com">connect@dinkovercoffee.com</a></footer>
</main>
<script>
  // Scale the fixed-size templates to their frames.
  const fit = () => document.querySelectorAll('.scaled').forEach(el => {
    el.style.transform = 'scale(' + el.parentElement.clientWidth / Number(el.dataset.w) + ')'
  })
  fit(); addEventListener('resize', fit)
</script>
</body>
</html>
`

writeFileSync(out, page)
console.log(`brand book: ${pieces.length} pieces, ${tokens.color.tokens.length} colours → ${out}`)
