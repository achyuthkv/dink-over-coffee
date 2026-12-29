import { lazy, Suspense, useEffect } from 'react'
import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import Landing from './components/Landing.jsx'
import RegisterTab from './components/RegisterTab.jsx'
import ShopTab from './components/ShopTab.jsx'
import LiveTab from './components/LiveTab.jsx'
import FameTab from './components/FameTab.jsx'
import Terms from './components/Terms.jsx'
import Privacy from './components/Privacy.jsx'
import NotFound from './components/NotFound.jsx'
import { SiteHeader, SiteFooter } from './components/brand.jsx'
import { isPlayladderHost } from './lib/site.js'
import CelebrationLayer from './components/celebration/CelebrationLayer.jsx'

// Community pages (other groups' ladders) load on demand.
const CommunityPage = lazy(() => import('./pages/Community.jsx').then(m => ({ default: m.CommunityPage })))
const EventPage = lazy(() => import('./pages/Community.jsx').then(m => ({ default: m.EventPage })))
const ClubsPage = lazy(() => import('./pages/Community.jsx').then(m => ({ default: m.ClubsPage })))
const LaddersPage = lazy(() => import('./pages/Ladders.jsx'))
const JoinPage = lazy(() => import('./pages/JoinScore.jsx').then(m => ({ default: m.JoinPage })))
const ScorePage = lazy(() => import('./pages/JoinScore.jsx').then(m => ({ default: m.ScorePage })))
const lazyPage = (el) => <Suspense fallback={<div className="min-h-screen bg-bg" />}>{el}</Suspense>

// Inner pages: the brand top bar and footer around a calmer, narrower
// content column. Task pages (booking, scores) stay quiet by design —
// see docs/design-principles.md.
function PageLayout({ children }) {
  return (
    <div className="flex min-h-full flex-col bg-bg">
      <SiteHeader tagline={null} />
      <main className="mx-auto w-full max-w-2xl flex-1 px-5 pb-16 pt-8 sm:px-6 md:px-8">
        {children}
      </main>
      <SiteFooter />
    </div>
  )
}

// The page's address on playladder.in, for search engines (index.html
// names dinkovercoffee.com).
function useCanonical(on) {
  const { pathname } = useLocation()
  useEffect(() => {
    if (!on) return
    document.querySelector('link[rel="canonical"]')?.setAttribute('href', window.location.origin + pathname)
  }, [on, pathname])
}

export default function App() {
  // On playladder.in the product page is the home page.
  const playladder = isPlayladderHost()
  useCanonical(playladder)
  return (
    <>
    <Routes>
      <Route path="/" element={playladder ? lazyPage(<LaddersPage />) : <Landing />} />
      <Route path="/events" element={<PageLayout><RegisterTab /></PageLayout>} />
      <Route path="/shop" element={<PageLayout><ShopTab /></PageLayout>} />
      <Route path="/live" element={<PageLayout><LiveTab /></PageLayout>} />
      <Route path="/fame" element={<PageLayout><FameTab /></PageLayout>} />
      <Route path="/tournament" element={<Navigate to="/live" replace />} />
      <Route path="/ladders" element={playladder ? <Navigate to="/" replace /> : lazyPage(<LaddersPage />)} />
      <Route path="/clubs" element={<PageLayout>{lazyPage(<ClubsPage />)}</PageLayout>} />
      <Route path="/c/:slug" element={lazyPage(<CommunityPage />)} />
      <Route path="/c/:slug/:eventId" element={lazyPage(<EventPage />)} />
      <Route path="/join/:eventId" element={lazyPage(<JoinPage />)} />
      <Route path="/score/:eventId" element={lazyPage(<ScorePage />)} />
      <Route path="/terms" element={<Terms />} />
      <Route path="/privacy" element={<Privacy />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
    {/* Holiday themes are a Dink Over Coffee thing; Playladder stays plain. */}
    {!playladder && <CelebrationLayer />}
    </>
  )
}
