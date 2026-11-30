import { describe, expect, it } from 'vitest'
import * as z from 'zod'
import {
  kindSchema,
  regionSchema,
  scheduleSchema,
  seriesSchema,
  sourceFileSchema,
} from './index.ts'

const times = { schedule_id: 's1', start_time: '10:00', end_time: '14:00' }
const weekly = { rrule: 'FREQ=WEEKLY;BYDAY=TU', ...times }

const series = {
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
  census_flags: null,
  last_checked_at: '2026-11-19',
  last_checked_by: 'bot',
  schedules: [weekly],
  schedule_notes: null,
}

describe('scheduleSchema', () => {
  it.each([
    ['a weekly rrule', weekly],
    [
      'several monthly days, excluding months',
      { rrule: 'FREQ=MONTHLY;BYDAY=1TH,-1SU;BYMONTH=2,12', ...times },
    ],
    ['rdates', { rdates: ['2026-12-19', '2027-01-16'], ...times }],
    ['a label', { ...weekly, label: 'Open day' }],
    ['duration_days', { ...weekly, duration_days: 2 }],
    ['null times', { ...weekly, start_time: null, end_time: null }],
    ['a hyphenated schedule_id', { ...weekly, schedule_id: 'open-day' }],
  ])('accepts %s', (_, schedule) => {
    expect(scheduleSchema.parse(schedule)).toEqual(schedule)
  })

  it.each([
    ['neither rrule nor rdates', times],
    ['both rrule and rdates', { ...weekly, rdates: ['2026-12-19'] }],
    ['empty rdates', { rdates: [], ...times }],
    ['a date that does not exist', { rdates: ['2026-02-30'], ...times }],
    ['a missing time', { rrule: weekly.rrule, start_time: '10:00' }],
    ['a time that is not HH:MM', { ...weekly, start_time: '9:00' }],
    ['a one day duration', { ...weekly, duration_days: 1 }],
    ['an unknown key', { ...weekly, lable: 'Tour' }],
    ['a missing schedule_id', { ...weekly, schedule_id: undefined }],
    ['an empty schedule_id', { ...weekly, schedule_id: '' }],
    ['an uppercase schedule_id', { ...weekly, schedule_id: 'S1' }],
    ['a schedule_id with spaces', { ...weekly, schedule_id: 'open day' }],
  ])('rejects %s', (_, schedule) => {
    expect(scheduleSchema.safeParse(schedule).success).toBe(false)
  })

  it.each([
    'FREQ=DAILY',
    'FREQ=WEEKLY',
    'FREQ=WEEKLY;BYDAY=2SA',
    'FREQ=MONTHLY;BYDAY=SA',
    'FREQ=MONTHLY;BYDAY=6SA',
    'FREQ=WEEKLY;BYDAY=TU;INTERVAL=2',
    'FREQ=WEEKLY;BYDAY=TU;COUNT=3',
    'FREQ=WEEKLY;BYDAY=TU;BYMONTH=13',
    'DTSTART:20261121\nRRULE:FREQ=WEEKLY;BYDAY=TU',
  ])('rejects the rrule %j', (rrule) => {
    expect(scheduleSchema.safeParse({ ...weekly, rrule }).success).toBe(false)
  })
})

