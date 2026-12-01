import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { expandSchedule, generate, makeWindow } from './generate.ts'
import { eventsFileSchema } from './output.ts'
import { sourceFileSchema, type Schedule, type Series } from './source.ts'

const times = { schedule_id: 's1', start_time: '10:00', end_time: '14:00' }

const dates = (schedule: Schedule, from: string, days: number) =>
  expandSchedule('E001', schedule, makeWindow(from, days)).map((o) => o.date)

const series = (overrides: Partial<Series> = {}): Series => ({
  id: 'E001',
  event_name: 'Example working bee',
  organisation: 'Friends of Example Park',
  dates_or_rule: 'Every Tuesday',
  location: 'Example Park',
  region: 'Adelaide metro',
  regions: ['adelaide-east-hills'],
  source_url: 'https://example.org/',
  link_ok: true,
  type: 'volunteering',
  category: 'Bushcare',
  kinds: ['bushland-parks'],
  registration: 'unknown',
  registration_note: 'not found',
  census_flags: 'internal note',
  last_checked_at: '2026-11-19',
  last_checked_by: 'bot',
  schedules: [{ rrule: 'FREQ=WEEKLY;BYDAY=TU', ...times }],
  schedule_notes: 'internal schedule note',
  ...overrides,
})

const now = new Date('2026-11-21T00:00:00Z')

describe('makeWindow', () => {
  it('includes the first and last days', () => {
    expect(makeWindow('2026-11-21', 1)).toEqual({
      from: '2026-11-21',
      to: '2026-11-21',
    })
    expect(makeWindow('2026-11-21', 90)).toEqual({
      from: '2026-11-21',
      to: '2027-02-18',
    })
  })

  it.each([0, -1, 1.5])('rejects %s days', (days) => {
    expect(() => makeWindow('2026-11-21', days)).toThrow()
  })

  it.each(['2026-02-30', '2026-1-1', 'tomorrow'])('rejects %s', (from) => {
    expect(() => makeWindow(from, 7)).toThrow()
  })
})

describe('expandSchedule', () => {
  it('expands a weekly rule from the window start', () => {
    const weekly = { rrule: 'FREQ=WEEKLY;BYDAY=TU,SA', ...times }
    // 2026-11-21 is a Saturday
    expect(dates(weekly, '2026-11-21', 14)).toEqual([
      '2026-11-21',
      '2026-11-24',
      '2026-11-28',
      '2026-12-01',
    ])
  })

  it('expands the last weekday of the month', () => {
    const lastSunday = { rrule: 'FREQ=MONTHLY;BYDAY=-1SU', ...times }
    expect(dates(lastSunday, '2026-11-01', 92)).toEqual([
      '2026-11-29',
      '2026-12-27',
      '2027-01-31',
    ])
  })

  it('skips months that BYMONTH leaves out', () => {
    const notDecOrJan = {
      rrule: 'FREQ=MONTHLY;BYDAY=3SU;BYMONTH=2,3,4,5,6,7,8,9,10,11',
      ...times,
    }
    expect(dates(notDecOrJan, '2026-11-01', 120)).toEqual([
      '2026-11-15',
      '2027-02-21',
    ])
  })

  it('marks rule dates as recurrence and builds ids', () => {
    const [first] = expandSchedule(
      'E018',
      { rrule: 'FREQ=MONTHLY;BYDAY=1TH', ...times, schedule_id: 's2' },
      makeWindow('2027-01-01', 31),
    )
    expect(first).toEqual({
      id: 'E018-s2-2027-01-07',
      series_id: 'E018',
      schedule_id: 's2',
      date: '2027-01-07',
      start_time: '10:00',
      end_time: '14:00',
      date_basis: 'recurrence',
    })
  })

  it('keeps rdates in the window as explicit dates', () => {
    const schedule = {
      rdates: ['2026-11-20', '2026-11-21', '2026-12-25', '2027-02-19'],
      ...times,
    }
    const occurrences = expandSchedule(
      'E001',
      schedule,
      makeWindow('2026-11-21', 90),
    )
    expect(occurrences.map((o) => o.date)).toEqual(['2026-11-21', '2026-12-25'])
    expect(occurrences.every((o) => o.date_basis === 'explicit')).toBe(true)
  })

  it('passes null times and labels through', () => {
    const [occurrence] = expandSchedule(
      'E001',
      {
        rdates: ['2026-12-01'],
        schedule_id: 's1',
        start_time: null,
        end_time: null,
        label: 'Open day',
      },
      makeWindow('2026-12-01', 1),
    )
    expect(occurrence).toMatchObject({
      start_time: null,
      end_time: null,
      label: 'Open day',
    })
    expect(occurrence).not.toHaveProperty('end_date')
  })

  describe('duration_days', () => {
    const window = makeWindow('2026-11-21', 90)

    it('is one occurrence with an end date', () => {
      const schedule = { rdates: ['2026-12-04'], ...times, duration_days: 4 }
      expect(expandSchedule('E244', schedule, window)).toEqual([
        expect.objectContaining({
          id: 'E244-s1-2026-12-04',
          date: '2026-12-04',
          end_date: '2026-12-07',
        }),
      ])
    })

    it('includes one that started before the window and is still on', () => {
      const schedule = { rdates: ['2026-11-20'], ...times, duration_days: 3 }
      expect(expandSchedule('E244', schedule, window)).toEqual([
        expect.objectContaining({ date: '2026-11-20', end_date: '2026-11-22' }),
      ])
    })

    it('leaves out one that ended before the window', () => {
      const schedule = { rdates: ['2026-11-18'], ...times, duration_days: 3 }
      expect(expandSchedule('E244', schedule, window)).toEqual([])
    })

    it('finds rule starts that are still on at the window start', () => {
      // The last Saturday of November 2026 is the 28th
      const schedule = {
        rrule: 'FREQ=MONTHLY;BYDAY=-1SA',
        ...times,
        duration_days: 2,
      }
      const occurrences = expandSchedule(
        'E180',
        schedule,
        makeWindow('2026-11-29', 30),
      )
      expect(occurrences).toEqual([
        expect.objectContaining({
          date: '2026-11-28',
          end_date: '2026-11-29',
          date_basis: 'recurrence',
        }),
        expect.objectContaining({ date: '2026-12-26', end_date: '2026-12-27' }),
      ])
    })
  })
})

