import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../supabase.js'
import { buildWall, signed } from '../lib/fame.js'
import { renderStoryCard } from '../lib/storyImage.js'
import { fmtEventDate } from './ladder/parts.jsx'
import { LoadingNote, Skeleton } from './brand.jsx'

// Wall of Fame: every finished DUPR ladder's podium, newest first, with a
// ready-made Instagram story for each week. Celebration page, so it can be
// louder than Live (docs/design-principles.md), but names and records stay
// the clearest thing on it.

const ORD = ['1st', '2nd', '3rd']
const record = (r) => `${r.won}–${r.lost} · ${signed(r.pd)}`

export default function FameTab() {
  const { wall, loading, error } = useWallOfFame()
  const [story, setStory] = useState(null)

  return (
    <div className="space-y-8">
      <header>
        <p className="eyebrow text-secondary">DUPR ladder</p>
        <h1 className="heading-lg text-primary">Wall of fame</h1>
        <p className="hand -rotate-2 text-[1.9rem] text-coffee">long live the court</p>
        <p className="mt-1 max-w-prose text-[15px] leading-7 text-muted">Every week’s king or queen of the court, and the two right behind them.</p>
      </header>

      {loading ? (
        <div className="space-y-4">
          <LoadingNote>polishing the medals…</LoadingNote>
          <Skeleton className="h-72 w-full rounded-[28px]" />
          <Skeleton className="h-36 w-full rounded-[28px]" />
        </div>
      ) : error ? (
        <p role="alert" className="text-sm font-semibold text-error">Couldn’t load the wall right now. Try again in a bit.</p>
      ) : !wall.length ? (
        <div className="card text-center">
          <p className="hand text-[1.8rem] text-coffee">the first name goes up soon</p>
          <p className="mt-1 text-[15px] text-muted">Winners land here once a DUPR ladder is finished.</p>
          <Link to="/live" className="btn-primary mt-5">See live scores</Link>
        </div>
      ) : (
        <>
          <Latest entry={wall[0]} onStory={() => setStory(wall[0])} />
          {wall.length > 1 && (
            <section aria-labelledby="earlier">
              <h2 id="earlier" className="heading-md text-primary">Earlier weeks</h2>
              <ol className="mt-3 grid gap-3 sm:grid-cols-2">
                {wall.slice(1).map(w => <WeekCard key={w.event.id} entry={w} onStory={() => setStory(w)} />)}
              </ol>
            </section>
          )}
        </>
      )}

      {story && <StorySheet entry={story} onClose={() => setStory(null)} />}
    </div>
  )
}

function Latest({ entry, onStory }) {
  const { event, podium, games } = entry
  const champs = podium.filter(r => r.rank === 1)
  const rest = podium.filter(r => r.rank > 1).slice(0, 2)
  return (
    <section aria-labelledby="latest" className="on-block overflow-hidden rounded-[28px] bg-block px-6 py-7 text-on-block shadow-[var(--block-edge)] sm:px-9 sm:py-9">
      <p className="eyebrow text-mint">{[fmtEventDate(event.event_date), event.venue].filter(Boolean).join(' · ') || 'Latest'}</p>
      <p className="hand -rotate-2 mt-1 text-[1.9rem] text-lime">{champs.length > 1 ? 'joint kings / queens of the court' : 'king / queen of the court'}</p>
      <h2 id="latest" className="mt-1 break-words text-[clamp(2.25rem,8vw,4rem)] font-black uppercase leading-[0.95] [overflow-wrap:anywhere]">
        <span aria-hidden="true" className="mr-2 text-lime">♛</span>{champs.map(r => r.name).join(' & ')}
      </h2>
      {champs[0] && <p className="mt-2 text-lg font-semibold tabular-nums text-mint">{champs[0].won} wins · {champs[0].lost} {champs[0].lost === 1 ? 'loss' : 'losses'} · {signed(champs[0].pd)} points</p>}
      {rest.length > 0 && (
        <ol className="mt-5 grid grid-cols-2 gap-3">
          {rest.map((r, i) => (
            <li key={r.id} className={`min-w-0 rounded-[22px] px-4 py-3 ${i === 0 ? 'bg-mint text-on-mint' : 'bg-surface-alt text-primary'}`}>
              <p className="text-[11px] font-extrabold uppercase tracking-[0.12em] opacity-80">{ORD[r.rank - 1]}</p>
              <p className="truncate text-lg font-black">{r.name}</p>
              <p className="text-sm font-semibold tabular-nums opacity-85">{record(r)}</p>
            </li>
          ))}
        </ol>
      )}
      <p className="mt-4 text-sm text-on-block-muted">{event.name}{games ? ` · ${games} games` : ''}</p>
      <button type="button" onClick={onStory} className="mt-5 inline-flex min-h-[52px] items-center justify-center rounded-full bg-lime px-6 text-sm font-extrabold uppercase tracking-[0.1em] text-on-lime transition active:scale-[.98]">
        Make an Instagram story
      </button>
    </section>
  )
}

