import { useEffect, useState } from 'react'
import type { EventsFile, Occurrence, PublicSeries } from '@pitchin/events'

type State =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: EventsFile }

function App() {
  const [state, setState] = useState<State>({ status: 'loading' })

  useEffect(() => {
    fetch('/events.json')
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        return response.json() as Promise<EventsFile>
      })
      .then((data) => setState({ status: 'ready', data }))
      .catch((error: unknown) =>
        setState({ status: 'error', message: String(error) }),
      )
  }, [])

  if (state.status === 'loading') return <p>Loading events…</p>
  if (state.status === 'error') {
    return <p>Couldn't load events: {state.message}</p>
  }

  const { series, occurrences } = state.data
  return (
    <main>
      <h1>Pitch In</h1>
      <p>
        Drop-in volunteering in South Australia. Always confirm on the official
        page before you go.
      </p>
      <ul>
        {occurrences.map((occurrence) => (
          <EventRow
            key={occurrence.id}
            occurrence={occurrence}
            series={series[occurrence.series_id]}
          />
        ))}
      </ul>
    </main>
  )
}

function EventRow({
  occurrence,
  series,
}: {
  occurrence: Occurrence
  series: PublicSeries
}) {
  return (
    <li>
      {formatDate(occurrence)} · {formatTime(occurrence)} · {series.event_name}
      {occurrence.label && ` (${occurrence.label})`} · {series.organisation} ·{' '}
      {series.regions.join(', ')}
      {series.link_ok && (
        <>
          {' '}
          · <a href={series.source_url}>Official page</a>
        </>
      )}
    </li>
  )
}

function formatDate({ date, end_date }: Occurrence): string {
  return end_date ? `${date} to ${end_date}` : date
}

function formatTime({ start_time, end_time }: Occurrence): string {
  if (!start_time) return 'Time not listed'
  return end_time ? `${start_time}–${end_time}` : start_time
}

export default App
