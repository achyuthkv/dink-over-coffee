import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { DOC_COMMUNITY } from '../lib/communities.js'
import { supabase } from '../supabase.js'
import { buildWall, signed } from '../lib/fame.js'
import { renderStoryCard } from '../lib/storyImage.js'
import { famePhotoUrl } from '../lib/photo.js'
import { fmtEventDate } from './ladder/parts.jsx'
import { LoadingNote, Skeleton } from './brand.jsx'

// Wall of Fame: every finished DUPR ladder's podium, newest first, with a
// ready-made Instagram story for each week, using the podium photo the
// organizer uploaded in admin. Celebration page, so it can be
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
  const photo = famePhotoUrl(event.podium_photo_path)
  const focus = event.podium_photo_focus ?? 0.35
  const champs = podium.filter(r => r.rank === 1)
  const rest = podium.filter(r => r.rank > 1).slice(0, 2)
  return (
    <section aria-labelledby="latest" className="on-block overflow-hidden rounded-[28px] bg-block text-on-block shadow-[var(--block-edge)]">
      {photo && (
        <img src={photo} alt={`${champs.map(r => r.name).join(' and ')} on the podium`} loading="lazy"
          className="aspect-[6/5] w-full object-cover sm:aspect-[16/9]" style={{ objectPosition: `50% ${focus * 100}%` }} />
      )}
      <div className="px-6 py-7 sm:px-9 sm:py-9">
      <p className="eyebrow text-[#A8EDD0]">{[fmtEventDate(event.event_date), event.venue].filter(Boolean).join(' · ') || 'Latest'}</p>
      <p className="hand -rotate-2 mt-1 text-[1.9rem] text-lime">{champs.length > 1 ? 'joint kings / queens of the court' : 'king / queen of the court'}</p>
      <h2 id="latest" className="mt-1 break-words text-[clamp(2.25rem,8vw,4rem)] font-black uppercase leading-[0.95] [overflow-wrap:anywhere]">
        <span aria-hidden="true" className="mr-2 text-lime">♛</span>{champs.map(r => r.name).join(' & ')}
      </h2>
      {champs[0] && <p className="mt-2 text-lg font-semibold tabular-nums text-[#A8EDD0]">{champs[0].won} wins · {champs[0].lost} {champs[0].lost === 1 ? 'loss' : 'losses'} · {signed(champs[0].pd)} points</p>}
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
      <button type="button" onClick={onStory} className="hand mt-3 inline-flex min-h-[44px] -rotate-2 items-center gap-1 text-[1.8rem] leading-none text-lime underline decoration-2 underline-offset-[6px] transition hover:opacity-80 active:scale-[.98]">
        share it on instagram <span aria-hidden="true">→</span>
      </button>
      </div>
    </section>
  )
}

function WeekCard({ entry, onStory }) {
  const { event, podium } = entry
  const champs = podium.filter(r => r.rank === 1)
  const rest = podium.filter(r => r.rank > 1).slice(0, 2)
  const photo = famePhotoUrl(event.podium_photo_path)
  return (
    <li className="card flex flex-col">
      {photo && (
        <img src={photo} alt={`${champs.map(r => r.name).join(' and ')} on the podium`} loading="lazy"
          className="-mx-1 -mt-1 mb-4 aspect-[6/5] w-[calc(100%+0.5rem)] rounded-[20px] object-cover"
          style={{ objectPosition: `50% ${(event.podium_photo_focus ?? 0.35) * 100}%` }} />
      )}
      <p className="eyebrow text-secondary">{[fmtEventDate(event.event_date), event.venue].filter(Boolean).join(' · ') || event.name}</p>
      <p className="mt-1 break-words text-2xl font-black text-primary [overflow-wrap:anywhere]"><span aria-hidden="true" className="mr-1.5 text-coffee">♛</span>{champs.map(r => r.name).join(' & ')}</p>
      {champs[0] && <p className="text-sm font-semibold tabular-nums text-muted">{record(champs[0])}</p>}
      {rest.length > 0 && (
        <p className="mt-2 text-sm text-muted">
          {rest.map((r, i) => <span key={r.id}>{i > 0 && ' · '}<span className="font-bold text-primary">{ORD[r.rank - 1]}</span> {r.name}</span>)}
        </p>
      )}
      <button type="button" onClick={onStory} className="hand mt-2 inline-flex min-h-[44px] -rotate-1 items-center gap-1 self-start text-[1.5rem] leading-none text-coffee underline decoration-[1.5px] underline-offset-[5px] transition hover:opacity-80">
        share it on instagram <span aria-hidden="true">→</span>
      </button>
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
      const ev = await supabase.from('ladder_events').select('*, communities!inner(slug)').eq('communities.slug', DOC_COMMUNITY).eq('status', 'completed')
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

// Builds the story from the stored podium photo (or a court drawing when
// there isn't one yet). The image is ready before Share is tapped, so the
// share menu opens straight from the tap.
function StorySheet({ entry, onClose }) {
  const { event, podium } = entry
  const [img, setImg] = useState(null) // { url, file }
  const [err, setErr] = useState(null)
  const closeRef = useRef(null)

  useEffect(() => {
    closeRef.current?.focus()
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev }
  }, [onClose])

  useEffect(() => {
    let url
    let cancelled = false
    renderStoryCard({
      event, podium, dateLabel: fmtEventDate(event.event_date),
      photoUrl: famePhotoUrl(event.podium_photo_path), focusY: event.podium_photo_focus ?? 0.35
    })
      .then(blob => {
        if (cancelled) return
        const slug = event.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'ladder'
        url = URL.createObjectURL(blob)
        setImg({ url, file: new File([blob], `${slug}-wall-of-fame.png`, { type: 'image/png' }) })
      })
      .catch(() => { if (!cancelled) setErr('Couldn’t make the image on this device.') })
    return () => { cancelled = true; if (url) URL.revokeObjectURL(url) }
  }, [event, podium])

  const canShare = !!img && typeof navigator.canShare === 'function' && navigator.canShare({ files: [img.file] })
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

        <div className="mx-auto aspect-[9/16] w-full max-w-[250px] overflow-hidden rounded-2xl border-[1.5px] border-border bg-block">
          {img
            ? <img src={img.url} alt={`Wall of fame story for ${event.name}`} className="h-full w-full object-cover" />
            : !err && <Skeleton className="h-full w-full" />}
        </div>

        {err && <p role="alert" className="mt-3 text-center text-sm font-semibold text-error">{err}</p>}
        <div className="mt-5 grid gap-3">
          {canShare && <button type="button" className="btn-primary min-h-[56px] w-full text-lg" onClick={share}>Share</button>}
          {img && (
            <a href={img.url} download={img.file.name} className={`${canShare ? 'btn-ghost' : 'btn-primary'} min-h-[52px] w-full text-center`}>Save image</a>
          )}
        </div>
        <p className="mt-3 text-center text-xs text-muted">Pick Instagram, add it to your story and tag @dinkovercoffee.</p>
      </div>
    </div>
  )
}
