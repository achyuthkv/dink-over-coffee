// DUPR bulk match import. Column order and names must match DUPR's
// bulk-match-import template exactly, or the upload is rejected.
export const DUPR_CLUB_ID = '4539630984'

export const DUPR_HEADER = [
  'matchType', 'event', 'date',
  'playerA1', 'playerA1DuprId', 'playerA1ExternalId',
  'playerA2', 'playerA2DuprId', 'playerA2ExternalId',
  'playerB1', 'playerB1DuprId', 'playerB1ExternalId',
  'playerB2', 'playerB2DuprId', 'playerB2ExternalId',
  'teamAGame1', 'teamBGame1', 'teamAGame2', 'teamBGame2', 'teamAGame3', 'teamBGame3',
  'teamAGame4', 'teamBGame4', 'teamAGame5', 'teamBGame5',
  'clubId', 'location', 'scoreType'
]

// Quote only when needed, as in DUPR's sample file.
export function csvField(v) {
  const s = String(v ?? '')
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

/**
 * One row per completed fixture. A ladder game is a single game, so only
 * game 1 is filled; games 2-5 stay empty. A fixture without a second
 * player on either side is exported as singles (S).
 *
 * @param event   ladder_events row (name, event_date, venue)
 * @param players ladder players ({ id, name })
 * @param fixtures ladder fixtures ({ a1, a2, b1, b2, score_a, score_b, status })
 * @param duprId  (ladderPlayerId) => DUPR ID string or ''
 */
export function duprRows({ event, players, fixtures, duprId = () => '', clubId = DUPR_CLUB_ID, scoreType = 'SIDEOUT' }) {
  const byId = new Map(players.map(p => [p.id, p]))
  const nm = (pid) => (pid && byId.get(pid)?.name) || ''
  const id = (pid) => (pid && String(duprId(pid) || '').trim().toUpperCase()) || ''
  const player = (pid) => [nm(pid), id(pid), '']
  return fixtures
    .filter(f => f.status === 'completed' && f.score_a != null && f.score_b != null)
    .sort((x, y) => (x.round ?? 0) - (y.round ?? 0) || (x.court ?? 0) - (y.court ?? 0))
    .map(f => [
      f.a2 && f.b2 ? 'D' : 'S',
      event.name || '',
      String(event.event_date || '').slice(0, 10),
      ...player(f.a1), ...player(f.a2), ...player(f.b1), ...player(f.b2),
      f.score_a, f.score_b, '', '', '', '', '', '', '', '',
      clubId, event.venue || '', scoreType
    ])
}

export function buildDuprCsv(opts) {
  return [DUPR_HEADER, ...duprRows(opts)].map(r => r.map(csvField).join(',')).join('\n') + '\n'
}

// Ladder players with at least one completed game but no DUPR ID: DUPR
// cannot match them, so the organizer should fill these in before upload.
export function missingDuprIds({ players, fixtures, duprId = () => '' }) {
  const seen = new Set()
  for (const f of fixtures) {
    if (f.status !== 'completed') continue
    for (const pid of [f.a1, f.a2, f.b1, f.b2]) if (pid && !String(duprId(pid) || '').trim()) seen.add(pid)
  }
  return players.filter(p => seen.has(p.id)).map(p => p.name)
}
