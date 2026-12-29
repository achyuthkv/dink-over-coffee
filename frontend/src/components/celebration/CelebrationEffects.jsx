import { useEffect, useRef, useState } from 'react'
import { EFFECTS, INTENSITIES, PALETTES } from '../../lib/celebrations.js'

// The festive layer: one full-screen canvas for the moving effects, fixed SVG
// decorations, and the floating wish. Loaded lazily by CelebrationLayer only
// while a celebration is live. Never takes clicks (pointer-events: none),
// pauses in background tabs, and with prefers-reduced-motion shows only the
// static pieces and the wish.

const MOTION = new Set(EFFECTS.filter(e => e.kind === 'motion').map(e => e.id))
const rand = (a, b) => a + Math.random() * (b - a)
// White snow and pale stars vanish on the cream light theme; they need a
// tint there. (index.html sets .dark from the device setting.)
const isDark = () => document.documentElement.classList.contains('dark')

// On cream, near-white palette colours (white, pale gold) disappear, so the
// moving effects drop them in light mode; dark mode keeps the full palette.
function luminance(hex) {
  const n = parseInt(hex.slice(1), 16)
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 })
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2]
}
function visibleColors(colors) {
  if (isDark()) return colors
  const kept = colors.filter(c => luminance(c) < 0.75)
  return kept.length ? kept : colors
}
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)]

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(() => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false)
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    if (!mq) return
    const on = () => setReduced(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return reduced
}

export default function CelebrationEffects({ celebration, bottomOffset = 0, preview = false }) {
  const reduced = usePrefersReducedMotion()
  const effects = new Set(celebration.effects || [])
  const colors = (PALETTES[celebration.palette] || PALETTES.gold).colors
  const scale = (INTENSITIES.find(i => i.id === celebration.intensity) || INTENSITIES[1]).scale
  const motion = [...effects].filter(e => MOTION.has(e))

  return (
    <>
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[35] overflow-hidden">
        {!reduced && motion.length > 0 && (
          <EffectsCanvas effects={motion} colors={visibleColors(colors)} scale={scale} runFor={celebration.run_for || 0} />
        )}
        {effects.has('ribbon') && <Ribbon colors={colors} />}
        {effects.has('toran') && <Toran offset={effects.has('ribbon') ? 5 : 0} />}
        {effects.has('moon') && <Moon />}
        {effects.has('diyas') && <Diyas bottom={bottomOffset} still={reduced} />}
      </div>
      {celebration.show_message && (celebration.title || celebration.message) && (
        // Sits above the diyas when both are on.
        <Wish celebration={celebration} colors={colors} bottom={bottomOffset + (effects.has('diyas') ? 48 : 0)} preview={preview} />
      )}
    </>
  )
}

// ---------------------------------------------------------------- canvas --

