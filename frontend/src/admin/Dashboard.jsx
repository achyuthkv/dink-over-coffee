import { useEffect, useState, useMemo, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { supabase } from '../supabase.js'
import SessionForm from './SessionForm.jsx'
import PlayerList from './PlayerList.jsx'
import UpiAccounts from './UpiAccounts.jsx'
import Celebrations from './Celebrations.jsx'
import Waivers from './Waivers.jsx'
import Finances from './Finances.jsx'
import Venues from './Venues.jsx'
import ShopOrders from './ShopOrders.jsx'
import Security from './Security.jsx'
import Ladders from './Ladders.jsx'
import Communities from './Communities.jsx'
import ShareSessionModal from './ShareSessionModal.jsx'
import AdminNav, { navItems, ICONS } from './AdminNav.jsx'

function DateStrip({ selectedDate, onSelect, sessionDates, onNew }) {
  const scrollRef = useRef(null)
  const selectedRef = useRef(null)
  const [viewMonth, setViewMonth] = useState(() => {
    const d = new Date(selectedDate + 'T00:00:00')
    return { year: d.getFullYear(), month: d.getMonth() }
  })

  const days = useMemo(() => {
    const { year, month } = viewMonth
    const daysInMonth = new Date(year, month + 1, 0).getDate()
    const result = []
    for (let d = 1; d <= daysInMonth; d++) {
      result.push(new Date(year, month, d))
    }
    return result
  }, [viewMonth])

  const didMount = useRef(false)
  useEffect(() => {
    if (!didMount.current) {
      didMount.current = true
      requestAnimationFrame(() => {
        if (selectedRef.current && scrollRef.current) {
          const container = scrollRef.current
          const el = selectedRef.current
          container.scrollLeft = el.offsetLeft - container.offsetWidth / 2 + el.offsetWidth / 2
        }
      })
    }
  }, [])

  useEffect(() => {
    requestAnimationFrame(() => {
      if (selectedRef.current && scrollRef.current) {
        const container = scrollRef.current
        const el = selectedRef.current
        container.scrollLeft = el.offsetLeft - container.offsetWidth / 2 + el.offsetWidth / 2
      }
    })
  }, [viewMonth])

  function prevMonth() {
    setViewMonth(v => {
      const m = v.month === 0 ? 11 : v.month - 1
      const y = v.month === 0 ? v.year - 1 : v.year
      const lastDay = new Date(y, m + 1, 0).getDate()
      onSelect(`${y}-${String(m + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`)
      return { year: y, month: m }
    })
  }

  function nextMonth() {
    setViewMonth(v => {
      const m = v.month === 11 ? 0 : v.month + 1
      const y = v.month === 11 ? v.year + 1 : v.year
      onSelect(`${y}-${String(m + 1).padStart(2, '0')}-01`)
      return { year: y, month: m }
    })
  }

  function goToToday() {
    const n = new Date()
    const todayStr = `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`
    setViewMonth({ year: n.getFullYear(), month: n.getMonth() })
    onSelect(todayStr)
  }

  const dayNames = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']
  const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
  const now = new Date()
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  const isCurrentMonth = viewMonth.year === new Date().getFullYear() && viewMonth.month === new Date().getMonth()

  return (
    <div className="mb-6">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-primary font-bold text-lg lg:text-2xl">Schedule</h1>
        <div className="flex items-center gap-1">
          {!isCurrentMonth && (
            <button onClick={goToToday} className="text-2xs text-interactive font-medium px-2 py-1 rounded-full active:opacity-70 transition mr-1">
              Today
            </button>
          )}
          <button onClick={prevMonth} className="w-7 h-7 flex items-center justify-center rounded-full text-muted active:bg-bg transition">
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><polyline points="15 18 9 12 15 6"/></svg>
          </button>
          <span className="text-primary text-sm font-semibold min-w-[120px] text-center">{monthNames[viewMonth.month]} {viewMonth.year}</span>
          <button onClick={nextMonth} className="w-7 h-7 flex items-center justify-center rounded-full text-muted active:bg-bg transition">
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><polyline points="9 18 15 12 9 6"/></svg>
          </button>
          {/* Wide screens: the new-session button sits here instead of floating. */}
          <button onClick={onNew} className="btn-primary ml-4 hidden lg:inline-flex items-center gap-2 px-5 text-sm">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            New session
          </button>
        </div>
      </div>
      <div ref={scrollRef} className="flex gap-1.5 overflow-x-auto pb-2 scrollbar-hide -mx-5 px-5 lg:mx-0 lg:px-0">
        {days.map(d => {
          const ds = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
          const isSelected = ds === selectedDate
          const isToday = ds === today
          const hasSession = sessionDates.has(ds)
          return (
            <button
              key={ds}
              ref={isSelected ? selectedRef : null}
              onClick={() => onSelect(ds)}
              className={`flex flex-col items-center shrink-0 w-[52px] py-2 rounded-xl transition ease-spring
                ${isSelected ? 'bg-interactive text-inverse' : 'text-primary'}
                ${!isSelected && isToday ? 'border-2 border-interactive' : !isSelected ? 'border border-border' : ''}
                active:scale-[.98]
              `}
            >
              <span className={`text-3xs font-semibold tracking-wide ${isSelected ? 'text-inverse/70' : 'text-muted'}`}>
                {dayNames[d.getDay()]}
              </span>
              <span className={`text-lg font-bold mt-0.5`}>
                {d.getDate()}
              </span>
              {hasSession && !isSelected && (
                <span className="w-1.5 h-1.5 rounded-full bg-interactive mt-0.5" />
              )}
              {hasSession && isSelected && (
                <span className="w-1.5 h-1.5 rounded-full bg-inverse/60 mt-0.5" />
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}

// The phone menu: every section but the schedule (the home screen).
function ManageMenu({ open, onClose, pending, onGo, onLogout }) {
  if (!open) return null
  const items = navItems(pending).filter(i => i.id !== 'schedule')
  return (
    <>
      <div className="fixed inset-0 z-40" onClick={onClose} />
      <div className="dropdown-in absolute right-0 top-11 z-50 w-64 card-compact shadow-lg overflow-hidden">
        <div className="py-1.5">
          {items.map(item => (
            <button
              key={item.id}
              onClick={() => { onGo(item.id); onClose() }}
              className="w-full flex items-center gap-3 px-4 py-2.5 text-left text-sm text-primary active:bg-bg transition"
            >
              <span className="w-7 h-7 rounded-full bg-interactive/10 text-interactive flex items-center justify-center shrink-0">{ICONS[item.id]}</span>
              <span className="flex-1 min-w-0">
                <span className="block font-medium truncate">{item.badge ? `${item.label} (${item.badge})` : item.label}</span>
                {item.hint && <span className="block text-2xs text-muted truncate">{item.hint}</span>}
              </span>
            </button>
          ))}
        </div>
        <div className="border-t border-border py-1.5">
          <button
            onClick={() => { onLogout(); onClose() }}
            className="w-full flex items-center gap-3 px-4 py-2.5 text-left text-sm text-muted active:bg-bg transition"
          >
            <span className="w-7 h-7 rounded-full bg-bg flex items-center justify-center shrink-0">{ICONS.logout}</span>
            <span className="font-medium">Log out</span>
          </button>
        </div>
      </div>
    </>
  )
}

function SessionCard({ session, showDate, playerCount, paidCount, onViewPlayers, onEdit, onDuplicate, onToggleActive, onDelete, onExport, onShare }) {
  const [expanded, setExpanded] = useState(false)
  const total = Number(session.max_slots || 0)

  return (
    <div className="card-compact overflow-hidden">
      <button
        type="button"
        onClick={() => onViewPlayers(session)}
        className="w-full text-left px-5 py-4"
      >
        <div className="flex items-start justify-between">
          <div className="min-w-0">
            <div className="text-interactive font-bold text-base">
              {showDate && session.date && <span>{new Date(session.date + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })} · </span>}
              {session.time}
            </div>
            <div className="text-primary font-semibold text-sm mt-0.5 truncate">{session.title || session.venue}</div>
          </div>
          <div className="text-right shrink-0 ml-3">
            <div className="text-primary font-bold text-base">{playerCount}<span className="text-muted font-normal">/{total}</span></div>
            <div className="text-3xs text-muted uppercase tracking-wide">Players</div>
          </div>
        </div>
        <div className="flex items-center gap-2 mt-3 flex-wrap">
          {session.venue && (
            <span className="inline-flex items-center gap-1 text-2xs font-medium text-primary bg-bg border border-border px-2.5 py-1 rounded-full">
              {session.venue}
            </span>
          )}
          {session.event_type === 'dupr' && (
            <span className="text-3xs font-bold uppercase tracking-wide text-tertiary bg-tertiary/10 px-2 py-1 rounded-full">DUPR</span>
          )}
          {session.event_type === 'dupr_doubles' && (
            <span className="text-3xs font-bold uppercase tracking-wide text-tertiary bg-tertiary/10 px-2 py-1 rounded-full">DUPR Doubles</span>
          )}
          {session.event_type === 'dupr_teams' && (
            <span className="text-3xs font-bold uppercase tracking-wide text-tertiary bg-tertiary/10 px-2 py-1 rounded-full">DUPR Teams</span>
          )}
          {session.event_type === 'non_pickleball' && (
            <span className="text-3xs font-bold uppercase tracking-wide text-interactive bg-interactive/10 px-2 py-1 rounded-full">Event</span>
          )}
          {paidCount != null && (
            <span className={paidCount === playerCount ? 'badge-success' : 'badge-warning'}>
              {paidCount}/{playerCount} paid
            </span>
          )}
        </div>
      </button>

      <div className="border-t border-border px-5 py-3 flex items-center justify-between">
        <span className={`text-2xs font-medium ${session.active ? 'text-success' : 'text-muted'}`}>
          {session.active ? 'Active' : 'Inactive'}
        </span>
        <button
          type="button"
          onClick={() => setExpanded(v => !v)}
          className="text-2xs text-muted font-medium flex items-center gap-1 active:opacity-70 transition"
        >
          Actions
          <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" className={`transition-transform ${expanded ? 'rotate-180' : ''}`}><polyline points="6 9 12 15 18 9"/></svg>
        </button>
      </div>

      {expanded && (
        <div className="border-t border-border px-5 py-3 space-y-2">
          <div className="flex items-center gap-2">
            <span className="text-3xs text-muted font-mono select-all">{session.id}</span>
            <button
              type="button"
              onClick={() => { navigator.clipboard.writeText(session.id); }}
              className="text-3xs text-interactive font-medium active:opacity-70"
            >
              Copy ID
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => onShare(session)} className="text-xs font-semibold text-white bg-[#25D366] px-3 py-1.5 rounded-full active:scale-[.98] transition">Share to WhatsApp</button>
            <button onClick={() => onEdit(session)} className="text-xs font-medium text-primary px-3 py-1.5 rounded-full border border-border active:bg-bg transition">Edit</button>
            <button onClick={() => onDuplicate(session)} className="text-xs font-medium text-primary px-3 py-1.5 rounded-full border border-border active:bg-bg transition">Duplicate</button>
            <button onClick={() => onExport(session)} className="text-xs font-medium text-primary px-3 py-1.5 rounded-full border border-border active:bg-bg transition">Export CSV</button>
            <button onClick={() => onToggleActive(session)} className="text-xs font-medium text-primary px-3 py-1.5 rounded-full border border-border active:bg-bg transition">
              {session.active ? 'Deactivate' : 'Activate'}
            </button>
            <button onClick={() => onDelete(session)} className="text-xs font-medium text-error px-3 py-1.5 rounded-full border border-error/30 active:bg-error-subtle transition">Delete</button>
          </div>
        </div>
      )}
    </div>
  )
}

// A copy of a session for the same slot a week later, ready to save as new.
function duplicateOf(session) {
  const nextWeek = new Date(session.date + 'T00:00:00')
  nextWeek.setDate(nextWeek.getDate() + 7)
  const date = `${nextWeek.getFullYear()}-${String(nextWeek.getMonth() + 1).padStart(2, '0')}-${String(nextWeek.getDate()).padStart(2, '0')}`
  return { ...session, id: undefined, date, active: true }
}

export default function Dashboard() {
  const [sessions, setSessions] = useState([])
  const [playerCounts, setPlayerCounts] = useState({})
  const [loading, setLoading] = useState(true)
  const [deleteConfirm, setDeleteConfirm] = useState(null)
  const [deletePlayerCount, setDeletePlayerCount] = useState(0)

  // Where you are lives in the URL, so a reload, the back button or a
  // shared link opens the same screen:
  //   /admin?date=2026-12-20           schedule, on that day
  //   /admin/<section>                 a section (AdminNav ids), e.g. /admin/ladders
  //   /admin/ladders/<id>              one ladder (Ladders.jsx)
  //   /admin/sessions/new[?from=<id>]  new session, or a copy of one a week later
  //   /admin/sessions/<id>/edit        edit a session
  //   /admin/sessions/<id>/players     a session's players
  const location = useLocation()
  const navigate = useNavigate()
  const segs = location.pathname.replace(/^\/admin\/?/, '').split('/').filter(Boolean)
  const params = new URLSearchParams(location.search)
  const view = navItems(0).some(i => i.id === segs[0]) ? segs[0] : 'schedule'
  const sessionRoute = segs[0] === 'sessions' ? segs.slice(1) : null
  const byId = (id) => sessions.find(s => s.id === id)
  const viewPlayers = sessionRoute?.[1] === 'players' ? byId(sessionRoute[0]) : null
  const showForm = !!sessionRoute && (sessionRoute[0] === 'new' || sessionRoute[1] === 'edit')
  const fromId = sessionRoute?.[0] === 'new' ? params.get('from') : null
  const editing = useMemo(() => {
    if (!sessionRoute) return null
    if (sessionRoute[1] === 'edit') return sessions.find(s => s.id === sessionRoute[0]) || null
    const from = fromId && sessions.find(s => s.id === fromId)
    return from ? duplicateOf(from) : null
  }, [sessions, sessionRoute?.[0], sessionRoute?.[1], fromId]) // eslint-disable-line react-hooks/exhaustive-deps
  const today = (() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` })()
  const selectedDate = /^\d{4}-\d{2}-\d{2}$/.test(params.get('date') || '') ? params.get('date') : today
  const setSelectedDate = (d) => navigate({ pathname: '/admin', search: d === today ? '' : `?date=${d}` }, { replace: true })
  const open = (path) => navigate(path, { state: { inApp: true } })
  // Back to where you came from inside the app; from a fresh load, home.
  const back = () => (location.state?.inApp ? navigate(-1) : navigate('/admin'))
  const [pendingCommunities, setPendingCommunities] = useState(0)
  const [menuOpen, setMenuOpen] = useState(false)
  const [sharing, setSharing] = useState(null)

  async function loadSessions() {
    setLoading(true)
    const { data } = await supabase
      .from('sessions')
      .select('*')
      .order('date', { ascending: false })
    setSessions(data || [])

    if (data && data.length > 0) {
      const { data: players } = await supabase
        .from('players')
        .select('session_id, status, paid')
        .eq('status', 'confirmed')
      const counts = {}
      ;(players || []).forEach(p => {
        if (!counts[p.session_id]) counts[p.session_id] = { total: 0, paid: 0 }
        counts[p.session_id].total++
        if (p.paid) counts[p.session_id].paid++
      })
      setPlayerCounts(counts)
    }
    setLoading(false)
  }

  useEffect(() => { loadSessions() }, [])

  // Community requests waiting for approval, shown on the menu item.
  useEffect(() => {
    supabase.from('communities').select('id', { count: 'exact', head: true }).eq('status', 'pending')
      .then(({ count }) => setPendingCommunities(count || 0))
  }, [view])

  const sessionDates = useMemo(() => {
    const set = new Set()
    sessions.forEach(s => { if (s.date) set.add(s.date) })
    return set
  }, [sessions])

  const daySessions = useMemo(() => {
    return sessions.filter(s => s.date === selectedDate)
  }, [sessions, selectedDate])

  const activeDaySessions = daySessions.filter(s => s.active)
  const inactiveDaySessions = daySessions.filter(s => !s.active)

  function handleEdit(session) {
    open(`/admin/sessions/${session.id}/edit`)
  }

  function handleNew() {
    open('/admin/sessions/new')
  }

  function handleSaved(result) {
    back()
    loadSessions()
    // A brand-new session goes straight to the WhatsApp announcement.
    if (result?.isNew && result.id) setSharing({ id: result.id, isNew: true })
  }

  async function toggleActive(session) {
    const currentlyActive = session.active === true
    await supabase.from('sessions').update({ active: !currentlyActive }).eq('id', session.id)
    loadSessions()
  }

  async function deleteSession(session) {
    const { count } = await supabase.from('players').select('*', { count: 'exact', head: true }).eq('session_id', session.id)
    setDeletePlayerCount(count || 0)
    setDeleteConfirm(session)
  }

  async function confirmDelete() {
    if (!deleteConfirm) return
    await supabase.from('sessions').update({ active: false }).eq('id', deleteConfirm.id)
    await supabase.from('holds').delete().eq('session_id', deleteConfirm.id)
    setDeleteConfirm(null)
    setDeletePlayerCount(0)
    loadSessions()
  }

  function duplicateSession(session) {
    open(`/admin/sessions/new?from=${encodeURIComponent(session.id)}`)
  }

  async function exportCSV(session) {
    const { data } = await supabase
      .from('players')
      .select('name, phone, skill, status, paid, created_at')
      .eq('session_id', session.id)
      .order('created_at')
    if (!data || data.length === 0) { alert('No players to export'); return }
    const header = 'Name,Phone,Skill,Status,Paid,Registered At'
    const rows = data.map(p => `"${p.name}","${p.phone}","${p.skill}","${p.status}","${p.paid ? 'Yes' : 'No'}","${p.created_at}"`)
    const csv = [header, ...rows].join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `${session.title || session.id}_players.csv`
    a.click()
  }

  async function handleLogout() {
    await supabase.auth.signOut()
  }

  function go(id) {
    setMenuOpen(false)
    open(id === 'schedule' ? '/admin' : `/admin/${id}`)
    window.scrollTo(0, 0)
  }
  const home = () => go('schedule')
  const card = (s, showDate = false) => {
    const counts = playerCounts[s.id] || { total: 0, paid: 0 }
    return (
      <SessionCard
        key={s.id}
        session={s}
        showDate={showDate}
        playerCount={counts.total}
        paidCount={counts.paid}
        onViewPlayers={(x) => open(`/admin/sessions/${x.id}/players`)}
        onEdit={handleEdit}
        onDuplicate={duplicateSession}
        onToggleActive={toggleActive}
        onDelete={deleteSession}
        onExport={exportCSV}
        onShare={s => setSharing({ id: s.id })}
      />
    )
  }

  let page
  const missingSession = sessionRoute && !loading && sessionRoute[0] !== 'new' && !byId(sessionRoute[0])
  if (sessionRoute && loading) page = <div className="min-h-screen bg-pattern"><p className="text-muted text-sm text-center pt-24">Loading…</p></div>
  else if (missingSession) page = (
    <div className="min-h-screen bg-pattern">
      <div className="max-w-xl mx-auto px-5 pt-24 text-center">
        <p className="text-primary font-bold">That session isn't here any more.</p>
        <button className="btn-ghost mt-4" onClick={() => navigate('/admin', { replace: true })}>Back to schedule</button>
      </div>
    </div>
  )
  else if (viewPlayers) page = <PlayerList session={viewPlayers} onBack={back} />
  else if (showForm) page = <SessionForm key={location.pathname + location.search} session={editing} onSave={handleSaved} onCancel={back} />
  else if (view === 'finances') page = <Finances onBack={home} />
  else if (view === 'waivers') page = <Waivers onBack={home} />
  else if (view === 'venues') page = <Venues onBack={home} />
  else if (view === 'upi') page = <UpiAccounts onBack={home} />
  else if (view === 'celebrations') page = <Celebrations onBack={home} />
  else if (view === 'shop') page = <ShopOrders onBack={home} />
  else if (view === 'security') page = <Security onBack={home} />
  else if (view === 'ladders') page = <Ladders onBack={home} />
  else if (view === 'communities') page = <Communities onBack={home} />
  else if (view === 'all') page = (
    <div className="min-h-screen bg-pattern">
      <div className="max-w-xl lg:max-w-5xl mx-auto px-5 lg:px-10 pb-6 pt-[calc(env(safe-area-inset-top)+1.5rem)] lg:pt-10">
        <div className="flex items-center gap-3 mb-5">
          <button onClick={home} aria-label="Back" className="lg:hidden w-9 h-9 flex items-center justify-center rounded-full border border-border text-muted active:bg-surface transition">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><polyline points="15 18 9 12 15 6"/></svg>
          </button>
          <h1 className="text-primary font-bold text-lg lg:text-2xl">All Sessions</h1>
        </div>
        <div className="grid gap-2 lg:grid-cols-2 lg:gap-3 lg:items-start">
          {[...sessions].sort((a, b) => b.date.localeCompare(a.date)).map(s => card(s, true))}
        </div>
      </div>
    </div>
  )
  else page = schedulePage()

  return (
    <div className="lg:flex">
      <AdminNav view={viewPlayers || showForm ? (view === 'all' ? 'all' : 'schedule') : view} onGo={go} pending={pendingCommunities} onLogout={handleLogout} />
      <main className="min-w-0 flex-1">{page}</main>
      {sharing && <ShareSessionModal sessionId={sharing.id} isNew={sharing.isNew} onClose={() => setSharing(null)} />}
    </div>
  )

  function schedulePage() {
  return (
    <div className="min-h-screen bg-pattern">
      <div className="max-w-xl lg:max-w-5xl mx-auto px-5 lg:px-10 pb-6 pt-[calc(env(safe-area-inset-top)+1.5rem)] lg:pt-10">

        {/* Toolbar: the menu on phones; wide screens have the side navigation. */}
        <div className="flex items-center justify-end gap-2 mb-4 relative lg:hidden">
          <button
            onClick={() => setMenuOpen(v => !v)}
            aria-label={pendingCommunities ? `Manage, ${pendingCommunities} community request${pendingCommunities > 1 ? "s" : ""} waiting` : "Manage"}
            aria-expanded={menuOpen}
            className={`relative w-9 h-9 flex items-center justify-center rounded-full border transition ${menuOpen ? 'border-interactive text-interactive bg-interactive/5' : 'border-border text-primary active:bg-bg'}`}
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="18" x2="20" y2="18"/></svg>
            {pendingCommunities > 0 && <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-error ring-2 ring-bg" aria-hidden="true" />}
          </button>
          <ManageMenu
            open={menuOpen}
            onClose={() => setMenuOpen(false)}
            onLogout={handleLogout}
            pending={pendingCommunities}
            onGo={go}
          />
        </div>

        {/* Date strip */}
        <DateStrip selectedDate={selectedDate} onSelect={setSelectedDate} sessionDates={sessionDates} onNew={handleNew} />

        {loading && <p className="text-muted text-sm text-center py-8">Loading...</p>}

        {!loading && (
          <>
            {/* Active sessions header */}
            <div className="flex items-center justify-between mb-3">
              <span className="text-2xs font-semibold text-muted uppercase tracking-wider">Active Sessions</span>
              {activeDaySessions.length > 0 && (
                <span className="text-2xs font-medium text-interactive">{activeDaySessions.length} Active Today</span>
              )}
            </div>

            {/* Session cards */}
            {daySessions.length === 0 && (
              <div className="card-compact px-5 py-10 text-center">
                <p className="text-muted text-sm mb-3">No sessions on this day</p>
                <button onClick={handleNew} className="text-sm font-semibold text-interactive active:opacity-70 transition">
                  + Create session
                </button>
              </div>
            )}

            <div className="grid gap-3 lg:grid-cols-2 lg:items-start">
              {activeDaySessions.map(s => card(s))}
            </div>

            {inactiveDaySessions.length > 0 && (
              <>
                <div className="flex items-center justify-between mt-6 mb-3">
                  <span className="text-2xs font-semibold text-muted uppercase tracking-wider">Inactive</span>
                  <span className="text-2xs text-muted">{inactiveDaySessions.length}</span>
                </div>
                <div className="grid gap-3 opacity-60 lg:grid-cols-2 lg:items-start">
                  {inactiveDaySessions.map(s => card(s))}
                </div>
              </>
            )}

            {/* New session FAB */}
            {daySessions.length > 0 && (
              <div className="fixed bottom-6 right-6 lg:hidden">
                <button
                  onClick={handleNew}
                  aria-label="New session"
                  className="w-14 h-14 rounded-full bg-interactive text-inverse shadow-lg flex items-center justify-center active:scale-[.98] transition ease-spring"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                </button>
              </div>
            )}
          </>
        )}

        {/* Delete confirmation modal */}
        {deleteConfirm && (
          <div className="fixed inset-0 bg-black/30 flex items-end sm:items-center justify-center z-50 p-4" onClick={() => setDeleteConfirm(null)}>
            <div className="bg-surface rounded-2xl w-full max-w-sm p-5 space-y-4" onClick={e => e.stopPropagation()}>
              <p className="text-sm text-primary font-medium text-center">
                Remove <strong>{deleteConfirm.title || deleteConfirm.id}</strong>?
              </p>
              {deletePlayerCount > 0 && (
                <p className="text-xs text-warning-muted text-center font-medium">
                  This session has {deletePlayerCount} registered player{deletePlayerCount === 1 ? '' : 's'}.
                </p>
              )}
              <p className="text-xs text-muted text-center">Session will be deactivated. Player data is preserved.</p>
              <div className="flex gap-3">
                <button onClick={() => setDeleteConfirm(null)} className="flex-1 py-2.5 rounded-full border border-border text-sm font-medium text-muted active:bg-bg transition">Cancel</button>
                <button onClick={confirmDelete} className="flex-1 py-2.5 rounded-full bg-error text-white text-sm font-medium active:scale-[.98] transition ease-spring">Deactivate</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
  }
}
