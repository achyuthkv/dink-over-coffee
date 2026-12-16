import { Link } from 'react-router-dom'
import { SiteHeader, SiteFooter, Diamond } from './brand.jsx'
import { isPlayladderHost } from '../lib/site.js'

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col bg-bg">
      <SiteHeader tagline={null} />
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center px-6 py-14 text-center">
        <img src="/photos/ball-on-line.jpg" alt="" className="mb-8 aspect-[16/9] w-full max-w-md rounded-[28px] object-cover object-[60%_center]" />
        <p className="hand -rotate-3 text-[2.2rem] text-coffee">out! that one landed long</p>
        <h1 className="mt-2 flex items-center gap-3 text-[clamp(5rem,16vw,9rem)] font-black leading-none text-primary">
          4<Diamond size={84} className="dark:[&_rect]:fill-lime" color="#00B08A" />4
        </h1>
        <p className="mt-4 max-w-sm text-[15px] leading-7 text-muted">This page doesn&apos;t exist. Let&apos;s call a re-serve.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link to="/" className="btn-primary">Go home</Link>
          {!isPlayladderHost() && <Link to="/events" className="btn-ghost min-h-[52px] uppercase tracking-[0.1em]">Book a session</Link>}
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}