function EffectsCanvas({ effects, colors, scale, runFor }) {
  const ref = useRef(null)
  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas.getContext('2d')
    let w = 0, h = 0, dpr = 1
    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      w = window.innerWidth; h = window.innerHeight
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr)
      canvas.style.width = `${w}px`; canvas.style.height = `${h}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    window.addEventListener('resize', resize)

    // Density follows screen area so phones aren't buried and big screens
    // aren't empty.
    const area = () => Math.min(1.6, Math.max(0.45, (w * h) / (1280 * 800)))
    const systems = effects.map(id => SYSTEMS[id]).filter(Boolean).map(S => S({ colors, scale, area, size: () => ({ w, h }) }))

    const started = performance.now()
    let last = started, raf = 0, stopped = false
    function frame(t) {
      const dt = Math.min(0.05, (t - last) / 1000)
      last = t
      const spawning = !runFor || (t - started) / 1000 < runFor
      ctx.clearRect(0, 0, w, h)
      let alive = 0
      for (const s of systems) alive += s.step(ctx, dt, spawning)
      if (!spawning && alive === 0) { stopped = true; ctx.clearRect(0, 0, w, h); return }
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)

    function onVisibility() {
      if (stopped) return
      if (document.hidden) cancelAnimationFrame(raf)
      else { last = performance.now(); raf = requestAnimationFrame(frame) }
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [effects.join(','), colors.join(','), scale, runFor]) // eslint-disable-line react-hooks/exhaustive-deps

  return <canvas ref={ref} className="absolute inset-0" />
}

// Each system: step(ctx, dt, spawning) draws one frame and returns how many
// particles are still alive, so the loop can stop once a timed run drains.
// `rate` is particles per second at "Lively" on a laptop-sized screen.
function falling({ rate, max, make, update, draw }) {
  return ({ colors, scale, area, size }) => {
    const parts = []
    let debt = 0
    return {
      step(ctx, dt, spawning) {
        const { w, h } = size()
        if (spawning) {
          debt += rate * scale * area() * dt
          while (debt >= 1 && parts.length < max * scale * area()) { parts.push(make(w, h, colors)); debt -= 1 }
          if (debt > 1) debt = 1
        }
        for (let i = parts.length - 1; i >= 0; i--) {
          const p = parts[i]
          if (!update(p, dt, w, h)) { parts.splice(i, 1); continue }
          draw(ctx, p)
        }
        return parts.length
      }
    }
  }
}

const SYSTEMS = {
  glitter: falling({
    rate: 14, max: 90,
    make: (w, h, c) => ({ x: rand(0, w), y: -10, vy: rand(30, 70), vx: rand(-12, 12), r: rand(1.5, 3.8), rot: rand(0, Math.PI), vr: rand(-2, 2), tw: rand(0, 6.28), c: pick(c) }),
    update: (p, dt, w, h) => { p.y += p.vy * dt; p.x += p.vx * dt; p.rot += p.vr * dt; p.tw += dt * 6; return p.y < h + 10 },
    draw: (ctx, p) => {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot)
      ctx.globalAlpha = 0.45 + 0.55 * Math.abs(Math.sin(p.tw))
      ctx.fillStyle = p.c
      const r = p.r
      ctx.beginPath() // four-point sparkle
      ctx.moveTo(0, -r * 2); ctx.quadraticCurveTo(0, 0, r * 2, 0); ctx.quadraticCurveTo(0, 0, 0, r * 2)
      ctx.quadraticCurveTo(0, 0, -r * 2, 0); ctx.quadraticCurveTo(0, 0, 0, -r * 2)
      ctx.fill(); ctx.restore()
    }
  }),

  confetti: falling({
    rate: 10, max: 70,
    make: (w, h, c) => ({ x: rand(0, w), y: -12, vy: rand(70, 130), sway: rand(0, 6.28), sw: rand(1.5, 3), rot: rand(0, 6.28), vr: rand(-4, 4), flip: rand(0, 6.28), cw: rand(5, 8), ch: rand(9, 14), c: pick(c) }),
    update: (p, dt, w, h) => { p.y += p.vy * dt; p.sway += p.sw * dt; p.x += Math.sin(p.sway) * 30 * dt; p.rot += p.vr * dt; p.flip += dt * 5; return p.y < h + 20 },
    draw: (ctx, p) => {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(1, Math.cos(p.flip))
      ctx.fillStyle = p.c; ctx.globalAlpha = 0.9
      ctx.fillRect(-p.cw / 2, -p.ch / 2, p.cw, p.ch); ctx.restore()
    }
  }),

  snow: falling({
    rate: 16, max: 120,
    make: (w) => ({ x: rand(0, w), y: -8, vy: rand(25, 60), r: rand(1.2, 3.6), ph: rand(0, 6.28), a: rand(0.5, 0.95), c: isDark() ? '#FFFFFF' : '#A9C7DE' }),
    update: (p, dt, w, h) => { p.y += p.vy * dt; p.ph += dt; p.x += Math.sin(p.ph) * 18 * dt; return p.y < h + 8 },
    draw: (ctx, p) => { ctx.globalAlpha = p.a; ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.28); ctx.fill(); ctx.globalAlpha = 1 }
  }),

  petals: falling({
    rate: 6, max: 45,
    make: (w, h, c) => ({ x: rand(0, w), y: -16, vy: rand(40, 80), ph: rand(0, 6.28), rot: rand(0, 6.28), vr: rand(-1.5, 1.5), s: rand(6, 11), c: pick(c) }),
    update: (p, dt, w, h) => { p.y += p.vy * dt; p.ph += dt * 1.6; p.x += Math.sin(p.ph) * 40 * dt; p.rot += p.vr * dt; return p.y < h + 20 },
    draw: (ctx, p) => {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(1, 0.55 + 0.45 * Math.abs(Math.sin(p.ph)))
      ctx.fillStyle = p.c; ctx.globalAlpha = 0.9
      ctx.beginPath(); ctx.moveTo(0, -p.s)
      ctx.bezierCurveTo(p.s, -p.s * 0.6, p.s * 0.7, p.s * 0.8, 0, p.s)
      ctx.bezierCurveTo(-p.s * 0.7, p.s * 0.8, -p.s, -p.s * 0.6, 0, -p.s)
      ctx.fill(); ctx.restore()
    }
  }),

  lanterns: falling({
    rate: 0.7, max: 10,
    make: (w, h) => ({ x: rand(w * 0.05, w * 0.95), y: h + 30, vy: rand(22, 40), ph: rand(0, 6.28), s: rand(12, 20), fl: rand(0, 6.28) }),
    update: (p, dt) => { p.y -= p.vy * dt; p.ph += dt * 0.8; p.x += Math.sin(p.ph) * 10 * dt; p.fl += dt * 9; return p.y > -40 },
    draw: (ctx, p) => {
      const glow = 0.8 + 0.2 * Math.sin(p.fl)
      const fade = Math.min(1, p.y / 160)
      ctx.save(); ctx.translate(p.x, p.y); ctx.globalAlpha = 0.85 * fade
      const g = ctx.createRadialGradient(0, 0, 1, 0, 0, p.s * 2.4)
      g.addColorStop(0, `rgba(255,190,90,${0.55 * glow})`); g.addColorStop(1, 'rgba(255,150,50,0)')
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, p.s * 2.4, 0, 6.28); ctx.fill()
      ctx.fillStyle = '#F7A541'
      ctx.beginPath(); ctx.moveTo(-p.s * 0.55, -p.s); ctx.lineTo(p.s * 0.55, -p.s); ctx.lineTo(p.s * 0.75, p.s * 0.7); ctx.lineTo(-p.s * 0.75, p.s * 0.7); ctx.closePath(); ctx.fill()
      ctx.fillStyle = `rgba(255,236,170,${glow})`; ctx.fillRect(-p.s * 0.3, p.s * 0.2, p.s * 0.6, p.s * 0.45)
      ctx.restore()
    }
  }),

  fireworks: ({ colors, scale, area, size }) => {
    const rockets = [], sparks = [], flashes = []
    let wait = 0.4
    return {
      step(ctx, dt, spawning) {
        const { w, h } = size()
        if (spawning && (wait -= dt) <= 0) {
          wait = rand(0.7, 1.8) / (scale * Math.sqrt(area()))
          rockets.push({ x: rand(w * 0.12, w * 0.88), y: h + 5, vy: -rand(h * 0.75, h * 1.05), ty: rand(h * 0.15, h * 0.45), c: pick(colors) })
        }
        for (let i = rockets.length - 1; i >= 0; i--) {
          const r = rockets[i]
          const py = r.y
          r.y += r.vy * dt; r.vy += h * 0.35 * dt
          ctx.strokeStyle = r.c; ctx.globalAlpha = 0.8; ctx.lineWidth = 2
          ctx.beginPath(); ctx.moveTo(r.x, py + 12); ctx.lineTo(r.x, r.y); ctx.stroke()
          if (r.y <= r.ty || r.vy >= 0) {
            rockets.splice(i, 1)
            flashes.push({ x: r.x, y: r.y, age: 0, c: r.c })
            const n = Math.round(rand(38, 64) * Math.min(1.4, scale))
            const speed = rand(110, 190)
            const c2 = pick(colors)
            for (let k = 0; k < n; k++) {
              const a = (k / n) * 6.28 + rand(-0.05, 0.05)
              const v = speed * rand(0.55, 1)
              sparks.push({ x: r.x, y: r.y, px: r.x, py: r.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(0.9, 1.5), age: 0, c: k % 3 ? r.c : c2 })
            }
          }
        }
        for (let i = flashes.length - 1; i >= 0; i--) {
          const f = flashes[i]
          f.age += dt
          if (f.age > 0.25) { flashes.splice(i, 1); continue }
          const rr = 30 + f.age * 240
          const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, rr)
          g.addColorStop(0, hexA(f.c, 0.5 * (1 - f.age / 0.25))); g.addColorStop(1, hexA(f.c, 0))
          ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(f.x, f.y, rr, 0, 6.28); ctx.fill()
        }
        ctx.lineWidth = 2.5; ctx.lineCap = 'round'
        for (let i = sparks.length - 1; i >= 0; i--) {
          const s = sparks[i]
          s.age += dt
          if (s.age > s.life) { sparks.splice(i, 1); continue }
          s.px = s.x; s.py = s.y
          s.vx *= 1 - 1.2 * dt; s.vy = s.vy * (1 - 1.2 * dt) + 70 * dt
          s.x += s.vx * dt; s.y += s.vy * dt
          ctx.globalAlpha = 1 - (s.age / s.life) ** 2
          ctx.strokeStyle = s.c; ctx.fillStyle = s.c
          // Trail three frames long, with a bright head.
          ctx.beginPath(); ctx.moveTo(s.x - (s.x - s.px) * 3, s.y - (s.y - s.py) * 3); ctx.lineTo(s.x, s.y); ctx.stroke()
          ctx.beginPath(); ctx.arc(s.x, s.y, 1.8, 0, 6.28); ctx.fill()
        }
        ctx.globalAlpha = 1; ctx.lineCap = 'butt'
        return rockets.length + sparks.length + flashes.length
      }
    }
  },

  // Holi: clouds of gulal that bloom and fade, with a little dust.
  colours: ({ colors, scale, area, size }) => {
    const puffs = []
    let wait = 0.2
    return {
      step(ctx, dt, spawning) {
        const { w, h } = size()
        if (spawning && (wait -= dt) <= 0) {
          wait = rand(0.6, 1.4) / (scale * Math.sqrt(area()))
          puffs.push({ x: rand(0, w), y: rand(h * 0.05, h * 0.95), r: 0, max: rand(70, 150) * Math.sqrt(area()), age: 0, life: rand(2.2, 3.4), c: pick(colors),
            dust: Array.from({ length: 14 }, () => ({ a: rand(0, 6.28), d: rand(0.3, 1.3), s: rand(1.5, 3.5) })) })
        }
        for (let i = puffs.length - 1; i >= 0; i--) {
          const p = puffs[i]
          p.age += dt
          if (p.age > p.life) { puffs.splice(i, 1); continue }
          const t = p.age / p.life
          const r = p.max * (1 - Math.pow(1 - Math.min(1, t * 2.2), 3))
          const alpha = 0.32 * (1 - t)
          const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, Math.max(1, r))
          g.addColorStop(0, hexA(p.c, alpha)); g.addColorStop(1, hexA(p.c, 0))
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1, r), 0, 6.28); ctx.fill()
          ctx.fillStyle = hexA(p.c, 0.7 * (1 - t))
          for (const d of p.dust) { ctx.beginPath(); ctx.arc(p.x + Math.cos(d.a) * r * d.d, p.y + Math.sin(d.a) * r * d.d, d.s, 0, 6.28); ctx.fill() }
        }
        return puffs.length
      }
    }
  },

  // A few kites drifting across the upper sky on long tails. They stay up
  // while the effect runs and fly off-screen once a timed run ends.
  kites: ({ colors, scale, size }) => {
    const kites = []
    let leaving = false, filled = false
    function make(w, h, fromEdge) {
      const dir = Math.random() < 0.5 ? 1 : -1
      return { x: fromEdge ? (dir > 0 ? -60 : w + 60) : rand(0, w), y: rand(h * 0.08, h * 0.4), dir, vx: rand(14, 28), ph: rand(0, 6.28), s: rand(16, 26), c: pick(colors), c2: pick(colors) }
    }
    return {
      step(ctx, dt, spawning) {
        const { w, h } = size()
        const want = Math.max(2, Math.round(4 * scale * Math.min(1.3, w / 1100)))
        if (spawning) {
          leaving = false
          while (kites.length < want) kites.push(make(w, h, filled))
          filled = true
        } else leaving = true
        for (let i = kites.length - 1; i >= 0; i--) {
          const k = kites[i]
          k.ph += dt * 1.3
          k.x += k.dir * (leaving ? k.vx * 4 : k.vx) * dt
          const bob = Math.sin(k.ph) * 10
          if (k.x < -90 || k.x > w + 90) { if (leaving) { kites.splice(i, 1); continue } Object.assign(k, make(w, h, true)) }
          drawKite(ctx, k.x, k.y + bob, k.s, k.c, k.c2, Math.sin(k.ph * 0.7) * 0.25, k.ph)
        }
        return kites.length
      }
    }
  },

  stars: ({ colors, scale, area, size }) => {
    let stars = [], shooting = null, wait = 3, lastW = 0
    return {
      step(ctx, dt, spawning) {
        const { w, h } = size()
        if (!spawning) return 0
        if (w !== lastW) {
          lastW = w
          stars = Array.from({ length: Math.round(34 * scale * area()) }, () => ({ x: rand(0, w), y: rand(0, h * 0.55), r: rand(0.8, 2.2), ph: rand(0, 6.28), sp: rand(1, 3) }))
        }
        const starColor = isDark() ? '#FFF6D5' : (colors.find(c => c !== '#FFFFFF') || '#E9B949')
        ctx.fillStyle = starColor
        for (const s of stars) {
          s.ph += s.sp * dt
          ctx.globalAlpha = 0.25 + 0.6 * Math.abs(Math.sin(s.ph))
          ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.28); ctx.fill()
        }
        if (!shooting && (wait -= dt) <= 0) { wait = rand(4, 9); shooting = { x: rand(w * 0.2, w), y: rand(0, h * 0.3), age: 0 } }
        if (shooting) {
          shooting.age += dt
          const t = shooting.age / 0.9
          if (t >= 1) shooting = null
          else {
            const x = shooting.x - t * 260, y = shooting.y + t * 120
            const g = ctx.createLinearGradient(x, y, x + 70, y - 32)
            g.addColorStop(0, hexA(starColor, 0.9)); g.addColorStop(1, hexA(starColor, 0))
            ctx.globalAlpha = 1 - t; ctx.strokeStyle = g; ctx.lineWidth = 2
            ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 70, y - 32); ctx.stroke()
          }
        }
        ctx.globalAlpha = 1
        return stars.length
      }
    }
  }
}

function drawKite(ctx, x, y, s, c, c2, tilt, ph) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(tilt)
  ctx.globalAlpha = 0.92
  ctx.fillStyle = c
  ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(s * 0.75, 0); ctx.lineTo(0, s * 1.1); ctx.lineTo(-s * 0.75, 0); ctx.closePath(); ctx.fill()
  ctx.fillStyle = c2
  ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(s * 0.75, 0); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill()
  ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1
  ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(0, s * 1.1); ctx.moveTo(-s * 0.75, 0); ctx.lineTo(s * 0.75, 0); ctx.stroke()
  ctx.strokeStyle = 'rgba(80,60,40,0.55)'
  ctx.beginPath(); ctx.moveTo(0, s * 1.1)
  for (let i = 1; i <= 6; i++) ctx.lineTo(Math.sin(ph * 2 + i) * 6, s * 1.1 + i * 9)
  ctx.stroke()
  ctx.restore()
}

function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${Math.max(0, a).toFixed(3)})`
}

