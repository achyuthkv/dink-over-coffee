// First: moves auth email landings to the right page before anything reads the address.
import './lib/authLanding.js'
import React, { lazy, Suspense } from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import App from './App.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'
import AdminLayout from './admin/AdminLayout.jsx'
import ResetPassword from './admin/ResetPassword.jsx'
import './index.css'

const HostApp = lazy(() => import('./host/HostApp.jsx'))
const Loading = () => <div className="min-h-screen bg-bg" />

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErrorBoundary>
      <BrowserRouter>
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