describe('seriesSchema', () => {
  it('accepts a series', () => {
    expect(seriesSchema.parse(series)).toEqual(series)
  })

  it('accepts a human check', () => {
    const checked = { ...series, last_checked_by: 'human' }
    expect(seriesSchema.safeParse(checked).success).toBe(true)
  })

  it('accepts a series with no schedules or source URL', () => {
    const backlog = { ...series, schedules: [], source_url: 'not found' }
    expect(seriesSchema.safeParse(backlog).success).toBe(true)
  })

  it('accepts several regions and kinds', () => {
    const boundary = {
      ...series,
      regions: ['adelaide-south', 'fleurieu-kangaroo-island'],
      kinds: ['bushland-parks', 'wildlife'],
    }
    expect(seriesSchema.safeParse(boundary).success).toBe(true)
  })

  it('accepts empty regions and kinds on a series with no schedules', () => {
    const backlog = { ...series, schedules: [], regions: [], kinds: [] }
    expect(seriesSchema.safeParse(backlog).success).toBe(true)
  })

  it('accepts empty kinds on a scheduled exercise series', () => {
    const walk = { ...series, type: 'exercise', kinds: [] }
    expect(seriesSchema.safeParse(walk).success).toBe(true)
  })

  it('still needs regions on a scheduled exercise series', () => {
    const walk = { ...series, type: 'exercise', kinds: [], regions: [] }
    expect(seriesSchema.safeParse(walk).error?.issues).toMatchObject([
      { path: ['regions'] },
    ])
  })

  it('accepts several schedules with different schedule_ids', () => {
    const shifts = {
      ...series,
      schedules: [
        weekly,
        { ...weekly, schedule_id: 's2', start_time: '13:00' },
      ],
    }
    expect(seriesSchema.safeParse(shifts).success).toBe(true)
  })

  it('rejects a duplicate schedule_id within a series', () => {
    const shifts = { ...series, schedules: [weekly, weekly] }
    expect(seriesSchema.safeParse(shifts).error?.issues).toMatchObject([
      {
        message: 'Duplicate schedule_id "s1"',
        path: ['schedules', 1, 'schedule_id'],
      },
    ])
  })

  it('accepts link_ok false', () => {
    expect(seriesSchema.safeParse({ ...series, link_ok: false }).success).toBe(
      true,
    )
  })

  it.each([
    ['an empty string', { organisation: '' }],
    ['a source_url that is not a URL', { source_url: 'see website' }],
    ['a non-http source_url', { source_url: 'mailto:a@example.org' }],
    ['a missing field', { census_flags: undefined }],
    ['a missing link_ok', { link_ok: undefined }],
    ['a non-boolean link_ok', { link_ok: 'false' }],
    ['an unknown key', { kind: 'wildlife' }],
    [
      'a last_checked_at that is not a month',
      { last_checked_at: '2026-13-40' },
    ],
    ['a last_checked_at that is not ISO', { last_checked_at: '19 Nov' }],
    ['a missing last_checked_at', { last_checked_at: undefined }],
    ['an unknown last_checked_by', { last_checked_by: 'robot' }],
    ['a missing last_checked_by', { last_checked_by: undefined }],
    ['an invalid registration', { registration: 'maybe' }],
    ['a missing registration', { registration: undefined }],
    ['the old application_required key', { application_required: 'none' }],
    ['a missing regions', { regions: undefined }],
    ['an unknown region', { regions: ['adelaide-metro'] }],
    ['a region that is not an array', { regions: 'adelaide-south' }],
    ['a duplicate region', { regions: ['adelaide-south', 'adelaide-south'] }],
    ['empty regions on a scheduled series', { regions: [] }],
    ['a missing kinds', { kinds: undefined }],
    ['an unknown kind', { kinds: ['exercise'] }],
    ['a duplicate kind', { kinds: ['wildlife', 'wildlife'] }],
    ['empty kinds on a scheduled series', { kinds: [] }],
  ])('rejects %s', (_, change) => {
    expect(seriesSchema.safeParse({ ...series, ...change }).success).toBe(false)
  })
})

describe('regionSchema and kindSchema', () => {
  it('include statewide-roving as a region', () => {
    expect(regionSchema.options).toContain('statewide-roving')
  })

  it('have the planned kinds', () => {
    expect(kindSchema.options).toEqual([
      'bushland-parks',
      'community',
      'wildlife',
      'heritage',
    ])
  })
})

describe('sourceFileSchema', () => {
  it('rejects duplicate series ids', () => {
    const result = sourceFileSchema.safeParse([series, series])
    expect(result.error?.issues).toMatchObject([
      { message: 'Duplicate series id "E001"', path: [1, 'id'] },
    ])
  })

  it('says where a bad value is', () => {
    const bad = { ...series, schedules: [{ ...weekly, start_time: '9am' }] }
    const result = sourceFileSchema.safeParse([bad])
    expect(z.prettifyError(result.error!)).toContain(
      '[0].schedules[0].start_time',
    )
  })
})
