// Schema for the generated file the site loads: occurrences expanded from the
// source series over a date window, plus the public details of each series.
import * as z from 'zod'
import { seriesSchema } from './source.ts'

const date = z.iso.date()
const time = z.iso.time({ precision: -1 })

// How we know an occurrence happens on its date. Explicit dates were published
// as dates; recurrence dates were worked out from a repeating rule.
export const dateBasisSchema = z.enum(['explicit', 'recurrence'])
export type DateBasis = z.infer<typeof dateBasisSchema>

export const occurrenceSchema = z.strictObject({
  // `${series_id}-${schedule_id}-${date}`, such as E018-s2-2027-01-17
  id: z.string().min(1),
  series_id: z.string().min(1),
  schedule_id: z.string().min(1),
  // The first day. A multi-day occurrence can start before the window, as long
  // as it is still running inside it.
  date,
  // The last day of a multi-day occurrence, inclusive. Absent for one day.
  end_date: date.optional(),
  // Local South Australian wall-clock times. Null when not published.
  start_time: time.nullable(),
  end_time: time.nullable(),
  date_basis: dateBasisSchema,
  label: z.string().min(1).optional(),
})
export type Occurrence = z.infer<typeof occurrenceSchema>

// The series fields the site shows. The file is public, so internal notes and
// raw source text are left out.
const { shape } = seriesSchema
export const publicSeriesSchema = z.strictObject({
  id: shape.id,
  event_name: shape.event_name,
  organisation: shape.organisation,
  location: shape.location,
  regions: shape.regions,
  kinds: shape.kinds,
  source_url: shape.source_url,
  link_ok: shape.link_ok,
  registration: shape.registration,
  registration_note: shape.registration_note,
  last_checked_at: shape.last_checked_at,
  last_checked_by: shape.last_checked_by,
})
export type PublicSeries = z.infer<typeof publicSeriesSchema>

export const windowSchema = z.strictObject({
  // First and last days, inclusive.
  from: date,
  to: date,
})
export type Window = z.infer<typeof windowSchema>

export const eventsFileSchema = z
  .strictObject({
    generated_at: z.iso.datetime(),
    window: windowSchema,
    // The series types that were included, so the file can be regenerated
    // with the same options to check it is up to date.
    types: z.array(z.string().min(1)).min(1),
    // Keyed by series id. Only series with an occurrence in the file.
    series: z.record(z.string(), publicSeriesSchema),
    // Sorted by date, then start time, then id.
    occurrences: z.array(occurrenceSchema),
  })
  .superRefine(({ window, series, occurrences }, ctx) => {
    if (window.to < window.from) {
      ctx.addIssue({
        code: 'custom',
        message: 'window.to is before window.from',
        path: ['window', 'to'],
      })
    }
    occurrences.forEach((occurrence, index) => {
      if (!Object.hasOwn(series, occurrence.series_id)) {
        ctx.addIssue({
          code: 'custom',
          message: `Unknown series_id "${occurrence.series_id}"`,
          path: ['occurrences', index, 'series_id'],
        })
      }
    })
  })
export type EventsFile = z.infer<typeof eventsFileSchema>
