import { useMemo } from 'react'
import { FORMATS } from '../../lib/formats.js'
import { groupTables, finalTable, seedsFromFinal, groupLetter } from '../../lib/stages.js'
import { StandingsTable } from './parts.jsx'

// Tables for an event with groups and a final: the final first once it's
// drawn, then each group, with the players who went through marked.
export function GroupResults({ event, players, fixtures, highlight }) {
  const fmt = FORMATS[event.format]
  const tables = useMemo(() => groupTables(event.format, players, fixtures), [event.format, players, fixtures])
  const seeds = useMemo(() => seedsFromFinal(fixtures), [fixtures])
  const final = useMemo(() => finalTable(event.format, players, fixtures, seeds), [event.format, players, fixtures, seeds])
  const plateSeeds = useMemo(() => seedsFromFinal(fixtures, 'plate'), [fixtures])
  const plate = useMemo(() => finalTable(event.format, players, fixtures, plateSeeds, 'plate'), [event.format, players, fixtures, plateSeeds])
  const marks = useMemo(() => new Map([...plateSeeds.map(id => [id, 'Plate']), ...seeds.map(id => [id, 'Final'])]), [seeds, plateSeeds])
  return (
    <div className="space-y-6">
      {final.length > 0 && (
        <section aria-label="Final">
          <h3 className="mb-2.5 text-sm font-extrabold uppercase tracking-[0.1em] text-primary">Final</h3>
          <StandingsTable rows={final} rankBy={fmt.rankBy} highlight={highlight} />
        </section>
      )}
      {plate.length > 0 && (
        <section aria-label="Plate">
          <h3 className="mb-2.5 text-sm font-extrabold uppercase tracking-[0.1em] text-primary">Plate</h3>
          <StandingsTable rows={plate} rankBy={fmt.rankBy} highlight={highlight} />
        </section>
      )}
      {tables.map(t => (
        <section key={t.group} aria-label={`Group ${groupLetter(t.group)}`}>
          <h3 className="mb-2.5 text-sm font-extrabold uppercase tracking-[0.1em] text-primary">Group {groupLetter(t.group)}</h3>
          <StandingsTable rows={t.rows} rankBy={fmt.rankBy} highlight={highlight} marks={marks} />
          {t.rows.some(r => r.avg != null) && <p className="mt-2 text-xs text-muted">Ranked per game, as some players had one more game than others.</p>}
        </section>
      ))}
    </div>
  )
}

// The final's (or plate's) table, for podiums: empty until it's drawn.
export function useFinalRows(event, players, fixtures, stage = 'final') {
  return useMemo(() => finalTable(event.format, players, fixtures, seedsFromFinal(fixtures, stage), stage), [event.format, players, fixtures, stage])
}
