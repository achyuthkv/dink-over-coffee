import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { SiteHeader, SiteFooter, CourtLines } from '../components/brand.jsx'
import { LaddersMark, useLaddersTab } from '../components/LaddersLogo.jsx'
import { FORMATS, planEvent, GAME_MINUTES } from '../lib/formats.js'
import { useClubs } from '../lib/useClubs.js'
import { DOC_COMMUNITY } from '../lib/communities.js'
import { playladderOrigin } from '../lib/site.js'

// The product page for Playladder (playladder.in/, or /ladders on
// dinkovercoffee.com before it has its domain), the tool other groups use to run
// their own events. High intensity, like Shop: one forest hero, then plain
// cards. The planner demo runs the real planner, so its numbers are honest.

const START = '/host?start=1'

const pageHost = () => playladderOrigin().replace(/^https?:\/\/(www\.)?/, '')

const steps = () => [
  ['Get your club page', `Ask for a page at ${pageHost()}/c/your-club. We approve each club by hand, so the list stays real.`],
  ['Plan the event', 'Pick a format, your courts and how long you have. The planner fits the rounds and makes the draw.'],
  ['Share the sign-up link', 'Players add their name and phone. DUPR IDs are asked for only when the event goes to DUPR.'],
  ['Play', 'Players enter scores from the court link. Standings update live, and the DUPR upload file is one tap.']
]

const FAQ = [
  ['Do players need an account?', 'No. They join with the sign-up link and score with the court link. Only hosts sign in.'],
  ['Does every event have to go to DUPR?', 'No. Turn DUPR on for an event and it asks for DUPR IDs and gives you the upload file. Leave it off to play for fun.'],
  ['What goes on our club page?', 'Your events, live standings, results and podiums, at one link you can pin in the group chat.']
]

