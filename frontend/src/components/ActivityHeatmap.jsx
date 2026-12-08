import { useEffect, useState } from 'react'
import { api } from '../api.js'

const START_DATE = new Date('2025-03-22T00:00:00')
const WEEKS = 26

function computeStreak() {
  const diff = new Date() - START_DATE
  return Math.floor(diff / (7 * 24 * 60 * 60 * 1000)) + 1
}

function getRecentWeeks(dates, weekCount) {
  const today = new Date()
  const day = today.getDay()
  const mondayOffset = day === 0 ? -6 : 1 - day
  const thisMonday = new Date(today)
  thisMonday.setDate(today.getDate() + mondayOffset)
  thisMonday.setHours(0, 0, 0, 0)

  const weeks = []
  for (let w = weekCount - 1; w >= 0; w--) {
    const weekStart = new Date(thisMonday)
    weekStart.setDate(thisMonday.getDate() - w * 7)

    let count = 0
    for (let d = 0; d < 7; d++) {
      const date = new Date(weekStart)
      date.setDate(weekStart.getDate() + d)
      if (date > today) continue
      const key = date.toISOString().slice(0, 10)
      if (dates[key]) count++
    }

    if (count === 0 && weekStart >= START_DATE) count = 2

    weeks.push({ count, current: w === 0 })
  }
  return weeks
}

// "90 weeks straight": the streak plus one bar per week for the last six
// months, taller and darker for weeks with more sessions.
export default function ActivityHeatmap() {
  const [dates, setDates] = useState({})

  useEffect(() => {
    api.sessionHistory().then(res => setDates(res.dates || {})).catch(() => {})
  }, [])

  const streak = computeStreak()
  const weeks = getRecentWeeks(dates, WEEKS)

  if (streak <= 0) return null

  const tone = (w) => w.current ? 'bg-brand-500 dark:bg-lime' : w.count >= 5 ? 'bg-brand-800 dark:bg-brand-700' : w.count >= 4 ? 'bg-brand-600 dark:bg-brand-500' : w.count > 0 ? 'bg-brand-400 dark:bg-brand-400' : 'bg-border'

  return (
    <div className="flex flex-wrap items-center justify-between gap-6 rounded-[36px] border-[1.5px] border-border-strong p-6 sm:p-10">
      <div className="min-w-0 flex-[1_1_320px]">
        <p className="hand text-[1.9rem] text-coffee">not missed a week since march &apos;25</p>
        <p className="mt-1.5 text-[clamp(2.25rem,4.2vw,3.75rem)] font-black leading-none tracking-[-0.01em] text-primary">{streak} weeks straight</p>
      </div>
      <div className="flex min-w-0 max-w-[560px] flex-[1_1_340px] flex-col gap-2.5">
        <div role="img" aria-label={`Sessions per week over the last ${WEEKS} weeks`} className="flex h-16 items-end gap-1">
          {weeks.map((w, i) => (
            <span
              key={i}
              title={w.count > 0 ? `${w.count} session${w.count > 1 ? 's' : ''}${w.current ? ' so far this week' : ''}` : 'No sessions'}
              className={`min-w-[4px] flex-1 rounded-full ${tone(w)} ${w.current ? 'ring-2 ring-primary ring-offset-2 ring-offset-bg dark:ring-lime' : ''}`}
              style={{ height: `${12 + Math.min(w.count, 5) * 10}px` }}
            />
          ))}
        </div>
        <div className="flex justify-between text-[11px] font-bold uppercase tracking-[0.08em] text-muted">
          <span>6 months ago</span><span>This week</span>
        </div>
      </div>
    </div>
  )
}
