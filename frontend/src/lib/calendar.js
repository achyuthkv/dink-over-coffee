import { toMinutes } from './clock.js'

// "Add to calendar" for a ladder event: an .ics file (Apple Calendar,
// Outlook, and Google on phones) and a Google Calendar link. Event times are
// wall-clock times in India, so both are written in UTC (IST is UTC+5:30)
// and no calendar has to guess the zone.

const IST = 330
const pad = (n) => String(n).padStart(2, '0')

function ymd(date, addDays = 0) {
  const [y, m, d] = date.split('-').map(Number)
  const t = new Date(Date.UTC(y, m - 1, d + addDays))
  return `${t.getUTCFullYear()}${pad(t.getUTCMonth() + 1)}${pad(t.getUTCDate())}`
}

function utcStamp(date, minutes) {
  const [y, m, d] = date.split('-').map(Number)
  const t = new Date(Date.UTC(y, m - 1, d, 0, minutes - IST))
  return `${t.getUTCFullYear()}${pad(t.getUTCMonth() + 1)}${pad(t.getUTCDate())}T${pad(t.getUTCHours())}${pad(t.getUTCMinutes())}00Z`
}

// { start, end, allDay } in calendar format, or null without a date.
// No start time: an all-day entry. No end: two hours. An end before the
// start runs past midnight.
export function calendarWindow({ event_date, start_time, end_time }) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(event_date || '')) return null
  const a = toMinutes(start_time)
  if (a == null) return { start: ymd(event_date), end: ymd(event_date, 1), allDay: true }
  let b = toMinutes(end_time)
  if (b == null) b = a + 120
  else if (b <= a) b += 1440
  return { start: utcStamp(event_date, a), end: utcStamp(event_date, b), allDay: false }
}

const icsText = (s) => String(s || '').replace(/[\\,;]/g, (c) => `\\${c}`).replace(/\r?\n/g, '\\n')

export function icsFile({ id, title, details, location, window: w }) {
  if (!w) return null
  const dt = (k, v) => (w.allDay ? `${k};VALUE=DATE:${v}` : `${k}:${v}`)
  const now = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '')
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Playladder//Ladder//EN', 'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${id}@playladder.in`,
    `DTSTAMP:${now}`,
    dt('DTSTART', w.start),
    dt('DTEND', w.end),
    `SUMMARY:${icsText(title)}`,
    location ? `LOCATION:${icsText(location)}` : null,
    details ? `DESCRIPTION:${icsText(details)}` : null,
    'END:VEVENT', 'END:VCALENDAR'
  ].filter(Boolean).join('\r\n')
}

export const icsHref = (ics) => `data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}`

export function googleCalendarUrl({ title, details, location, window: w }) {
  if (!w) return null
  const q = new URLSearchParams({ action: 'TEMPLATE', text: title || '', dates: `${w.start}/${w.end}` })
  if (details) q.set('details', details)
  if (location) q.set('location', location)
  return `https://calendar.google.com/calendar/render?${q}`
}

export const mapsUrl = (place) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`