// ------------------------------------------------------------ decorations --

function Ribbon({ colors }) {
  const stops = colors.map((c, i) => `${c} ${(i / colors.length) * 100}% ${((i + 1) / colors.length) * 100}%`).join(', ')
  return <div className="absolute inset-x-0 top-0 h-[5px]" style={{ background: `linear-gradient(90deg, ${stops})` }} />
}

// Marigold strings with mango leaves, hung along the top edge.
function Toran({ offset }) {
  const unit = 56
  return (
    <svg className="absolute inset-x-0 w-full" style={{ top: offset }} height="34" preserveAspectRatio="none">
      <defs>
        <pattern id="doc-toran" width={unit} height="34" patternUnits="userSpaceOnUse">
          <path d={`M0 3 Q${unit / 2} 13 ${unit} 3`} fill="none" stroke="#B5651D" strokeWidth="1.5" />
          {[8, 18, 28, 38, 48].map((x, i) => {
            const y = 3 + 10 * Math.sin((x / unit) * Math.PI)
            return <circle key={x} cx={x} cy={y} r="4.2" fill={i % 2 ? '#FFB703' : '#FB8500'} />
          })}
          <path d={`M${unit / 2} 13 q-5 9 0 19 q5 -10 0 -19z`} fill="#2D6A4F" />
          <path d={`M${unit / 2} 15 v14`} stroke="#95D5B2" strokeWidth="0.8" />
        </pattern>
      </defs>
      <rect width="100%" height="34" fill="url(#doc-toran)" />
    </svg>
  )
}

