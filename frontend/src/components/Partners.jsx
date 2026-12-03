import { useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { PARTNERS } from '../data/partners.js'
import { PartnerTile, claimLink } from './PartnerTile.jsx'

const COMMUNITY_URL = 'https://chat.whatsapp.com/CxCddkzBtqc2uARp4tcPDy?s=cl&p=i&mlu=3'

const STEPS = [
  { n: 1, title: 'Be a DoC member', desc: 'Perks are for members of the Dink Over Coffee club.' },
  { n: 2, title: 'Ask for the code', desc: 'Tap “Get member code” and we’ll send it to you on WhatsApp.' },
  { n: 3, title: 'Use it at checkout', desc: 'Apply the code on the partner’s website and enjoy.' },
]

function PartnerCard({ partner }) {
  return (
    <article id={partner.id} className="card flex flex-col gap-4 scroll-mt-24">
      <PartnerTile partner={partner} />
      <div className="flex-1">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-primary text-lg font-bold">{partner.name}</h2>
          <span className="text-3xs font-bold uppercase tracking-wide px-2 py-1 rounded-full bg-bg border border-border text-secondary">
            {partner.category}
          </span>
        </div>
        <p className="text-secondary text-sm font-medium mt-0.5">{partner.tagline}</p>
        <p className="text-muted text-sm mt-2 leading-relaxed">{partner.description}</p>
      </div>

      {/* Only what's specific to this brand -- the shared "how to claim"
          steps live once at the top of the page. */}
      {partner.offer ? (
        <div className="rounded-2xl bg-interactive/5 border border-interactive/20 px-4 py-3">
          <p className="text-3xs font-bold uppercase tracking-wide text-interactive">Member perk</p>
          <p className="text-primary text-base font-bold mt-0.5">{partner.offer}</p>
          {partner.howTo && <p className="text-muted text-xs mt-1 leading-relaxed">{partner.howTo}</p>}
        </div>
      ) : (
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-interactive/10 text-interactive text-xs font-semibold px-3 py-1">
            <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" aria-hidden="true"><polyline points="20 12 20 22 4 22 4 12"/><rect x="2" y="7" width="20" height="5"/><line x1="12" y1="22" x2="12" y2="7"/><path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z"/><path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z"/></svg>
            Member discount
          </span>
          {partner.howTo && <p className="text-muted text-xs mt-2 leading-relaxed">{partner.howTo}</p>}
        </div>
      )}

      <div className="grid grid-cols-[1.45fr_1fr] gap-2">
        <a
          href={claimLink(partner)} target="_blank" rel="noopener noreferrer"
          className="inline-flex items-center justify-center whitespace-nowrap rounded-2xl bg-interactive text-inverse px-2 py-2.5 text-sm font-semibold active:scale-[.98] transition ease-spring"
        >
          Get member code
        </a>
        <a
          href={partner.url} target="_blank" rel="noopener noreferrer"
          className="btn-ghost justify-center whitespace-nowrap px-2"
        >
          Visit site ↗
        </a>
      </div>
    </article>
  )
}

export default function Partners() {
  const { hash } = useLocation()

  // Arriving from a landing-page tile (/partners#attivi): bring that card
  // into view; otherwise start at the top.
  useEffect(() => {
    const el = hash && document.getElementById(decodeURIComponent(hash.slice(1)))
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    else window.scrollTo(0, 0)
  }, [hash])

  useEffect(() => {
    const prev = document.title
    document.title = 'Partners & Member Perks | Dink Over Coffee'
    return () => { document.title = prev }
  }, [])

  return (
    <div className="space-y-10">
      {/* Intro */}
      <header className="space-y-3">
        <p className="text-muted text-3xs uppercase tracking-[0.3em] font-medium">Partners & member perks</p>
        <h1 className="text-primary text-[clamp(1.7rem,5vw,2.4rem)] font-extrabold leading-tight tracking-tight">
          Brands that back the Dink Over Coffee community.
        </h1>
        <p className="text-muted text-sm md:text-base leading-relaxed">
          These partners support Dink Over Coffee and give our members exclusive discounts, on the gear, hydration and recovery that keep you on court.
        </p>
      </header>

      {/* How it works */}
      <section aria-labelledby="how-perks-work">
        <h2 id="how-perks-work" className="sr-only">How member perks work</h2>
        <ol className="grid sm:grid-cols-3 gap-3">
          {STEPS.map(s => (
            <li key={s.n} className="card-compact px-4 py-3.5 flex gap-3">
              <span className="w-7 h-7 shrink-0 rounded-full bg-interactive text-inverse text-xs font-bold flex items-center justify-center">{s.n}</span>
              <div>
                <p className="text-primary text-sm font-bold">{s.title}</p>
                <p className="text-muted text-xs mt-0.5 leading-relaxed">{s.desc}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* Partners */}
      <section aria-label="Partners" className="grid sm:grid-cols-2 gap-4">
        {PARTNERS.map(p => <PartnerCard key={p.id} partner={p} />)}
      </section>

      {/* Not a member / become a partner */}
      <section className="grid sm:grid-cols-2 gap-4">
        <div className="card-compact px-5 py-5">
          <p className="text-primary font-bold">Not a member yet?</p>
          <p className="text-muted text-sm mt-1 leading-relaxed">Come play first, then ask us about membership in the community group.</p>
          <div className="flex flex-wrap gap-2 mt-3">
            <Link to="/events" className="text-sm font-semibold text-interactive">Book a session →</Link>
            <a href={COMMUNITY_URL} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-interactive">Join the community →</a>
          </div>
        </div>
        <div className="card-compact px-5 py-5">
          <p className="text-primary font-bold">Want to partner with us?</p>
          <p className="text-muted text-sm mt-1 leading-relaxed">We&apos;re a growing community of regular players in South Bangalore. Let&apos;s talk.</p>
          <a href="mailto:connect@dinkovercoffee.com?subject=Partnering%20with%20Dink%20Over%20Coffee" className="inline-block mt-3 text-sm font-semibold text-interactive">connect@dinkovercoffee.com →</a>
        </div>
      </section>
    </div>
  )
}
