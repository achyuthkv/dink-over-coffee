// Draws a 1080×1350 (4:5) results card for the DUPR ladder on a canvas, in
// the brand's light palette, so it looks the same whatever theme the phone
// is in. Returns a PNG Blob.

export const C = {
  cream: '#F3EEDF',
  surface: '#FBF8EF',
  surfaceAlt: '#EFE9D8',
  forest: '#003D30',
  green: '#00805F',
  mint: '#A8EDD0',
  lime: '#DDF870',
  muted: '#3C5A50',
  border: '#CED3BE',
  coffee: '#7A4B2A',
  error: '#C0342A',
  onBlockMuted: '#C9E9DC',
}

const W = 1080
const H = 1350
const PAD = 56

export function font(weight, size, family = 'Lexend') {
  return `${weight} ${size}px ${family}, system-ui, sans-serif`
}

// Shrinks text until it fits, then ellipsises as a last resort.
export function fit(ctx, text, maxWidth, weight, size, min = Math.round(size * 0.6), family) {
  let s = size
  ctx.font = font(weight, s, family)
  while (ctx.measureText(text).width > maxWidth && s > min) {
    s -= 2
    ctx.font = font(weight, s, family)
  }
  if (ctx.measureText(text).width <= maxWidth) return text
  let t = text
  while (t.length > 1 && ctx.measureText(t + '…').width > maxWidth) t = t.slice(0, -1)
  return t + '…'
}

export function roundRect(ctx, x, y, w, h, r, fill, stroke) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
  if (fill) { ctx.fillStyle = fill; ctx.fill() }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 3; ctx.stroke() }
}

export function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image()
    // Photos come from Supabase Storage: ask for CORS so the canvas can
    // still be exported after drawing them.
    if (/^https?:/.test(src)) img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

export async function ensureFonts() {
  if (!document.fonts?.load) return
  try {
    await Promise.all([
      document.fonts.load(font(900, 64)), document.fonts.load(font(800, 40)),
      document.fonts.load(font(600, 30)), document.fonts.load(font(700, 48, 'Caveat')),
    ])
  } catch { /* system fonts are fine */ }
}

const signed = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0')

/**
 * @param {object} o
 * @param {{name:string, event_date?:string, venue?:string}} o.event
 * @param {Array} o.rows  computeLadderStandings output
 * @param {boolean} o.final
 * @param {string} o.dateLabel  e.g. "Sun 13 Dec"
 * @param {string} [o.progress] e.g. "After round 4 of 8"
 */
