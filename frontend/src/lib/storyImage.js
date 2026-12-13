// Draws a 1080×1920 Instagram story for one week's DUPR ladder winners, in
// the brand's palette, with an optional photo from the player's own phone.
// The photo is only drawn onto the canvas: it never leaves the device.
// Key content stays out of the top ~230px and bottom ~260px, where Instagram
// puts its own bars. Returns a PNG Blob.

import { C, font, fit, roundRect, loadImage, ensureFonts } from './shareImage.js'

const W = 1080
const H = 1920
const X = 72
const IW = W - X * 2

const ORD = ['1ST', '2ND', '3RD']
const signed = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0')

function courtLines(ctx, x, y, w, h, color, alpha) {
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.strokeStyle = color
  ctx.lineWidth = 4
  ctx.strokeRect(x, y, w, h)
  ctx.beginPath()
  ctx.moveTo(x, y + h * 0.34); ctx.lineTo(x + w, y + h * 0.34)
  ctx.moveTo(x, y + h * 0.66); ctx.lineTo(x + w, y + h * 0.66)
  ctx.moveTo(x + w / 2, y); ctx.lineTo(x + w / 2, y + h * 0.34)
  ctx.moveTo(x + w / 2, y + h * 0.66); ctx.lineTo(x + w / 2, y + h)
  ctx.stroke()
  ctx.setLineDash([14, 14])
  ctx.beginPath(); ctx.moveTo(x, y + h / 2); ctx.lineTo(x + w, y + h / 2); ctx.stroke()
  ctx.restore()
}

// Fills the box with the photo, cropping the overflow. `focusY` (0–1) picks
// which part of a tall photo stays in view; faces sit near the top third.
function drawCover(ctx, img, x, y, w, h, focusY = 0.35) {
  const s = Math.max(w / img.width, h / img.height)
  const sw = w / s, sh = h / s
  const sx = (img.width - sw) / 2
  const sy = Math.min(Math.max(0, (img.height - sh) * focusY), img.height - sh)
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h)
}

/**
 * @param {object} o
 * @param {{name:string, venue?:string}} o.event
 * @param {Array} o.podium  podiumFor() output: rows with name, rank, won, lost, pd
 * @param {string} o.dateLabel  e.g. "Sun 13 Dec"
 * @param {string} [o.photoUrl]  object URL of a photo picked on this device
 * @param {number} [o.focusY]  0 (top) to 1 (bottom): which part of the photo to keep
 */
