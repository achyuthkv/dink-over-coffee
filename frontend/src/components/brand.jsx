import { Link, useLocation } from 'react-router-dom'
import Logo from './Logo.jsx'
import LaddersLogo, { LaddersMark } from './LaddersLogo.jsx'
import SiteLink from './SiteLink.jsx'
import { isPlayladderHost, playladderHome, playladderLink, DOC_ORIGIN, COMPANY } from '../lib/site.js'

// Shared brand pieces. Where each one belongs, and how loud a page should
// be, is written down in docs/design-principles.md.

export const WHATSAPP_URL = 'https://chat.whatsapp.com/CxCddkzBtqc2uARp4tcPDy?s=cl&p=i&mlu=3'
export const INSTAGRAM_URL = 'https://www.instagram.com/dinkovercoffee'
export const EMAIL = 'connect@dinkovercoffee.com'
export const PLAYLADDER_EMAIL = 'connect@playladder.in'

const NAV = [
  { to: '/events', label: 'Sessions' },
  { to: '/shop', label: 'Shop' },
  { to: '/live', label: 'Live' },
  { to: '/fame', label: 'Fame' }
]

// ─── Top bar ────────────────────────────────────────────────────────────
// Lime in light, deep green in dark. On phones: the logo mark and the nav
// links on one row; the handwritten tagline only shows on wide screens.
export function SiteHeader({ tagline = 'show up solo, leave with a crew' }) {
  const { pathname } = useLocation()
  if (isPlayladderHost()) return <PlayladderHeader pathname={pathname} />
  return (
    <header className="bg-header pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex max-w-[1360px] items-center justify-between gap-4 px-4 py-2 sm:px-8 sm:py-3">
        <Link to="/" className="flex shrink-0 items-center" aria-label="Dink Over Coffee — home">
          <Logo variant="mark" className="h-9 w-auto sm:h-11" />
        </Link>
        {tagline && (
          <p className="hand hidden text-[2.1rem] text-primary dark:text-lime lg:block">{tagline}</p>
        )}
        <nav aria-label="Primary" className="flex items-center gap-4 sm:gap-6">
          {NAV.map(item => {
            const active = pathname === item.to
            return (
              <Link
                key={item.to}
                to={item.to}
                aria-current={active ? 'page' : undefined}
                className={`relative py-3 text-xs font-bold uppercase tracking-[0.1em] text-primary sm:text-[13px] ${
                  active ? 'after:absolute after:inset-x-0 after:bottom-1.5 after:h-[3px] after:rounded-full after:bg-primary dark:after:bg-lime' : 'hover:opacity-70'
                }`}
              >
                {item.label}
              </Link>
            )
          })}
        </nav>
      </div>
    </header>
  )
}