describe('generate', () => {
  const options = { from: '2026-12-01', days: 7, types: ['volunteering'], now }

  it('gives each schedule on the same date its own id', () => {
    const file = generate(
      [
        series({
          schedules: [
            { rrule: 'FREQ=WEEKLY;BYDAY=TU', ...times },
            {
              rrule: 'FREQ=WEEKLY;BYDAY=TU',
              schedule_id: 's2',
              start_time: '13:00',
              end_time: '15:00',
            },
          ],
        }),
      ],
      options,
    )
    expect(file.occurrences.map((o) => o.id)).toEqual([
      'E001-s1-2026-12-01',
      'E001-s2-2026-12-01',
    ])
  })

  it('only includes the given types', () => {
    const file = generate(
      [series(), series({ id: 'E002', type: 'exercise' })],
      options,
    )
    expect(Object.keys(file.series)).toEqual(['E001'])
    expect(file.types).toEqual(['volunteering'])

    const both = generate(
      [series(), series({ id: 'E002', type: 'exercise' })],
      {
        ...options,
        types: ['volunteering', 'exercise'],
      },
    )
    expect(Object.keys(both.series).sort()).toEqual(['E001', 'E002'])
  })

  it('needs at least one type', () => {
    expect(() => generate([series()], { ...options, types: [] })).toThrow()
  })

  it('only lists series with occurrences, without internal fields', () => {
    const file = generate(
      [
        series(),
        series({ id: 'E002', schedules: [] }),
        series({
          id: 'E003',
          schedules: [{ rdates: ['2027-06-01'], ...times }],
        }),
      ],
      options,
    )
    expect(Object.keys(file.series)).toEqual(['E001'])
    const published = file.series.E001
    for (const field of [
      'census_flags',
      'schedules',
      'schedule_notes',
      'dates_or_rule',
      'region',
      'category',
      'type',
    ]) {
      expect(published).not.toHaveProperty(field)
    }
    expect(published).toMatchObject({ id: 'E001', link_ok: true })
  })

  it('sorts by date, then start time with untimed last, then id', () => {
    const file = generate(
      [
        series({
          id: 'E002',
          schedules: [
            {
              rdates: ['2026-12-02'],
              schedule_id: 's1',
              start_time: null,
              end_time: null,
            },
          ],
        }),
        series({
          id: 'E003',
          schedules: [{ rdates: ['2026-12-02', '2026-12-01'], ...times }],
        }),
        series({
          id: 'E001',
          schedules: [
            {
              rdates: ['2026-12-02'],
              ...times,
              start_time: '08:00',
            },
            { rdates: ['2026-12-02'], ...times, schedule_id: 's2' },
          ],
        }),
      ],
      options,
    )
    expect(file.occurrences.map((o) => o.id)).toEqual([
      'E003-s1-2026-12-01',
      'E001-s1-2026-12-02',
      'E001-s2-2026-12-02',
      'E003-s1-2026-12-02',
      'E002-s1-2026-12-02',
    ])
  })

  it('records the window and generation time', () => {
    const file = generate([series()], options)
    expect(file.generated_at).toBe('2026-11-21T00:00:00.000Z')
    expect(file.window).toEqual({ from: '2026-12-01', to: '2026-12-07' })
    expect(eventsFileSchema.parse(file)).toEqual(file)
  })

  it('generates a valid file from the real source data', () => {
    const text = readFileSync(
      new URL('../../../data/working-bee-events-rrule.json', import.meta.url),
      'utf8',
    )
    const source = sourceFileSchema.parse(JSON.parse(text))
    const file = generate(source, {
      from: '2026-11-21',
      days: 90,
      types: ['volunteering'],
      now,
    })
    expect(eventsFileSchema.parse(file)).toEqual(file)
    expect(file.occurrences.length).toBeGreaterThan(0)
    // E244 is an exercise series, so only another type list includes it
    expect(file.series).not.toHaveProperty('E244')
    const withExercise = generate(source, {
      from: '2026-11-21',
      days: 90,
      types: ['volunteering', 'exercise'],
      now,
    })
    // Its 20 Nov event runs to the 22nd, so it's still on at the window start
    expect(withExercise.occurrences).toContainEqual(
      expect.objectContaining({
        series_id: 'E244',
        date: '2026-11-20',
        end_date: '2026-11-22',
      }),
    )
  })
})