function WeekCard({ entry, onStory }) {
  const { event, podium } = entry
  const champs = podium.filter(r => r.rank === 1)
  const rest = podium.filter(r => r.rank > 1).slice(0, 2)
  return (
    <li className="card flex flex-col">
      <p className="eyebrow text-secondary">{[fmtEventDate(event.event_date), event.venue].filter(Boolean).join(' · ') || event.name}</p>
      <p className="mt-1 break-words text-2xl font-black text-primary [overflow-wrap:anywhere]"><span aria-hidden="true" className="mr-1.5 text-coffee">♛</span>{champs.map(r => r.name).join(' & ')}</p>
      {champs[0] && <p className="text-sm font-semibold tabular-nums text-muted">{record(champs[0])}</p>}
      {rest.length > 0 && (
        <p className="mt-2 text-sm text-muted">
          {rest.map((r, i) => <span key={r.id}>{i > 0 && ' · '}<span className="font-bold text-primary">{ORD[r.rank - 1]}</span> {r.name}</span>)}
        </p>
      )}
      <button type="button" onClick={onStory} className="btn-ghost mt-4 min-h-[44px] self-start px-5 text-xs">Instagram story</button>
    </li>
  )
}

function useWallOfFame() {
  const [wall, setWall] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    let live = true
    ;(async () => {
      const ev = await supabase.from('ladder_events').select('*').eq('status', 'completed')
      if (ev.error) { if (live) { setError(ev.error.message); setLoading(false) } return }
      const ids = (ev.data || []).map(e => e.id)
      if (!ids.length) { if (live) { setWall([]); setLoading(false) } return }
      const [p, f] = await Promise.all([
        supabase.from('ladder_players').select('id, event_id, name').in('event_id', ids),
        supabase.from('ladder_fixtures').select('event_id, a1, a2, b1, b2, score_a, score_b, status').in('event_id', ids)
      ])
      if (!live) return
      if (p.error || f.error) setError((p.error || f.error).message)
      else setWall(buildWall(ev.data, p.data || [], f.data || []))
      setLoading(false)
    })()
    return () => { live = false }
  }, [])

  return { wall, loading, error }
}

