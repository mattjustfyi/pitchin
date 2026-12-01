import { describe, expect, it } from 'vitest'
import {
  describeDifferences,
  regenerateCommand,
  windowDays,
} from './freshness.ts'
import type { EventsFile, Occurrence, PublicSeries } from './output.ts'

const series: PublicSeries = {
  id: 'E001',
  event_name: 'Example working bee',
  organisation: 'Friends of Example Park',
  location: 'Example Park',
  regions: ['adelaide-east-hills'],
  kinds: ['bushland-parks'],
  source_url: 'https://example.org/',
  link_ok: true,
  registration: 'unknown',
  registration_note: 'not found',
  last_checked_at: '2026-11-19',
  last_checked_by: 'bot',
}

const occurrence = (date: string): Occurrence => ({
  id: `E001-s1-${date}`,
  series_id: 'E001',
  schedule_id: 's1',
  date,
  start_time: '10:00',
  end_time: '12:00',
  date_basis: 'recurrence',
})

const file: EventsFile = {
  generated_at: '2026-11-21T00:00:00.000Z',
  window: { from: '2026-11-21', to: '2027-02-18' },
  types: ['volunteering'],
  series: { E001: series },
  occurrences: [occurrence('2026-11-24'), occurrence('2026-12-01')],
}

describe('windowDays', () => {
  it('counts both ends', () => {
    expect(windowDays(file.window)).toBe(90)
    expect(windowDays({ from: '2026-11-21', to: '2026-11-21' })).toBe(1)
  })

  it('is not thrown off by a month or year boundary', () => {
    expect(windowDays({ from: '2026-12-31', to: '2027-01-01' })).toBe(2)
  })
})

describe('regenerateCommand', () => {
  it('repeats the window and every type', () => {
    expect(
      regenerateCommand({ ...file, types: ['volunteering', 'exercise'] }),
    ).toBe(
      'pnpm generate --from 2026-11-21 --days 90 --type volunteering --type exercise',
    )
  })
})

describe('describeDifferences', () => {
  it('ignores generated_at', () => {
    const later = { ...file, generated_at: '2026-12-01T00:00:00.000Z' }
    expect(describeDifferences(file, later)).toEqual([])
  })

  it('reports added, removed and changed occurrences', () => {
    const regenerated = {
      ...file,
      occurrences: [
        { ...occurrence('2026-11-24'), start_time: '09:00' },
        occurrence('2026-12-08'),
        occurrence('2026-12-15'),
      ],
    }
    expect(describeDifferences(file, regenerated)).toEqual([
      'occurrences: 2 added, 1 removed, 1 changed',
    ])
  })

  it('reports occurrences in a different order', () => {
    const regenerated = {
      ...file,
      occurrences: [...file.occurrences].reverse(),
    }
    expect(describeDifferences(file, regenerated)).toEqual([
      'occurrences: in a different order',
    ])
  })

  it('reports changed series details', () => {
    const regenerated = {
      ...file,
      series: { E001: { ...series, location: 'Elsewhere' } },
    }
    expect(describeDifferences(file, regenerated)).toEqual([
      'series: 1 changed',
    ])
  })

  it('reports a different window or types', () => {
    const regenerated = {
      ...file,
      window: { ...file.window, to: '2027-02-19' },
      types: ['exercise'],
    }
    expect(describeDifferences(file, regenerated)).toEqual([
      'window differs',
      'types differ',
    ])
  })
})
