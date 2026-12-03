// Builds the WhatsApp-group announcement for a session, in the club's usual
// format. Pure (no I/O) so it's unit-testable; the admin share screen lets
// the organizer edit the result before sending.

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export function ordinal(n) {
  const v = n % 100
  if (v >= 11 && v <= 13) return `${n}th`
  return `${n}${{ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th'}`
}

// "2026-12-03" -> "Thursday, Dec 3rd"
export function formatDate(ymd) {
  const d = new Date(`${ymd}T00:00:00`)
  if (isNaN(d)) return ymd || ''
  return `${DAYS[d.getDay()]}, ${MONTHS[d.getMonth()]} ${ordinal(d.getDate())}`
}

// "20:00" -> "8:00 PM"
function to12h(hhmm) {
  const m = String(hhmm || '').match(/(\d{1,2}):(\d{2})/)
  if (!m) return hhmm || ''
  const h = Number(m[1])
  return `${((h + 11) % 12) + 1}:${m[2]} ${h >= 12 ? 'PM' : 'AM'}`
}

// "20:00 - 22:00" -> "8:00 PM – 10:00 PM"
export function formatTimeRange(time) {
  const [from, to] = String(time || '').split(/\s*[-–]\s*/)
  return to ? `${to12h(from)} – ${to12h(to)}` : to12h(from)
}

function partOfDay(time) {
  const h = Number(String(time || '').match(/^(\d{1,2})/)?.[1])
  if (isNaN(h)) return ''
  return h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening'
}

function defaultBlurb(session) {
  const day = new Date(`${session.date}T00:00:00`).getDay()
  const weekend = day === 0 || day === 6
  if (session.event_type?.startsWith('dupr')) {
    return 'Competitive DUPR-rated games — bring your A-game and get your rating moving. Make sure your DUPR ID is on your registration.'
  }
  return weekend
    ? "Start the weekend right with good rallies and great company. Whether you're new to pickleball or play regularly, come join us for some fun social doubles."
    : "Midweek games, good rallies, and the perfect way to unwind after work. Whether you're new to pickleball or play regularly, come join us for some fun social doubles."
}

// Rough court count for the format line: ~5 players a court, at least 1.
function courtCount(maxSlots) {
  return Math.max(1, Math.round(Number(maxSlots || 0) / 5))
}

/**
 * @param {object} session  sessions row (date, time, title, description, price, max_slots, beginner_slots, event_type, venue, id)
 * @param {object} opts
 * @param {{name?:string,address?:string}} [opts.venue]
 * @param {{label?:string,upi_id:string}[]} [opts.upis]
 * @param {string} [opts.siteUrl]  e.g. "https://www.dinkovercoffee.com"
 */
export function buildSessionAnnouncement(session, { venue, upis = [], siteUrl = 'https://www.dinkovercoffee.com' } = {}) {
  const day = DAYS[new Date(`${session.date}T00:00:00`).getDay()] || ''
  const heading = session.title?.trim() || `${day} ${partOfDay(session.time)} Pickleball with DoC`.replace(/\s+/g, ' ')
  const blurb = session.description?.trim() || defaultBlurb(session)

  const venueName = venue?.name || session.venue || ''
  const address = (venue?.address || '').replace(/\s+/g, ' ').replace(/,?\s*Bengaluru$/i, '').trim()
  const where = [venueName, address].filter(Boolean).join(' - ')

  const max = Number(session.max_slots || 0)
  const beginners = Number(session.beginner_slots || 0)
  const price = Number(session.price || 0)
  const nonPickleball = session.event_type === 'non_pickleball'

  const lines = [heading, '', blurb, '']
  if (where) lines.push(`📍 ${where}`)
  lines.push(`📅 ${formatDate(session.date)}`)
  lines.push(`⏰ ${formatTimeRange(session.time)}`)

  if (!nonPickleball) {
    lines.push('', 'Format:', '* 15 mins warm-up & drills', `* Rotating partner doubles games (${courtCount(max)} court${courtCount(max) > 1 ? 's' : ''})`)
  }

  lines.push('', price > 0 ? `Entry: ₹${price % 1 ? price.toFixed(2) : price} per head` : 'Entry: Free')
  if (price > 0) {
    upis.forEach((u, i) => {
      const label = u.label?.trim() || `UPI ID ${String(i + 1).padStart(2, '0')}`
      lines.push(`${label}: ${u.upi_id}`)
    })
  }

  if (max > 0) {
    lines.push('')
    if (beginners > 0 && beginners < max) {
      lines.push(`Max ${max}ppl (${beginners} Beginners + ${max - beginners} Intermediate)`)
      lines.push(` - Beginner (Getting started - Max ${beginners}ppl)`)
      lines.push(` - Intermediate (Regular players - Max ${max - beginners}ppl)`)
    } else {
      lines.push(`Max ${max}ppl`)
    }
  }

  lines.push('')
  lines.push(price > 0
    ? 'Please use the form to reserve your slot and share a screenshot once payment is completed to confirm your slot.'
    : 'Please use the form to reserve your slot.')
  lines.push('')
  const link = `${siteUrl.replace(/\/$/, '')}/events${session.id ? `?session=${encodeURIComponent(session.id)}` : ''}`
  lines.push(`📝 Registration form: ${link}`)

  return lines.join('\n')
}
