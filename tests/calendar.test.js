import { describe, it, expect } from 'vitest'
import { calendarWindow, icsFile, googleCalendarUrl, mapsUrl } from '../frontend/src/lib/calendar.js'

describe('calendarWindow', () => {
  it('needs a date', () => {
    expect(calendarWindow({ event_date: null, start_time: '18:00:00' })).toBe(null)
  })
  it('is all day without a start time', () => {
    expect(calendarWindow({ event_date: '2026-12-31' })).toEqual({ start: '20261231', end: '20270101', allDay: true })
  })
  it('writes IST times in UTC', () => {
    expect(calendarWindow({ event_date: '2026-12-16', start_time: '19:00:00', end_time: '21:30:00' }))
      .toEqual({ start: '20261216T133000Z', end: '20261216T160000Z', allDay: false })
  })
  it('runs two hours without an end, and past midnight when the end is earlier', () => {
    expect(calendarWindow({ event_date: '2026-12-16', start_time: '06:00' }).end).toBe('20261216T023000Z')
    expect(calendarWindow({ event_date: '2026-12-16', start_time: '23:00', end_time: '01:00' }).end).toBe('20261216T193000Z')
  })
  it('handles an early-morning start that is the previous day in UTC', () => {
    expect(calendarWindow({ event_date: '2026-12-16', start_time: '05:00' }).start).toBe('20261215T233000Z')
  })
})

describe('icsFile and links', () => {
  const window = calendarWindow({ event_date: '2026-12-16', start_time: '19:00', end_time: '21:00' })
  it('builds an escaped event', () => {
    const ics = icsFile({ id: 'abc', title: 'Midweek dinks, doubles', location: 'Court 1; Jayanagar', window })
    expect(ics).toContain('UID:abc@playladder.in')
    expect(ics).toContain('DTSTART:20261216T133000Z')
    expect(ics).toContain('SUMMARY:Midweek dinks\\, doubles')
    expect(ics).toContain('LOCATION:Court 1\\; Jayanagar')
    expect(ics.split('\r\n')[0]).toBe('BEGIN:VCALENDAR')
  })
  it('uses dates for all-day events', () => {
    expect(icsFile({ id: 'x', title: 't', window: calendarWindow({ event_date: '2026-12-16' }) })).toContain('DTSTART;VALUE=DATE:20261216')
  })
  it('links to Google Calendar and Maps', () => {
    const g = new URL(googleCalendarUrl({ title: 'Midweek dinks', location: 'Playmania', window }))
    expect(g.searchParams.get('dates')).toBe('20261216T133000Z/20261216T153000Z')
    expect(g.searchParams.get('location')).toBe('Playmania')
    expect(mapsUrl('Playmania, Jayanagar')).toBe('https://www.google.com/maps/search/?api=1&query=Playmania%2C%20Jayanagar')
  })
  it('gives nothing without a date', () => {
    expect(icsFile({ id: 'x', title: 't', window: null })).toBe(null)
    expect(googleCalendarUrl({ title: 't', window: null })).toBe(null)
  })
})