export async function renderStoryCard({ event, podium, dateLabel, photoUrl, focusY }) {
  await ensureFonts()
  const [logo, photo] = await Promise.all([loadImage('/logo-outline.svg'), photoUrl ? loadImage(photoUrl) : null])
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  ctx.textBaseline = 'alphabetic'

  // Background: deep green with a faint court
  ctx.fillStyle = C.forest
  ctx.fillRect(0, 0, W, H)
  courtLines(ctx, 40, 40, W - 80, H - 80, C.mint, 0.08)

  // Header
  const hy = 250
  if (logo) ctx.drawImage(logo, X, hy - 48, 74, 57)
  ctx.fillStyle = C.cream
  ctx.font = font(800, 28)
  ctx.fillText('DINK OVER COFFEE', X + (logo ? 92 : 0), hy)
  const pill = 'WALL OF FAME'
  ctx.font = font(800, 24)
  const pw = ctx.measureText(pill).width + 52
  roundRect(ctx, W - X - pw, hy - 40, pw, 52, 26, C.lime)
  ctx.fillStyle = C.forest
  ctx.fillText(pill, W - X - pw + 26, hy - 5)

  // Photo panel (or a court drawing when there's no photo)
  const py = hy + 50, ph = 780
  ctx.save()
  ctx.beginPath(); ctx.roundRect(X, py, IW, ph, 48); ctx.clip()
  if (photo) {
    drawCover(ctx, photo, X, py, IW, ph, focusY ?? 0.35)
  } else {
    ctx.fillStyle = C.green
    ctx.fillRect(X, py, IW, ph)
    courtLines(ctx, X + 90, py + 70, IW - 180, ph - 140, C.mint, 0.45)
    ctx.fillStyle = C.lime
    ctx.textAlign = 'center'
    ctx.font = font(900, 260)
    ctx.fillText('♛', W / 2, py + ph / 2 + 90)
    ctx.textAlign = 'left'
  }
  ctx.restore()

  // Sticker on the panel's corner
  ctx.save()
  ctx.translate(W - X - 96, py + ph - 40)
  ctx.rotate(-0.12)
  ctx.beginPath(); ctx.arc(0, 0, 104, 0, Math.PI * 2); ctx.fillStyle = C.lime; ctx.fill()
  ctx.lineWidth = 6; ctx.strokeStyle = C.forest; ctx.stroke()
  ctx.fillStyle = C.forest
  ctx.textAlign = 'center'
  ctx.font = font(700, 40, 'Caveat')
  ctx.fillText('this week’s', 0, -18)
  ctx.font = font(900, 44)
  ctx.fillText('CHAMP', 0, 32)
  ctx.textAlign = 'left'
  ctx.restore()

  // Champion(s)
  const champs = podium.filter(r => r.rank === 1)
  const rest = podium.filter(r => r.rank > 1).slice(0, 2)
  let y = py + ph + 110
  ctx.save()
  ctx.translate(X, y); ctx.rotate(-0.03)
  ctx.fillStyle = C.lime
  ctx.font = font(700, 58, 'Caveat')
  ctx.fillText(champs.length > 1 ? 'joint kings / queens of the court' : 'king / queen of the court', 0, 0)
  ctx.restore()

  y += 116
  ctx.fillStyle = C.cream
  const champName = champs.map(r => r.name).join(' & ')
  ctx.fillText(fit(ctx, champName.toUpperCase(), IW, 900, 112, 56), X, y)

  const top = champs[0]
  if (top) {
    y += 66
    ctx.fillStyle = C.mint
    ctx.font = font(600, 38)
    ctx.fillText(`${top.won} wins · ${top.lost} ${top.lost === 1 ? 'loss' : 'losses'} · ${signed(top.pd)} points`, X, y)
  }

  // 2nd and 3rd
  if (rest.length) {
    y += 50
    const gap = 20
    const cw = (IW - gap) / 2
    rest.forEach((r, i) => {
      const cx = X + i * (cw + gap)
      roundRect(ctx, cx, y, cw, 124, 32, i === 0 ? C.mint : C.surfaceAlt)
      ctx.fillStyle = C.green
      ctx.font = font(900, 22)
      ctx.fillText(ORD[r.rank - 1] || `#${r.rank}`, cx + 30, y + 44)
      ctx.fillStyle = C.forest
      ctx.fillText(fit(ctx, r.name, cw - 60, 800, 38, 24), cx + 30, y + 92)
      ctx.textAlign = 'right'
      ctx.fillStyle = C.muted
      ctx.font = font(700, 24)
      ctx.fillText(`${r.won}–${r.lost} · ${signed(r.pd)}`, cx + cw - 30, y + 44)
      ctx.textAlign = 'left'
    })
    y += 124
  }

  // Event + footer
  y += 64
  ctx.fillStyle = C.onBlockMuted
  ctx.fillText(fit(ctx, [event.name, dateLabel, event.venue].filter(Boolean).join(' · '), IW, 600, 30, 22), X, y)
  y += 60
  ctx.fillStyle = C.lime
  ctx.font = font(800, 32)
  ctx.fillText('dinkovercoffee.com/fame', X, y)
  ctx.textAlign = 'right'
  ctx.fillStyle = C.cream
  ctx.font = font(700, 30)
  ctx.fillText('@dinkovercoffee', W - X, y)
  ctx.textAlign = 'left'

  return new Promise((resolve, reject) => canvas.toBlob(b => (b ? resolve(b) : reject(new Error('Could not make the image'))), 'image/png'))
}
