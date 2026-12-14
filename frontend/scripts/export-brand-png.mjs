// Exports the social templates in docs/brand/templates as full-size PNGs into
// frontend/public/brand/social/, for the brand book's download links.
// Needs Playwright with Chromium (npx playwright install chromium) and the
// network for Google Fonts. Run after changing a template: npm run brand:png
import { readFileSync, readdirSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'

const require = createRequire(import.meta.url)
const { chromium } = require('playwright')

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const src = join(root, 'docs', 'brand')
const pub = join(root, 'frontend', 'public')
const out = join(pub, 'brand', 'social')
const skip = new Set(['Logo', 'ColourCombinations', 'Motifs', 'Buttons', 'Cards', 'Chips', 'ProfileAvatar', 'HighlightCovers'])

const css = readFileSync(join(src, 'brand.css'), 'utf8')
const fileUrl = (p) => pathToFileURL(join(pub, p)).href
mkdirSync(out, { recursive: true })
const tmp = join(tmpdir(), `brand-png-${process.pid}.html`)

const browser = await chromium.launch()
const page = await browser.newPage({ deviceScaleFactor: 1 })
for (const f of readdirSync(join(src, 'templates')).filter(f => f.endsWith('.html')).sort()) {
  const name = f.slice(0, -5)
  if (skip.has(name)) continue
  const raw = readFileSync(join(src, 'templates', f), 'utf8')
  const meta = raw.split('\n', 1)[0]
  const w = Number(meta.match(/width=(\d+)/)?.[1]); const h = Number(meta.match(/height=(\d+)/)?.[1])
  if (!w || !h) continue
  // Site-absolute image paths point at the files in frontend/public.
  const body = raw.slice(meta.length + 1).replace(/(src|href)="\/(?!\/)([^"]+)"/g, (_, a, p) => `${a}="${fileUrl(p)}"`)
  writeFileSync(tmp, `<!DOCTYPE html><html data-theme="light"><head><meta charset="utf-8"><style>${css} body{margin:0;background:none} .guide{visibility:hidden}</style></head><body>${body}</body></html>`)
  await page.setViewportSize({ width: w, height: h })
  await page.goto(pathToFileURL(tmp).href)
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(300)
  // A set of slides (several .art canvases side by side) exports one PNG per slide.
  const slides = await page.$$('body > div:first-child > .art')
  if (slides.length > 1) {
    for (const [i, el] of slides.entries()) {
      await el.screenshot({ path: join(out, `${name}-${i + 1}.png`) })
      console.log(`${name}-${i + 1}.png`)
    }
    continue
  }
  await page.screenshot({ path: join(out, `${name}.png`), clip: { x: 0, y: 0, width: w, height: h } })
  console.log(`${name}.png  ${w} × ${h}`)
}
await browser.close()
rmSync(tmp, { force: true })
