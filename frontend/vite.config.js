import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Link previews (WhatsApp, Instagram, X) read the HTML without running JS,
// so /live gets its own copy of index.html with its own title and card.
// vercel.json rewrites /live to it.
const LIVE_META = {
  title: 'Live scores · DUPR ladder | Dink Over Coffee',
  description: 'King / queen of the court, live: fixtures, results and the points table from tonight’s Dink Over Coffee DUPR ladder.',
  url: 'https://www.dinkovercoffee.com/live',
  image: 'https://www.dinkovercoffee.com/og-live.jpg?v=1',
  alt: 'Every score, live — a Dink Over Coffee scoreboard showing Court 1, 11–8'
}

function livePage() {
  let outDir
  return {
    name: 'live-page-meta',
    apply: 'build',
    configResolved(c) { outDir = resolve(c.root, c.build.outDir) },
    closeBundle() {
      const m = LIVE_META
      const swaps = [
        [/<title>[^<]*<\/title>/, `<title>${m.title}</title>`],
        [/(<meta name="description" content=")[^"]*/, `$1${m.description}`],
        [/(<link rel="canonical" href=")[^"]*/, `$1${m.url}`],
        [/(<meta property="og:title" content=")[^"]*/, `$1${m.title}`],
        [/(<meta property="og:description" content=")[^"]*/, `$1${m.description}`],
        [/(<meta property="og:url" content=")[^"]*/, `$1${m.url}`],
        [/(<meta property="og:image" content=")[^"]*/, `$1${m.image}`],
        [/(<meta property="og:image:alt" content=")[^"]*/, `$1${m.alt}`],
        [/(<meta name="twitter:title" content=")[^"]*/, `$1${m.title}`],
        [/(<meta name="twitter:description" content=")[^"]*/, `$1${m.description}`],
        [/(<meta name="twitter:image" content=")[^"]*/, `$1${m.image}`]
      ]
      let html = readFileSync(resolve(outDir, 'index.html'), 'utf8')
      for (const [re, to] of swaps) {
        if (!re.test(html)) throw new Error(`live-page-meta: ${re} not found in index.html`)
        html = html.replace(re, to)
      }
      writeFileSync(resolve(outDir, 'live.html'), html)
    }
  }
}

export default defineConfig({
  plugins: [react(), livePage()],
  build: { outDir: 'dist' },
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true
      }
    }
  }
})