function Moon() {
  return (
    <svg className="absolute right-[5%] top-[136px] h-14 w-14 sm:h-20 sm:w-20" viewBox="0 0 100 100">
      <defs>
        <radialGradient id="doc-moon-glow"><stop offset="0" stopColor="#FFF3C4" stopOpacity="0.55" /><stop offset="1" stopColor="#FFF3C4" stopOpacity="0" /></radialGradient>
        <mask id="doc-crescent"><rect width="100" height="100" fill="white" /><circle cx="62" cy="40" r="30" fill="black" /></mask>
      </defs>
      <circle cx="50" cy="50" r="48" fill="url(#doc-moon-glow)" />
      <circle cx="48" cy="50" r="32" fill="#F6D776" mask="url(#doc-crescent)" />
      <path d="M78 66 l2.2 5 5 2.2 -5 2.2 -2.2 5 -2.2 -5 -5 -2.2 5 -2.2z" fill="#F6D776" />
    </svg>
  )
}

function Diya({ still, delay }) {
  return (
    <svg width="38" height="40" viewBox="0 0 38 40">
      <g className={still ? '' : 'doc-diya-flame'} style={{ animationDelay: `${delay}s`, transformOrigin: '19px 20px' }}>
        <ellipse cx="19" cy="14" rx="9" ry="12" fill="#FFB703" opacity="0.25" />
        <path d="M19 4 C23 10 23 16 19 20 C15 16 15 10 19 4z" fill="#FFB703" />
        <path d="M19 9 C21 12 21 16 19 19 C17 16 17 12 19 9z" fill="#FFF3B0" />
      </g>
      <path d="M3 22 Q19 40 35 22 Q19 27 3 22z" fill="#C1502E" />
      <path d="M3 22 Q19 27 35 22" fill="none" stroke="#7A2E18" strokeWidth="1.2" />
      <circle cx="12" cy="29" r="1.3" fill="#FFD166" /><circle cx="19" cy="31" r="1.3" fill="#FFD166" /><circle cx="26" cy="29" r="1.3" fill="#FFD166" />
    </svg>
  )
}