export default function LaddersPage() {
  const clubs = useClubs()
  const others = (clubs || []).filter(c => c.slug !== DOC_COMMUNITY)
  useLaddersTab('Playladder · Run pickleball ladders for your group')

  return (
    <div className="flex min-h-screen flex-col overflow-x-hidden bg-bg">
      <SiteHeader tagline={null} />
      <main className="flex-1">
        <section className="mx-auto max-w-[1360px] px-4 pt-6 sm:px-8 sm:pt-8">
          <div className="on-block block-panel relative isolate grid gap-10 overflow-hidden p-7 sm:p-12 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-center lg:gap-12 lg:p-14">
            <CourtLines phone={false} />
            <div className="flex flex-col gap-5">
              <p className="hand -mb-2 -rotate-2 self-start text-[1.9rem] text-[#A8EDD0]">born at Dink Over Coffee</p>
              <h1 className="display-xl max-w-[640px]">Run the ladder. Skip the spreadsheet.</h1>
              <p className="max-w-[560px] text-[15px] leading-[1.7] text-on-block-muted">
                Tools for pickleball groups. Plan the draw around your courts and time, take sign-ups with a link, let players score from the court, and show live standings on your own club page.
              </p>
              <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                <Link to={START} className="btn-paper min-h-[56px] px-7">Get started</Link>
                <Link to="/clubs" className="py-2 text-[15px] font-bold text-[#A8EDD0] underline underline-offset-4 hover:text-on-block">See clubs using it</Link>
              </div>
              <p className="text-sm text-on-block-muted">Already hosting? <Link to="/host" className="font-bold text-[#A8EDD0] underline underline-offset-4 hover:text-on-block">Sign in</Link></p>
            </div>
            <PhoneMock />
          </div>
        </section>

        <div className="mx-auto max-w-[1080px] px-5 pb-16 sm:px-8">
          <PlannerDemo />

          <section className="mt-16">
            <p className="eyebrow text-secondary">How it works</p>
            <h2 className="heading-lg mt-1 text-primary">From group chat to standings</h2>
            <ol className="mt-6 grid gap-3 sm:grid-cols-2">
              {steps().map(([title, body], i) => (
                <li key={title} className="card flex gap-4">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-interactive text-base font-black text-inverse">{i + 1}</span>
                  <span>
                    <span className="block text-[17px] font-extrabold text-primary">{title}</span>
                    <span className="mt-1 block text-[15px] leading-[1.6] text-muted">{body}</span>
                  </span>
                </li>
              ))}
            </ol>
          </section>

          <section className="mt-16">
            <p className="eyebrow text-secondary">Formats</p>
            <h2 className="heading-lg mt-1 text-primary">Five ways to play</h2>
            <p className="mt-3 max-w-[640px] text-[15px] text-muted">Any format can be a DUPR event or just for fun. Rotating and Americano can also be played in groups, with a final.</p>
            <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {Object.entries(FORMATS).map(([id, f]) => (
                <div key={id} className="card">
                  <p className="text-[17px] font-extrabold text-primary">{f.label}</p>
                  <p className="mt-1 text-[15px] leading-[1.6] text-muted">{f.blurb}</p>
                </div>
              ))}
              <div className="card border-border-strong">
                <p className="text-[17px] font-extrabold text-primary">Groups and a final</p>
                <p className="mt-1 text-[15px] leading-[1.6] text-muted">For Rotating or Americano. Groups play on their own courts, then the top of each group meet in a final for the title while the rest play a plate final.</p>
              </div>
            </div>
          </section>

          <section className="mt-16">
            <p className="eyebrow text-secondary">Questions</p>
            <h2 className="heading-lg mt-1 text-primary">Good to know</h2>
            <div className="mt-6 space-y-3">
              {FAQ.map(([q, a]) => (
                <details key={q} className="card group">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-[17px] font-extrabold text-primary [&::-webkit-details-marker]:hidden">
                    {q}
                    <svg aria-hidden="true" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" viewBox="0 0 24 24" className="shrink-0 transition group-open:rotate-45"><path d="M12 5v14M5 12h14" /></svg>
                  </summary>
                  <p className="mt-2 text-[15px] leading-[1.6] text-muted">{a}</p>
                </details>
              ))}
            </div>
          </section>

          {others.length > 0 && (
            <section className="mt-16">
              <p className="eyebrow text-secondary">On Playladder</p>
              <h2 className="heading-lg mt-1 text-primary">Clubs already playing</h2>
              <div className="mt-6 flex flex-wrap gap-2.5">
                {others.slice(0, 12).map(c => (
                  <Link key={c.slug} to={`/c/${c.slug}`} className="btn-ghost">{c.name}{c.city ? <span className="font-normal text-muted"> · {c.city}</span> : null}</Link>
                ))}
                <Link to="/clubs" className="btn-ghost">All clubs</Link>
              </div>
            </section>
          )}

          <section className="card mt-16 text-center">
            <h2 className="heading-md text-primary">Your next ladder, sorted</h2>
            <p className="mx-auto mt-2 max-w-[520px] text-[15px] text-muted">Create an account, ask for your club page, and run your first event this week.</p>
            <Link to={START} className="btn-primary mt-5">Get started</Link>
            <p className="mt-3 text-sm text-muted">Already hosting? <Link to="/host" className="font-bold text-secondary underline underline-offset-4">Sign in</Link></p>
          </section>
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}

// ── The product, on a phone ─────────────────────────────────────────────
// A club page as players see it mid-event: live standings and the game on
// court. Fixed art in the light theme, so raw hex is used.
const MOCK_ROWS = [
  [1, 'Asha', '4–0', '+19'],
  [2, 'Kabir', '3–1', '+11'],
  [3, 'Meera', '3–1', '+6'],
  [4, 'Rohan', '2–2', '0'],
  [5, 'Isha', '1–3', '−8']
]

function PhoneMock() {
  return (
    <div role="img" aria-label="A club page on Playladder: live standings in round 4, with the game on court 1" className="mx-auto w-full max-w-[320px] lg:mr-0">
      <div aria-hidden="true" className="rounded-[46px] bg-[#0A1410] p-2.5 shadow-[0_30px_60px_-20px_rgb(0_0_0/0.55)] ring-1 ring-[#A8EDD0]/20">
        <div className="overflow-hidden rounded-[38px] bg-[#FBF8EF] text-[#003D30]">
          <div className="flex items-center justify-between border-b border-[#CED3BE] px-5 pb-3 pt-5">
            <span className="flex items-center gap-2 text-[13px] font-extrabold">
              <span className="grid h-6 w-6 place-items-center rounded-md bg-[#A8EDD0] text-[9px] font-black">RP</span>
              Riverside Picklers
            </span>
            <LaddersMark className="h-5 w-5" />
          </div>
          <div className="px-5 pb-5 pt-4">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#00805F]">Rotating doubles</p>
            <p className="mt-0.5 text-[19px] font-black leading-tight">Thursday ladder</p>
            <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[#003D30] px-2.5 py-1 text-[11px] font-bold text-[#F3EEDF]">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#DDF870] motion-reduce:animate-none" />Live · Round 4
            </span>
            <div className="mt-4 overflow-hidden rounded-[18px] border-[1.5px] border-[#CED3BE]">
              <div className="grid grid-cols-[1.5rem_1fr_2.5rem_2.25rem] gap-1 border-b-[1.5px] border-[#CED3BE] px-3 py-2 text-[9px] font-bold uppercase tracking-[0.08em] text-[#3C5A50]">
                <span>#</span><span>Player</span><span className="text-center">W–L</span><span className="text-right">+/−</span>
              </div>
              {MOCK_ROWS.map(([rank, name, wl, pd]) => (
                <div key={name} className={`grid grid-cols-[1.5rem_1fr_2.5rem_2.25rem] items-center gap-1 border-b border-[#CED3BE] px-3 py-2 text-[13px] tabular-nums last:border-0 ${name === 'Kabir' ? 'bg-[#A8EDD0]/60' : ''}`}>
                  <span className="text-[11px] font-bold text-[#3C5A50]">{rank}</span>
                  <span className="truncate font-bold">{name}</span>
                  <span className="text-center font-extrabold">{wl}</span>
                  <span className={`text-right text-[12px] font-bold ${pd.startsWith('+') ? 'text-[#00805F]' : 'text-[#3C5A50]'}`}>{pd}</span>
                </div>
              ))}
            </div>
            <p className="mt-4 text-[12px] font-extrabold">Round 4 <span className="font-semibold text-[#3C5A50]">· on court now</span></p>
            <div className="mt-1.5 flex items-center gap-2 rounded-[14px] border-[1.5px] border-[#CED3BE] px-3 py-2.5 text-[12px]">
              <span className="w-5 shrink-0 text-[10px] font-bold text-[#3C5A50]">C1</span>
              <span className="min-w-0 flex-1 text-right font-extrabold leading-tight">Asha &amp; Kabir</span>
              <span className="shrink-0 font-black tabular-nums">11–7</span>
              <span className="min-w-0 flex-1 font-medium leading-tight text-[#3C5A50]">Rohan &amp; Isha</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

// ── Try the planner ─────────────────────────────────────────────────────
const TIMES = [60, 90, 120, 180]
const fmtTime = (m) => (m < 60 ? `${m} min` : m % 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m / 60} ${m === 60 ? 'hour' : 'hours'}`)

function Stepper({ label, value, set, min, max }) {
  return (
    <div>
      <p className="text-sm font-bold text-primary">{label}</p>
      <div className="mt-2 flex items-center gap-3">
        <button type="button" aria-label={`Fewer ${label.toLowerCase()}`} disabled={value <= min} onClick={() => set(value - 1)}
          className="grid h-11 w-11 place-items-center rounded-full border-[1.5px] border-border-strong text-xl font-bold text-primary disabled:opacity-30">−</button>
        <span className="w-10 text-center text-2xl font-black tabular-nums text-primary" aria-live="polite">{value}</span>
        <button type="button" aria-label={`More ${label.toLowerCase()}`} disabled={value >= max} onClick={() => set(value + 1)}
          className="grid h-11 w-11 place-items-center rounded-full border-[1.5px] border-border-strong text-xl font-bold text-primary disabled:opacity-30">+</button>
      </div>
    </div>
  )
}

function PlannerDemo() {
  const [format, setFormat] = useState('rotating')
  const [players, setPlayers] = useState(16)
  const [courts, setCourts] = useState(3)
  const [minutes, setMinutes] = useState(120)

  const f = FORMATS[format]
  const teams = !!f.fixedTeams
  const units = teams ? Math.floor(players / 2) : players
  const gameMinutes = GAME_MINUTES[11]
  const plan = useMemo(() => planEvent({ format, units, courts, minutes, gameMinutes }), [format, units, courts, minutes, gameMinutes])
  const best = plan.recommended
  const fewerCourts = best && best.courts < courts
  const who = teams ? 'team' : 'player'

  let line = null
  if (best && best.rounds > 0) {
    const bits = []
    if (format === 'kotc') bits.push('Winners move up a court every round')
    else if (best.completesRotation) bits.push(format === 'singles' || teams ? `Every ${who} meets every other ${who}` : 'Everyone partners everyone once')
    if (fewerCourts) bits.push(`${courts - best.courts} ${courts - best.courts === 1 ? 'court' : 'courts'} free`)
    line = bits.join(' · ')
  }

  return (
    <section className="mt-12" aria-labelledby="planner-title">
      <p className="eyebrow text-secondary">Try the planner</p>
      <h2 id="planner-title" className="heading-lg mt-1 text-primary">Your courts, your time</h2>
      <p className="mt-3 max-w-[640px] text-[15px] text-muted">Tell it who&apos;s coming and how long you have. It works out the rounds, who sits out and how many games everyone gets.</p>
      <div className="mt-6 grid gap-4 lg:grid-cols-[1.3fr_1fr]">
        <div className="card space-y-6">
          <div>
            <p className="text-sm font-bold text-primary">Format</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {Object.entries(FORMATS).map(([id, x]) => (
                <button key={id} type="button" aria-pressed={format === id} onClick={() => setFormat(id)}
                  className={`min-h-[44px] rounded-full px-4 text-sm font-bold ${format === id ? 'bg-interactive text-inverse' : 'border-[1.5px] border-border text-primary'}`}>{x.short}</button>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap gap-x-10 gap-y-5">
            <Stepper label="Players" value={players} set={setPlayers} min={2} max={48} />
            <Stepper label="Courts" value={courts} set={setCourts} min={1} max={8} />
          </div>
          <div>
            <p className="text-sm font-bold text-primary">Time</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {TIMES.map(m => (
                <button key={m} type="button" aria-pressed={minutes === m} onClick={() => setMinutes(m)}
                  className={`min-h-[44px] rounded-full px-4 text-sm font-bold ${minutes === m ? 'bg-interactive text-inverse' : 'border-[1.5px] border-border text-primary'}`}>{fmtTime(m)}</button>
              ))}
            </div>
          </div>
        </div>

        <div className="on-block flex flex-col justify-center gap-4 rounded-[28px] bg-block p-6 text-on-block shadow-[var(--block-edge)] sm:p-8" aria-live="polite">
          {best && best.rounds > 0 ? (
            <>
              <p className="eyebrow text-[#A8EDD0]">{f.label}{teams ? ` · ${units} teams` : ''}</p>
              <div className="grid grid-cols-2 gap-4">
                <Figure value={best.rounds} label="rounds" />
                <Figure value={best.gamesEach} label={`games per ${who}`} />
                <Figure value={best.courts} label={best.courts === 1 ? 'court in use' : 'courts in use'} />
                <Figure value={best.sittingOut} label="sitting out a round" />
              </div>
              {line && <p className="text-sm leading-[1.6] text-on-block-muted">{line}.</p>}
            </>
          ) : (
            <p className="text-[15px] leading-[1.6]">
              {format === 'singles' ? 'Add at least two players to fill a court.' : teams ? 'Add at least four players, two teams, to fill a court.' : 'Add players: a doubles game needs four.'}
            </p>
          )}
          <Link to={START} className="btn-paper mt-1">Plan a real one</Link>
        </div>
      </div>
    </section>
  )
}

function Figure({ value, label }) {
  return (
    <div>
      <p className="text-[clamp(2rem,4vw,2.75rem)] font-black leading-none tabular-nums">{value}</p>
      <p className="mt-1 text-xs text-on-block-muted">{label}</p>
    </div>
  )
}