// ─── Perks strip ────────────────────────────────────────────────────────
const PERKS = [
  { label: 'No partner needed', icon: <><circle cx="9" cy="8" r="4" /><path d="M1 21v-1a6 6 0 0 1 12 0v1" /><path d="M19 8v6M22 11h-6" /></> },
  { label: 'All levels welcome', icon: <path d="M4 20V14M10 20V9M16 20V4" /> },
  { label: '4–5 sessions a week', icon: <><rect x="3" y="4" width="18" height="17" rx="2" /><path d="M3 10h18M8 2v4M16 2v4" /></> },
  { label: 'Coffee after', coffee: true, icon: <><path d="M17 8h1a4 4 0 0 1 0 8h-1" /><path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V8z" /></> }
]

// A slow ticker of what makes the sessions different. Pauses on hover;
// with reduced motion it sits still and scrolls by hand.
export function PerksStrip() {
  const list = (copy) => (
    <ul key={copy} aria-hidden={copy > 0 || undefined} className="flex shrink-0 items-center">
      {PERKS.map(p => (
        <li key={p.label} className="flex items-center gap-2.5 whitespace-nowrap pr-6 text-sm font-bold">
          <span className={`grid h-[34px] w-[34px] place-items-center rounded-full border-[1.5px] ${p.coffee ? 'border-coffee text-coffee' : 'border-current'}`}>
            <svg aria-hidden="true" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">{p.icon}</svg>
          </span>
          {p.label}
          <Diamond size={14} color="currentColor" className="ml-3.5 opacity-50" />
        </li>
      ))}
    </ul>
  )
  // Two identical halves of three lists each, so the loop is seamless on wide screens.
  return (
    <div className="group scrollbar-hide overflow-hidden bg-strip py-2.5 text-on-mint motion-reduce:overflow-x-auto sm:py-3">
      <div className="animate-ticker flex w-max group-hover:[animation-play-state:paused]">
        {[0, 1, 2, 3, 4, 5].map(list)}
      </div>
    </div>
  )
}

// ─── Footer ─────────────────────────────────────────────────────────────
export function SiteFooter({ className = '' }) {
  if (isPlayladderHost()) return <PlayladderFooter className={className} />
  return (
    <footer className={`on-block bg-block text-on-block shadow-[var(--block-edge)] ${className}`}>
      <div className="mx-auto grid max-w-[1280px] gap-10 px-5 pb-8 pt-12 sm:px-10 md:grid-cols-[1.6fr_1.5fr_1.2fr] md:pt-16">
        <div className="flex flex-col gap-4">
          <p className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <span className="text-[clamp(2.1rem,4vw,3.4rem)] font-black leading-none tracking-[-0.01em]">Dink·Over·Coffee</span>
            <span className="text-[13px] text-mint dark:text-brand-700">\ dingk · oh-ver · kaw-fee \</span>
          </p>
          <p className="text-sm leading-[1.8] text-on-block-muted">
            Dink (n.) — a soft shot that drops into the kitchen.<br />
            Coffee (n.) — what happens after.<br />
            Together — a reason to show up every week.
          </p>
          <p className="-rotate-[1.5deg] self-start rounded bg-lime px-3.5 py-2 text-[13px] font-extrabold text-on-lime">PLAY. CONNECT. BELONG.</p>
        </div>
        <div className="grid grid-cols-2 gap-6">
          <nav aria-label="Footer" className="flex flex-col">
            <p className="eyebrow mb-2 text-[#A8EDD0]">Explore</p>
            <Link to="/events" className="py-2 font-bold hover:text-lime">Sessions</Link>
            <Link to="/shop" className="py-2 font-bold hover:text-lime">Shop merch</Link>
            <Link to="/live" className="py-2 font-bold hover:text-lime">Live scores</Link>
            <Link to="/fame" className="py-2 font-bold hover:text-lime">Wall of fame</Link>
          </nav>
          <FooterLadders />
        </div>
        <div className="flex flex-col gap-4">
          <p className="text-[clamp(1.75rem,3vw,2.5rem)] font-black leading-none text-[#A8EDD0]">Let&apos;s be friends</p>
          <div className="flex gap-3">
            <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" aria-label="Instagram" className="grid h-[46px] w-[46px] place-items-center rounded-full border-[1.5px] border-[#A8EDD0] text-[#A8EDD0] transition hover:bg-[#A8EDD0] hover:text-[#003D30]">
              <svg aria-hidden="true" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><rect x="2" y="2" width="20" height="20" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="0.6" fill="currentColor" /></svg>
            </a>
            <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp community" className="grid h-[46px] w-[46px] place-items-center rounded-full border-[1.5px] border-[#A8EDD0] text-[#A8EDD0] transition hover:bg-[#A8EDD0] hover:text-[#003D30]">
              <WhatsAppIcon size={18} />
            </a>
          </div>
          <a href={`mailto:${EMAIL}`} className="text-sm text-on-block-muted underline underline-offset-4 hover:text-lime">{EMAIL}</a>
        </div>
      </div>
      <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-x-5 gap-y-3 px-5 pb-[calc(env(safe-area-inset-bottom)+28px)] text-xs text-on-block-muted sm:px-10">
        <Legal />
        <span className="flex gap-5">
        <Link to="/terms" className="underline underline-offset-4 hover:text-lime">Guidelines</Link>
        <Link to="/privacy" className="underline underline-offset-4 hover:text-lime">Privacy</Link>
        </span>
      </div>
    </footer>
  )
}

// Ladders, the tool other groups use: the product page for organizers and
// the club list for players, and the way back in for hosts.
function FooterLadders() {
  return (
    <nav aria-label="Playladder" className="flex min-w-0 flex-col">
      <p className="eyebrow mb-2 flex items-center gap-2 text-[#A8EDD0]"><LaddersMark className="h-5 w-5" onBlock />Playladder</p>
      <SiteLink to={playladderHome()} className="py-2 font-bold hover:text-lime">Run a ladder</SiteLink>
      <SiteLink to={playladderLink('/clubs')} className="py-2 font-bold hover:text-lime">Find a club</SiteLink>
      <SiteLink to={playladderLink('/host')} className="py-2 font-bold hover:text-lime">Host sign in</SiteLink>
    </nav>
  )
}

// The company line at the foot of every footer.
function Legal() {
  return <p>© {new Date().getFullYear()} {COMPANY}</p>
}

// ─── Playladder's own top bar and footer ────────────────────────────────
// On playladder.in the product page, club list and legal pages wear the
// Playladder lockup instead of the club's lime bar: cream, quiet, the mark
// carrying the colour. The footer keeps the forest block and points back
// to the club that makes it.
const PL_NAV = [
  { to: '/clubs', label: 'Clubs' },
  { to: '/host', label: 'Sign in' }
]

function PlayladderHeader({ pathname }) {
  return (
    <header className="border-b border-border bg-bg pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex max-w-[1360px] items-center justify-between gap-4 px-4 py-2.5 sm:px-8 sm:py-3">
        <Link to="/" className="flex min-w-0 items-center" aria-label="Playladder, home">
          <LaddersLogo />
        </Link>
        <nav aria-label="Primary" className="flex items-center gap-5 sm:gap-6">
          {PL_NAV.map(item => {
            const active = pathname === item.to
            return (
              <Link key={item.to} to={item.to} aria-current={active ? 'page' : undefined}
                className={`relative py-3 text-xs font-bold uppercase tracking-[0.1em] text-primary sm:text-[13px] ${
                  active ? 'after:absolute after:inset-x-0 after:bottom-1.5 after:h-[3px] after:rounded-full after:bg-secondary' : 'hover:opacity-70'
                }`}>
                {item.label}
              </Link>
            )
          })}
        </nav>
      </div>
    </header>
  )
}

function PlayladderFooter({ className = '' }) {
  return (
    <footer className={`on-block bg-block text-on-block shadow-[var(--block-edge)] ${className}`}>
      <div className="mx-auto grid max-w-[1280px] gap-10 px-5 pb-8 pt-12 sm:px-10 md:grid-cols-[1.6fr_1fr_1fr] md:pt-16">
        <div className="flex flex-col gap-4">
          <LaddersLogo size="md" onBlock className="self-start" />
          <p className="max-w-[420px] text-sm leading-[1.8] text-on-block-muted">
            Plan the draw, take sign-ups with a link, score from the court and show live standings on your own club page.
          </p>
        </div>
        <nav aria-label="Playladder" className="flex flex-col">
          <p className="eyebrow mb-2 text-[#A8EDD0]">Playladder</p>
          <Link to="/" className="py-2 font-bold hover:text-lime">Run a ladder</Link>
          <Link to="/clubs" className="py-2 font-bold hover:text-lime">Find a club</Link>
          <Link to="/host" className="py-2 font-bold hover:text-lime">Host sign in</Link>
          <a href={`mailto:${PLAYLADDER_EMAIL}`} className="py-2 text-sm text-on-block-muted underline underline-offset-4 hover:text-lime">{PLAYLADDER_EMAIL}</a>
        </nav>
        <div className="flex flex-col">
          <p className="eyebrow mb-2 text-[#A8EDD0]">The first club</p>
          <a href={DOC_ORIGIN} className="py-2 font-bold hover:text-lime">Dink Over Coffee</a>
        </div>
      </div>
      <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-x-5 gap-y-3 px-5 pb-[calc(env(safe-area-inset-bottom)+28px)] text-xs text-on-block-muted sm:px-10">
        <Legal />
        <span className="flex gap-5">
        <a href={`${DOC_ORIGIN}/terms`} className="underline underline-offset-4 hover:text-lime">Guidelines</a>
        <a href={`${DOC_ORIGIN}/privacy`} className="underline underline-offset-4 hover:text-lime">Privacy</a>
        </span>
      </div>
    </footer>
  )
}

export function WhatsAppIcon({ size = 16 }) {
  return (
    <svg aria-hidden="true" width={size} height={size} fill="currentColor" viewBox="0 0 24 24"><path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.16-.17.2-.35.22-.64.08-.3-.15-1.26-.46-2.39-1.48-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.14.3-.35.45-.52.15-.18.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.07c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.7.63.71.22 1.36.19 1.87.12.57-.09 1.76-.72 2-1.41.25-.7.25-1.29.18-1.41-.08-.13-.28-.2-.57-.35M12.05 21.8h-.01a9.87 9.87 0 0 1-5.03-1.38l-.36-.21-3.74.98 1-3.65-.24-.37a9.86 9.86 0 0 1-1.51-5.26c0-5.45 4.44-9.88 9.89-9.88 2.64 0 5.12 1.03 6.99 2.9a9.83 9.83 0 0 1 2.89 7c0 5.45-4.44 9.88-9.88 9.88m8.41-18.3A11.82 11.82 0 0 0 12.05 0C5.5 0 .16 5.34.16 11.89c0 2.1.55 4.14 1.59 5.95L.06 24l6.3-1.65a11.88 11.88 0 0 0 5.68 1.45h.01c6.55 0 11.89-5.34 11.89-11.9a11.82 11.82 0 0 0-3.48-8.4z" /></svg>
  )
}

// ─── Scrolling ribbon ───────────────────────────────────────────────────
// Screen readers get the words once; the moving copies are hidden.
// The logo's rounded lime diamond, used as a separator and badge centre.
export function Diamond({ size = 24, color = '#DDF870', className = '' }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 40 40" className={className}>
      <rect x="8" y="8" width="24" height="24" rx="7" transform="rotate(45 20 20)" fill={color} />
    </svg>
  )
}

// ─── Court lines ────────────────────────────────────────────────────────
// A 20 × 44 ft pickleball court with the 7 ft kitchen either side of the net,
// cropped (never stretched) to fill its panel. Sideways on wide panels,
// upright on phones. Place inside a `relative isolate` panel.
const LINE = { stroke: '#A8EDD0', strokeOpacity: 0.3, strokeWidth: 2, vectorEffect: 'non-scaling-stroke', fill: 'none' }
const NET = { stroke: '#A8EDD0', strokeOpacity: 0.5, strokeWidth: 4, strokeDasharray: '2 6', vectorEffect: 'non-scaling-stroke' }

// `phone={false}` leaves the court out on phones, where it would run
// through the text.
export function CourtLines({ fade = true, phone = true }) {
  const cls = `pointer-events-none absolute -z-10 ${fade ? 'court-fade' : ''}`
  return (
    <>
      <svg aria-hidden="true" viewBox="-1 -1 442 202" preserveAspectRatio="xMidYMid slice" className={`${cls} inset-5 hidden h-[calc(100%-40px)] w-[calc(100%-40px)] sm:block`}>
        <rect x="150" y="0" width="140" height="200" fill="#DDF870" fillOpacity="0.08" />
        <rect x="0" y="0" width="440" height="200" {...LINE} />
        <path d="M150 0V200M290 0V200M0 100H150M290 100H440" {...LINE} />
        <path d="M220 -1V201" {...NET} />
      </svg>
      {phone && <svg aria-hidden="true" viewBox="-1 -1 202 442" preserveAspectRatio="none" className={`${cls} inset-4 h-[calc(100%-32px)] w-[calc(100%-32px)] sm:hidden`}>
        <rect x="0" y="150" width="200" height="140" fill="#DDF870" fillOpacity="0.08" />
        <rect x="0" y="0" width="200" height="440" {...LINE} />
        <path d="M0 150H200M0 290H200M100 0V150M100 290V440" {...LINE} />
        <path d="M-1 220H201" {...NET} />
      </svg>}
    </>
  )
}

// ─── Hand-drawn circle around a word ────────────────────────────────────
export function Scribble({ children, color = '#DDF870' }) {
  return (
    <span className="relative inline-block px-2.5">
      {children}
      <svg aria-hidden="true" viewBox="0 0 300 120" preserveAspectRatio="none" className="pointer-events-none absolute -left-3.5 -top-2.5 h-[calc(100%+20px)] w-[calc(100%+28px)] overflow-visible">
        <path d="M20 70 C 10 25, 120 8, 200 14 C 280 20, 300 55, 270 88 C 230 118, 90 120, 40 98 C 8 84, 6 52, 60 30" fill="none" stroke={color} strokeWidth="5" strokeLinecap="round" />
      </svg>
    </span>
  )
}

// ─── Sticker: a taped-on handwritten note ───────────────────────────────
export function Sticker({ children, className = '', bob = true }) {
  return (
    <p className={`hand inline-block rounded-xl border-[1.5px] border-dashed border-border-strong bg-bg px-4 py-2 text-[1.9rem] text-coffee ${bob ? 'animate-bob' : '-rotate-6'} ${className}`}>
      {children}
    </p>
  )
}

// ─── Spinning round badge ───────────────────────────────────────────────
export function SpinBadge({ className = '' }) {
  return (
    <svg role="img" aria-label="Dink Over Coffee badge" viewBox="0 0 120 120" className={`animate-spin-slow ${className}`}>
      <circle cx="60" cy="60" r="56" fill="#DDF870" />
      <rect x="42" y="42" width="36" height="36" rx="10" transform="rotate(45 60 60)" fill="#003D30" />
      <defs><path id="doc-badge-ring" d="M60 60 m-40 0 a40 40 0 1 1 80 0 a40 40 0 1 1 -80 0" /></defs>
      <text fontFamily="Lexend, sans-serif" fontSize="12" fontWeight="700" fill="#003D30">
        <textPath href="#doc-badge-ring" textLength="246" lengthAdjust="spacing">DINK · OVER · COFFEE ·</textPath>
      </text>
    </svg>
  )
}

// ─── Loading ────────────────────────────────────────────────────────────
// A bouncing lime ball and a hand-lettered note. Announced to screen readers.
export function LoadingNote({ children = 'warming up…', className = '' }) {
  return (
    <div role="status" className={`flex items-center justify-center gap-3 py-2 ${className}`}>
      <span aria-hidden="true" className="h-3.5 w-3.5 animate-bounce rounded-full bg-lime shadow-[inset_0_0_0_1.5px_rgb(var(--color-text-primary)/0.25)] motion-reduce:animate-none" />
      <span className="hand text-[1.6rem] leading-none text-coffee">{children}</span>
    </div>
  )
}

// A soft placeholder shape while content loads.
export function Skeleton({ className = '', style }) {
  return <span aria-hidden="true" style={style} className={`block animate-pulse bg-border/50 motion-reduce:animate-none ${className}`} />
}
