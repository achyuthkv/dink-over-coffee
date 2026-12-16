import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { SiteHeader, SiteFooter, CourtLines } from '../components/brand.jsx'
import LaddersLogo, { useLaddersTab } from '../components/LaddersLogo.jsx'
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
          <div className="on-block block-panel relative isolate flex flex-col gap-5 p-7 sm:p-12 lg:p-14">
            <CourtLines />
            <p className="hand -mb-3 -rotate-3 self-end text-[2.1rem] text-lime">built on our own courts</p>
            <LaddersLogo size="lg" onBlock className="self-start" />
            <h1 className="display-xl max-w-[900px]">Run the ladder. Skip the spreadsheet.</h1>
            <p className="max-w-[600px] text-[15px] leading-[1.7] text-on-block-muted">
              Tools for pickleball groups. Plan the draw around your courts and time, take sign-ups with a link, let players score from the court, and show live standings on your own club page.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link to={START} className="btn-lime min-h-[56px] text-base">Get started</Link>
              <Link to="/clubs" className="inline-flex min-h-[56px] items-center justify-center rounded-full border-[1.5px] border-[#A8EDD0] bg-block px-6 text-sm font-extrabold uppercase tracking-[0.1em] text-[#A8EDD0] transition hover:bg-[#A8EDD0] hover:text-[#003D30]">See clubs using it</Link>
            </div>
            <p className="text-sm text-on-block-muted">Already hosting? <Link to="/host" className="font-bold text-[#A8EDD0] underline underline-offset-4 hover:text-lime">Sign in</Link></p>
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
          <Link to={START} className="btn-lime mt-1">Plan a real one</Link>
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
