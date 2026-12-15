// Times of day for an event: "18:30:00" from the database, "6:30 pm" on screen.

export function toMinutes(t) {
  const m = /^(\d{1,2}):(\d{2})/.exec(t || '')
  return m ? +m[1] * 60 + +m[2] : null
}

export function fromMinutes(min) {
  const m = ((Math.round(min) % 1440) + 1440) % 1440
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}

export function fmtClock(t) {
  const min = typeof t === 'number' ? t : toMinutes(t)
  if (min == null) return ''
  const m = ((min % 1440) + 1440) % 1440
  const h = Math.floor(m / 60), mm = m % 60
  return `${h % 12 || 12}:${String(mm).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`
}

// Minutes between a start and a finish; a finish before the start is the
// next day (a late session running past midnight).
export function windowMinutes(start, end) {
  const a = toMinutes(start), b = toMinutes(end)
  if (a == null || b == null) return null
  return b > a ? b - a : b + 1440 - a
}

export function fmtDuration(min) {
  const h = Math.floor(min / 60), m = min % 60
  return h ? (m ? `${h}h ${m}m` : `${h}h`) : `${m} min`
}

// When round `r` starts, given the event's start and minutes per round.
export const roundStart = (start, slotMinutes, r) => {
  const a = toMinutes(start)
  return a == null ? null : a + (r - 1) * slotMinutes
}