// Builds the story image; a photo picked here is only drawn into it, never
// uploaded. The image is ready before Share is tapped, so the share menu
// opens straight from the tap.
function StorySheet({ entry, onClose }) {
  const { event, podium } = entry
  const [photoUrl, setPhotoUrl] = useState(null)
  const [focusY, setFocusY] = useState(0.35)
  const [img, setImg] = useState(null) // { url, file }
  const [busy, setBusy] = useState(true)
  const [err, setErr] = useState(null)
  const closeRef = useRef(null)
  const fileRef = useRef(null)

  useEffect(() => {
    closeRef.current?.focus()
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev }
  }, [onClose])

  useEffect(() => () => { if (photoUrl) URL.revokeObjectURL(photoUrl) }, [photoUrl])

  useEffect(() => {
    let url
    let cancelled = false
    setBusy(true)
    const t = setTimeout(() => {
      renderStoryCard({ event, podium, dateLabel: fmtEventDate(event.event_date), photoUrl, focusY })
        .then(blob => {
          if (cancelled) return
          const slug = event.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'ladder'
          url = URL.createObjectURL(blob)
          setImg({ url, file: new File([blob], `${slug}-wall-of-fame.png`, { type: 'image/png' }) })
          setErr(null)
        })
        .catch(() => { if (!cancelled) setErr('Couldn’t make the image on this device.') })
        .finally(() => { if (!cancelled) setBusy(false) })
    }, 120)
    return () => { cancelled = true; clearTimeout(t); if (url) URL.revokeObjectURL(url) }
  }, [event, podium, photoUrl, focusY])

  function pick(e) {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f || !f.type.startsWith('image/')) return
    setPhotoUrl(URL.createObjectURL(f))
    setFocusY(0.35)
  }

  const canShare = !!img && !busy && typeof navigator.canShare === 'function' && navigator.canShare({ files: [img.file] })
  async function share() {
    try { await navigator.share({ files: [img.file] }) }
    catch (e) { if (e?.name !== 'AbortError') setErr('Sharing didn’t work here. Save the image and add it to your story instead.') }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-5" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="story-title"
        className="animate-sheet-up max-h-[94vh] w-full overflow-y-auto overscroll-contain rounded-t-[28px] bg-surface p-5 pb-[calc(env(safe-area-inset-bottom)+20px)] sm:max-w-md sm:rounded-[28px]"
        onClick={e => e.stopPropagation()}>
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-border sm:hidden" aria-hidden="true" />
        <div className="mb-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="eyebrow text-secondary">Instagram story</p>
            <h2 id="story-title" className="heading-md truncate text-primary">Share the win</h2>
          </div>
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Close" className="grid h-11 w-11 shrink-0 place-items-center rounded-full border-[1.5px] border-border text-xl text-muted">×</button>
        </div>

        <div className="relative mx-auto aspect-[9/16] w-full max-w-[230px] overflow-hidden rounded-2xl border-[1.5px] border-border bg-block">
          {img
            ? <img src={img.url} alt={`Wall of fame story for ${event.name}`} className={`h-full w-full object-cover transition-opacity ${busy ? 'opacity-60' : ''}`} />
            : !err && <Skeleton className="h-full w-full" />}
        </div>

        <div className="mt-4 space-y-3">
          <input ref={fileRef} type="file" accept="image/*" className="sr-only" onChange={pick} tabIndex={-1} aria-hidden="true" />
          <div className="flex gap-2">
            <button type="button" className="btn-ghost min-h-[48px] flex-1" onClick={() => fileRef.current?.click()}>
              {photoUrl ? 'Change photo' : 'Add a podium photo'}
            </button>
            {photoUrl && <button type="button" className="btn-ghost min-h-[48px] px-5" onClick={() => setPhotoUrl(null)}>Remove</button>}
          </div>
          {photoUrl ? (
            <label className="block">
              <span className="text-xs font-semibold text-primary">Photo position</span>
              <input type="range" min="0" max="1" step="0.05" value={focusY} onChange={e => setFocusY(Number(e.target.value))}
                className="mt-1 w-full accent-interactive" aria-label="Move the photo up or down" />
            </label>
          ) : (
            <p className="text-xs text-muted">Optional. The photo stays on your phone and is only drawn into the image.</p>
          )}
        </div>

        {err && <p role="alert" className="mt-3 text-center text-sm font-semibold text-error">{err}</p>}
        <div className="mt-5 grid gap-3">
          {canShare && <button type="button" className="btn-primary min-h-[56px] w-full text-lg" onClick={share}>Share</button>}
          {img && (
            <a href={img.url} download={img.file.name} className={`${canShare ? 'btn-ghost' : 'btn-primary'} min-h-[52px] w-full text-center`}>Save image</a>
          )}
        </div>
        <p className="mt-3 text-center text-xs text-muted">In Instagram, add to your story and tag @dinkovercoffee.</p>
      </div>
    </div>
  )
}
