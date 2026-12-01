// Expands source series into the occurrences of a date window.
// rrule is CommonJS, and Node can't see its named exports from ESM.
import rrule from 'rrule'
import {
  eventsFileSchema,
  type EventsFile,
  type Occurrence,
  type PublicSeries,
  type Window,
} from './output.ts'
import type { Schedule, Series, SourceFile } from './source.ts'

const { RRule } = rrule

export interface GenerateOptions {
  // First day of the window, YYYY-MM-DD.
  from: string
  // Number of days in the window, including `from`.
  days: number
  // Only series whose `type` is one of these are included. At least one.
  types: string[]
  // When the file was generated. Defaults to now.
  now?: Date
}

const dayMs = 24 * 60 * 60 * 1000

/** UTC midnight of a YYYY-MM-DD date. Throws if it isn't a real date. */
function parseDate(date: string): Date {
  const parsed = new Date(`${date}T00:00:00Z`)
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    Number.isNaN(parsed.getTime()) ||
    formatDate(parsed) !== date
  ) {
    throw new Error(`Not a valid YYYY-MM-DD date: "${date}"`)
  }
  return parsed
}

function formatDate(date: Date): string {
  return date.toISOString().slice(0, 10)
}

function addDays(date: string, days: number): string {
  return formatDate(new Date(parseDate(date).getTime() + days * dayMs))
}

/** The window from `from` for `days` days, inclusive. */
export function makeWindow(from: string, days: number): Window {
  if (!Number.isInteger(days) || days < 1) {
    throw new Error(`days must be a whole number of at least 1 (got ${days})`)
  }
  parseDate(from)
  return { from, to: addDays(from, days - 1) }
}

/** Start dates of a rule from `from` to `to`, inclusive. */
function ruleDates(rule: string, from: string, to: string): string[] {
  // The rules have no DTSTART, so anchor them at the start of the search.
  // Dates are UTC midnight, so the rule's days match the calendar dates.
  const options = RRule.parseString(rule)
  const start = parseDate(from)
  return new RRule({ ...options, dtstart: start })
    .between(start, parseDate(to), true)
    .map(formatDate)
}

/** Occurrences of one schedule that are on during the window. */
export function expandSchedule(
  seriesId: string,
  schedule: Schedule,
  window: Window,
): Occurrence[] {
  const duration = schedule.duration_days ?? 1
  // A multi-day occurrence that started before the window is still on in it.
  const searchFrom = addDays(window.from, -(duration - 1))

  const starts =
    'rrule' in schedule
      ? ruleDates(schedule.rrule, searchFrom, window.to)
      : schedule.rdates.filter((d) => d >= searchFrom && d <= window.to)
  const dateBasis = 'rrule' in schedule ? 'recurrence' : 'explicit'

  return [...new Set(starts)].sort().map((date) => ({
    id: `${seriesId}-${schedule.schedule_id}-${date}`,
    series_id: seriesId,
    schedule_id: schedule.schedule_id,
    date,
    ...(duration > 1 && { end_date: addDays(date, duration - 1) }),
    start_time: schedule.start_time,
    end_time: schedule.end_time,
    date_basis: dateBasis,
    ...(schedule.label !== undefined && { label: schedule.label }),
  }))
}

/** Only the fields that are safe to publish. */
function publicSeries(series: Series): PublicSeries {
  return {
    id: series.id,
    event_name: series.event_name,
    organisation: series.organisation,
    location: series.location,
    regions: series.regions,
    kinds: series.kinds,
    source_url: series.source_url,
    link_ok: series.link_ok,
    registration: series.registration,
    registration_note: series.registration_note,
    last_checked_at: series.last_checked_at,
    last_checked_by: series.last_checked_by,
  }
}

/** Date, then start time with untimed last, then id. */
function compareOccurrences(a: Occurrence, b: Occurrence): number {
  if (a.date !== b.date) return a.date < b.date ? -1 : 1
  if (a.start_time !== b.start_time) {
    if (a.start_time === null) return 1
    if (b.start_time === null) return -1
    return a.start_time < b.start_time ? -1 : 1
  }
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0
}

/** Builds the events file from a validated source file. */
export function generate(
  source: SourceFile,
  options: GenerateOptions,
): EventsFile {
  if (options.types.length === 0) {
    throw new Error('At least one series type is needed')
  }
  const window = makeWindow(options.from, options.days)
  const types = new Set(options.types)

  const series: Record<string, PublicSeries> = {}
  const occurrences: Occurrence[] = []
  for (const s of source) {
    if (!types.has(s.type)) continue
    const found = s.schedules.flatMap((schedule) =>
      expandSchedule(s.id, schedule, window),
    )
    if (found.length === 0) continue
    series[s.id] = publicSeries(s)
    occurrences.push(...found)
  }
  occurrences.sort(compareOccurrences)

  // Parsing catches any output that doesn't match the published schema.
  return eventsFileSchema.parse({
    generated_at: (options.now ?? new Date()).toISOString(),
    window,
    types: [...types],
    series,
    occurrences,
  })
}