export async function renderLadderCard({ event, rows, final, dateLabel, progress }) {
  await ensureFonts()
  const logo = await loadImage('/logo-outline.svg')
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  ctx.textBaseline = 'alphabetic'

  ctx.fillStyle = C.cream
  ctx.fillRect(0, 0, W, H)

  // ── Header block with faint court lines ──────────────────────────────
  const hx = PAD, hy = PAD, hw = W - PAD * 2, hh = 330
  roundRect(ctx, hx, hy, hw, hh, 44, C.forest)
  ctx.save()
  ctx.beginPath(); ctx.roundRect(hx, hy, hw, hh, 44); ctx.clip()
  ctx.globalAlpha = 0.22
  ctx.strokeStyle = C.mint; ctx.lineWidth = 3
  const cx = hx + hw * 0.52, cy = hy + 24, cw = hw * 0.62, ch = hh - 48
  ctx.strokeRect(cx, cy, cw, ch)
  ctx.beginPath()
  ctx.moveTo(cx + cw * 0.34, cy); ctx.lineTo(cx + cw * 0.34, cy + ch)
  ctx.moveTo(cx + cw * 0.66, cy); ctx.lineTo(cx + cw * 0.66, cy + ch)
  ctx.moveTo(cx, cy + ch / 2); ctx.lineTo(cx + cw * 0.34, cy + ch / 2)
  ctx.moveTo(cx + cw * 0.66, cy + ch / 2); ctx.lineTo(cx + cw, cy + ch / 2)
  ctx.stroke()
  ctx.globalAlpha = 0.5
  ctx.setLineDash([10, 10]); ctx.strokeStyle = C.lime; ctx.lineWidth = 4
  ctx.beginPath(); ctx.moveTo(cx + cw / 2, hy); ctx.lineTo(cx + cw / 2, hy + hh); ctx.stroke()
  ctx.restore()

  // Logo + wordmark
  const lx = hx + 44, ly = hy + 40
  if (logo) ctx.drawImage(logo, lx, ly, 74, 57)
  ctx.fillStyle = C.cream
  ctx.font = font(800, 26)
  ctx.fillText('DINK OVER COFFEE', lx + (logo ? 92 : 0), ly + 40)

  // Status pill (top right)
  const pill = final ? 'FINAL' : 'LIVE'
  ctx.font = font(800, 24)
  const pw = ctx.measureText(pill).width + 52
  roundRect(ctx, hx + hw - 44 - pw, ly + 6, pw, 48, 24, C.lime)
  ctx.fillStyle = C.forest
  ctx.fillText(pill, hx + hw - 44 - pw + 26, ly + 39)

  // Hand note
  ctx.save()
  ctx.translate(lx, hy + 160); ctx.rotate(-0.04)
  ctx.fillStyle = C.lime
  ctx.font = font(700, 50, 'Caveat')
  ctx.fillText(final ? 'that’s a wrap!' : 'leading so far…', 0, 0)
  ctx.restore()

  // Event name
  ctx.fillStyle = C.cream
  const title = fit(ctx, event.name.toUpperCase(), hw - 88, 900, 72, 40)
  ctx.fillText(title, lx, hy + 240)

  // Meta
  ctx.fillStyle = C.onBlockMuted
  const meta = [dateLabel, event.venue, final ? 'DUPR ladder' : progress].filter(Boolean).join(' · ')
  ctx.fillText(fit(ctx, meta, hw - 88, 600, 30, 22), lx, hy + 290)

  // ── Podium ───────────────────────────────────────────────────────────
  const top = rows.filter(r => r.played > 0).slice(0, 3)
  let y = hy + hh + 56
  if (top.length) {
    const gap = 20
    const colW = (W - PAD * 2 - gap * 2) / 3
    const base = y + 236
    const slots = [
      { r: top[1], i: 1, h: 196, bg: C.mint, fg: C.forest, sub: C.green },
      { r: top[0], i: 0, h: 236, bg: C.forest, fg: C.cream, sub: C.lime },
      { r: top[2], i: 2, h: 172, bg: C.surfaceAlt, fg: C.forest, sub: C.muted },
    ]
    slots.forEach((s, k) => {
      if (!s.r) return
      const x = PAD + k * (colW + gap)
      const top_ = base - s.h
      roundRect(ctx, x, top_, colW, s.h, 32, s.bg)
      ctx.textAlign = 'center'
      const mid = x + colW / 2
      ctx.fillStyle = s.sub
      ctx.font = font(900, s.i === 0 ? 30 : 26)
      ctx.fillText(['1ST', '2ND', '3RD'][s.r.rank - 1] || `#${s.r.rank}`, mid, top_ + 54)
      if (s.i === 0) {
        ctx.font = font(900, 40)
        ctx.fillText('♛', mid, top_ - 14)
      }
      ctx.fillStyle = s.fg
      const nm = fit(ctx, s.r.name, colW - 32, 800, s.i === 0 ? 44 : 36, 24)
      ctx.fillText(nm, mid, top_ + (s.i === 0 ? 120 : 106))
      ctx.fillStyle = s.sub
      ctx.font = font(700, 26)
      ctx.fillText(`${s.r.won}–${s.r.lost} · ${signed(s.r.pd)}`, mid, top_ + (s.i === 0 ? 168 : 150))
      ctx.textAlign = 'left'
    })
    y = base + 28
  }

  // ── Points table ─────────────────────────────────────────────────────
  const tx = PAD, tw = W - PAD * 2
  const footerH = 80
  const headH = 60
  const rowH = 46
  const avail = H - PAD - footerH - y - headH - 16
  const maxRows = Math.max(3, Math.floor(avail / rowH))
  const shown = rows.slice(0, maxRows)
  const more = rows.length - shown.length
  const th = headH + shown.length * rowH + (more > 0 ? 44 : 0) + 16
  roundRect(ctx, tx, y, tw, th, 32, C.surface, C.border)

  const col = { rank: tx + 36, name: tx + 96, p: tx + tw - 330, w: tx + tw - 250, l: tx + tw - 170, pd: tx + tw - 40 }
  ctx.fillStyle = C.muted
  ctx.font = font(800, 20)
  ctx.fillText('#', col.rank, y + 40)
  ctx.fillText('PLAYER', col.name, y + 40)
  ctx.textAlign = 'center'
  ctx.fillText('P', col.p, y + 40); ctx.fillText('W', col.w, y + 40); ctx.fillText('L', col.l, y + 40)
  ctx.textAlign = 'right'
  ctx.fillText('+/−', col.pd, y + 40)
  ctx.textAlign = 'left'

  shown.forEach((r, k) => {
    const ry = y + headH + k * rowH
    ctx.strokeStyle = C.border; ctx.lineWidth = 2
    ctx.beginPath(); ctx.moveTo(tx + 24, ry); ctx.lineTo(tx + tw - 24, ry); ctx.stroke()
    const base = ry + 32
    ctx.fillStyle = C.forest
    ctx.font = font(700, 26)
    ctx.fillText(String(r.rank), col.rank, base)
    ctx.fillText(fit(ctx, r.name, col.p - col.name - 40, 700, 28, 20), col.name, base)
    ctx.textAlign = 'center'
    ctx.font = font(600, 26); ctx.fillStyle = C.muted
    ctx.fillText(String(r.played), col.p, base)
    ctx.font = font(900, 28); ctx.fillStyle = C.forest
    ctx.fillText(String(r.won), col.w, base)
    ctx.font = font(600, 26); ctx.fillStyle = C.muted
    ctx.fillText(String(r.lost), col.l, base)
    ctx.textAlign = 'right'
    ctx.font = font(800, 26)
    ctx.fillStyle = r.pd > 0 ? C.green : r.pd < 0 ? C.error : C.muted
    ctx.fillText(signed(r.pd), col.pd, base)
    ctx.textAlign = 'left'
  })
  if (more > 0) {
    ctx.fillStyle = C.muted
    ctx.font = font(600, 22)
    ctx.textAlign = 'center'
    ctx.fillText(`+ ${more} more on the full table`, tx + tw / 2, y + headH + shown.length * rowH + 34)
    ctx.textAlign = 'left'
  }

  // ── Footer ───────────────────────────────────────────────────────────
  const fy = H - PAD - 20
  ctx.fillStyle = C.forest
  ctx.font = font(800, 30)
  ctx.fillText('dinkovercoffee.com/live', PAD + 8, fy)
  ctx.textAlign = 'right'
  ctx.fillStyle = C.muted
  ctx.font = font(600, 22)
  ctx.fillText('King / queen of the court · rotating partners', W - PAD - 8, fy)
  ctx.textAlign = 'left'

  return new Promise((resolve, reject) => canvas.toBlob(b => (b ? resolve(b) : reject(new Error('Could not make the image'))), 'image/png'))
}
