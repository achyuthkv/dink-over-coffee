import { useEffect, useState } from 'react'
import { api } from '../api.js'
import { LoadingNote, Skeleton } from './brand.jsx'

function fmtDate(d) {
  if (!d) return ''
  const dt = new Date(d + 'T00:00:00')
  if (isNaN(dt)) return String(d)
  const days = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat']
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
  return `${days[dt.getDay()]} ${dt.getDate()} ${months[dt.getMonth()]}`
}

function firstName(full) {
  return (full || '').trim().split(/\s+/)[0] || 'Player'
}

const SKILL_COLOR = {
  Beginner: 'bg-warning/10 text-warning-muted',
  Intermediate: 'bg-secondary/15 text-secondary-dark',
  Advanced: 'bg-interactive-pressed text-inverse'
}

export default function PlayersTab() {
  const [sessions, setSessions] = useState([])
  const [activeId, setActiveId] = useState(null)
  const [players, setPlayers] = useState([])
  const [loadingS, setLoadingS] = useState(true)
  const [loadingP, setLoadingP] = useState(false)
  const [error, setError] = useState(null)

  async function loadSessions() {
    setLoadingS(true); setError(null)
    try {
      const { sessions } = await api.listSessions()
      setSessions(sessions)
      if (sessions.length && !sessions.find(s => s.id === activeId)) {
        setActiveId(sessions[0].id)
      }
    } catch (e) {
      setError(e.message || 'Could not load sessions')
    } finally {
      setLoadingS(false)
    }
  }

  async function loadPlayers(id) {
    if (!id) return
    setLoadingP(true); setError(null)
    try {
      const { players } = await api.listPlayers(id)
      setPlayers(players)
    } catch (e) {
      setError(e.message || 'Could not load players')
    } finally {
      setLoadingP(false)
    }
  }

  useEffect(() => { loadSessions() }, [])
  useEffect(() => { if (activeId) loadPlayers(activeId) }, [activeId])

  const active = sessions.find(s => s.id === activeId)

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="heading-md text-primary">Who&apos;s playing</h2>
        <button
          onClick={() => { loadSessions(); if (activeId) loadPlayers(activeId) }}
          className="btn-ghost"
          disabled={loadingS || loadingP}
        >
          <span className={loadingS || loadingP ? 'animate-spin' : ''}>↻</span>
          <span className="ml-1.5">Refresh</span>
        </button>
      </div>

      {loadingS && <div className="flex gap-2 overflow-hidden">{[0, 1, 2].map(i => <Skeleton key={i} className="h-11 w-[170px] shrink-0 rounded-full" />)}</div>}

      {!loadingS && sessions.length > 0 && (
        <div className="-mx-5 px-5 overflow-x-auto">
          <div className="flex gap-2 w-max">
            {sessions.map(s => (
              <button
                key={s.id}
                onClick={() => setActiveId(s.id)}
                className={`rounded-full min-h-[44px] px-5 py-2 text-sm font-bold whitespace-nowrap transition ${activeId === s.id ? 'bg-interactive text-inverse' : 'bg-surface border-[1.5px] border-border text-primary'}`}
              >
                {fmtDate(s.date)} · {s.time}
              </button>
            ))}
          </div>
        </div>
      )}

      {active && (
        <div className="card">
          <div className="flex items-start justify-between">
            <div>
              <div className="text-secondary text-xs font-semibold uppercase tracking-wide">{fmtDate(active.date)}</div>
              <div className="text-text text-lg font-bold">{active.time}</div>
              <div className="text-primary text-sm">{active.venue}</div>
            </div>
            <span className="pill">{Math.max(0, Number(active.maxSlots || 0) - Number(active.takenSlots || 0))} left</span>
          </div>

          <div className="mt-4 divide-y divide-border">
            {loadingP && <LoadingNote className="py-4">counting heads…</LoadingNote>}
            {!loadingP && players.length === 0 && (
              <div className="text-sm text-secondary py-3">No one's signed up yet — be the first!</div>
            )}
            {!loadingP && players.filter(p => p.status !== 'waitlisted').map((p, i) => (
              <div key={i} className="flex items-center justify-between py-3">
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-full bg-border grid place-items-center text-primary font-bold text-sm">
                    {firstName(p.name).slice(0, 1).toUpperCase()}{p.partner_name ? firstName(p.partner_name).slice(0, 1).toUpperCase() : ''}
                  </div>
                  <div className="text-text font-medium">{p.partner_name ? `${p.name} & ${p.partner_name}` : (p.name || 'Player')}</div>
                </div>
                <span className={`text-[11px] font-semibold rounded-full px-2 py-0.5 ${SKILL_COLOR[p.skill] || 'bg-border text-primary'}`}>
                  {p.skill || 'Player'}
                </span>
              </div>
            ))}
          </div>

          {!loadingP && players.filter(p => p.status === 'waitlisted').length > 0 && (
            <div className="mt-4 pt-3 border-t border-warning/30">
              <div className="text-xs font-semibold text-warning-muted uppercase tracking-wide mb-2">Waitlist</div>
              <div className="divide-y divide-border">
                {players.filter(p => p.status === 'waitlisted').map((p, i) => (
                  <div key={i} className="flex items-center justify-between py-2.5">
                    <div className="flex items-center gap-3">
                      <div className="h-8 w-8 rounded-full bg-warning/10 grid place-items-center text-warning-muted font-bold text-xs">
                        {firstName(p.name).slice(0, 1).toUpperCase()}{p.partner_name ? firstName(p.partner_name).slice(0, 1).toUpperCase() : ''}
                      </div>
                      <div className="text-primary font-medium text-sm">{p.partner_name ? `${p.name} & ${p.partner_name}` : (p.name || 'Player')}</div>
                    </div>
                    <span className="text-[11px] font-medium text-warning-muted">#{i + 1}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {error && <div className="text-sm text-error">{error}</div>}
    </div>
  )
}
