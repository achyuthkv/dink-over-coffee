// First: moves auth email landings to the right page before anything reads the address.
import './lib/authLanding.js'
import React, { lazy, Suspense, useEffect } from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom'
import App from './App.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'
import AdminLayout from './admin/AdminLayout.jsx'
import ResetPassword from './admin/ResetPassword.jsx'
import './index.css'
import { siteRedirect } from './lib/site.js'

const HostApp = lazy(() => import('./host/HostApp.jsx'))
const Loading = () => <div className="min-h-screen bg-bg" />

// Playladder pages on dinkovercoffee.com move to playladder.in once it has
// its domain, and club pages on playladder.in move back (lib/site.js).
// In-app links count too: a link on dinkovercoffee.com to a club page or
// /host leaves for playladder.in instead of opening the page here.
function SiteGuard() {
  const { pathname, search, hash } = useLocation()
  useEffect(() => {
    const to = siteRedirect(window.location)
    if (to) window.location.replace(to)
  }, [pathname, search, hash])
  return null
}

const away = siteRedirect(window.location)
if (away) window.location.replace(away)
else {
  ReactDOM.createRoot(document.getElementById('root')).render(
    <React.StrictMode>
      <ErrorBoundary>
        <BrowserRouter>
          <SiteGuard />
          <Routes>
            <Route path="/admin/reset" element={<ResetPassword />} />
            <Route path="/admin/*" element={<AdminLayout />} />
            <Route path="/host/*" element={<Suspense fallback={<Loading />}><HostApp /></Suspense>} />
            <Route path="*" element={<App />} />
          </Routes>
        </BrowserRouter>
      </ErrorBoundary>
    </React.StrictMode>
  )
}