function Diyas({ bottom, still }) {
  const row = (side, n) => (
    <div className={`absolute flex gap-1 ${side === 'left' ? 'left-3' : 'right-3'}`} style={{ bottom: bottom > 0 ? `${bottom + 4}px` : 'calc(env(safe-area-inset-bottom) + 6px)' }}>
      {Array.from({ length: n }, (_, i) => <Diya key={i} still={still} delay={i * 0.37 + (side === 'left' ? 0 : 0.2)} />)}
    </div>
  )
  return <>{row('left', 3)}{row('right', 3)}</>
}

// ------------------------------------------------------------------- wish --

function Wish({ celebration, colors, bottom, preview }) {
  const dismissKey = `doc_celebration_dismissed:${celebration.key}:${celebration.updated_at || ''}`
  const [open, setOpen] = useState(() => {
    if (preview) return true
    try { return !localStorage.getItem(dismissKey) } catch { return true }
  })
  const [shown, setShown] = useState(false)
  useEffect(() => { const t = setTimeout(() => setShown(true), 900); return () => clearTimeout(t) }, [])
  if (!open) return null

  function close() {
    setOpen(false)
    if (!preview) try { localStorage.setItem(dismissKey, '1') } catch {}
  }

  // Phones: the card sits at the bottom of the first screenful and scrolls with
  // the page. iOS 26 Safari stops drawing the page behind its floating toolbar
  // while a wide, opaque position:fixed box sits at the bottom edge, which cut
  // the site off. From sm up it stays fixed in the corner.
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-40 h-[100svh] sm:fixed sm:inset-x-auto sm:bottom-0 sm:left-0 sm:top-auto sm:h-0 sm:w-full">
      <div
        role="status"
        className={`on-block pointer-events-auto absolute left-3 right-3 mx-auto max-w-sm rounded-[24px] bg-block px-4 pb-3 pt-3 text-on-block sm:rounded-[28px] sm:px-5 sm:pb-4 sm:pt-4 shadow-[0_12px_32px_rgb(0_0_0/0.22),var(--block-edge)] transition duration-500 motion-reduce:transition-none sm:left-5 sm:right-auto sm:mx-0 ${shown ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0'}`}
        style={{ bottom: bottom > 0 ? `${bottom + 8}px` : 'calc(env(safe-area-inset-bottom) + 12px)' }}
      >
        <div className="mb-1.5 flex gap-1 sm:mb-2" aria-hidden="true">
          {colors.slice(0, 5).map(c => <span key={c} className="h-1.5 w-6 rounded-full" style={{ background: c }} />)}
        </div>
        <button type="button" onClick={close} aria-label="Close message"
          className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full text-on-block/80 transition hover:bg-white/10">
          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" viewBox="0 0 24 24"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
        </button>
        {celebration.title && <p className="pr-8 text-base font-extrabold leading-tight tracking-tight sm:text-lg">{celebration.title}</p>}
        {celebration.message && <p className="mt-1 text-[13px] leading-snug opacity-90 sm:mt-1.5 sm:text-sm sm:leading-relaxed">{celebration.message}</p>}
        {celebration.signoff && <p className="hand mt-1 -rotate-1 text-lg text-lime sm:mt-2 sm:text-xl">— {celebration.signoff}</p>}
        {preview && <p className="mt-2 text-2xs font-semibold uppercase tracking-[0.1em] opacity-70">Preview · only you can see this</p>}
      </div>
    </div>
  )
}
