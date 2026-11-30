// Schema for the hand and bot curated source file of event series.
// Field names are snake_case to match the JSON.
import * as z from 'zod'

const text = z.string().min(1)

// Local wall-clock time, HH:MM.
const time = z.iso.time({ precision: -1 })

// Only the rule shapes that can be expanded from any anchor date. DTSTART,
// UNTIL, COUNT and INTERVAL are rejected: INTERVAL needs a real anchor date.
const day = '(MO|TU|WE|TH|FR|SA|SU)'
const nthDay = `-?[1-5]${day}`
const month = '(1[0-2]|[1-9])'
const list = (item: string) => `${item}(,${item})*`
const rrulePattern = new RegExp(
  `^FREQ=(WEEKLY;BYDAY=${list(day)}|MONTHLY;BYDAY=${list(nthDay)})` +
    `(;BYMONTH=${list(month)})?$`,
)
const rrule = z.string().regex(rrulePattern, {
  error:
    'Expected a weekly or monthly BYDAY rule with optional BYMONTH, such as FREQ=MONTHLY;BYDAY=-1SU',
})

export const lastCheckedBySchema = z.enum(['bot', 'human'])

// Whether people must sign up before turning up.
export const registrationSchema = z.enum([
  'none',
  'required',
  'membership',
  'unknown',
])
export type Registration = z.infer<typeof registrationSchema>

// Filter regions. A series near a boundary can be in more than one. Groups
// such as "All Adelaide" are defined in code, not stored on series.
export const regionSchema = z.enum([
  'adelaide-cbd-inner',
  'adelaide-north',
  'adelaide-north-east',
  'adelaide-east-hills',
  'adelaide-south',
  'adelaide-west',
  'adelaide-plains',
  'barossa-mid-north',
  'fleurieu-kangaroo-island',
  'murraylands-riverland',
  'limestone-coast',
  'yorke-peninsula',
  'eyre-western',
  'flinders-outback',
  // Not tied to one region; only matches "All South Australia".
  'statewide-roving',
])
export type Region = z.infer<typeof regionSchema>

// Filter kinds of activity. A series can be more than one.
export const kindSchema = z.enum([
  'bushland-parks',
  'community',
  'wildlife',
  'heritage',
])
export type Kind = z.infer<typeof kindSchema>

// Series of this type are kept in the source but left out of v1, so they
// don't need kinds.
const excludedType = 'exercise'

// Identifies a schedule within its series, so occurrence IDs survive
// schedules being reordered, added or removed. Never change one once set.
const scheduleId = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, {
  error: 'Expected lowercase letters, digits and hyphens, such as s1',
})

const scheduleFields = {
  schedule_id: scheduleId,
  start_time: time.nullable(),
  end_time: time.nullable(),
  label: text.optional(),
  // Set on events that span several days, starting on each matched date.
  duration_days: z.int().min(2).optional(),
}

export const rruleScheduleSchema = z.strictObject({
  rrule,
  ...scheduleFields,
})

export const rdatesScheduleSchema = z.strictObject({
  rdates: z.array(z.iso.date()).min(1),
  ...scheduleFields,
})

// A schedule has exactly one of rrule or rdates.
export const scheduleSchema = z.union([
  rruleScheduleSchema,
  rdatesScheduleSchema,
])

const unique = <T>(items: T[]) => new Set(items).size === items.length

export const seriesSchema = z
  .strictObject({
    id: text,
    event_name: text,
    organisation: text,
    dates_or_rule: text,
    location: text,
    // The original free-text region the regions were derived from.
    region: text,
    regions: z
      .array(regionSchema)
      .refine(unique, { error: 'Duplicate region' }),
    source_url: z.union([z.httpUrl(), z.literal('not found')], {
      error: 'Expected an http(s) URL or "not found"',
    }),
    // False when source_url is known to be bad; the site hides the link.
    link_ok: z.boolean(),
    type: text,
    // The original free-text category the kinds were derived from.
    category: text,
    kinds: z.array(kindSchema).refine(unique, { error: 'Duplicate kind' }),
    registration: registrationSchema,
    // The original free text the registration value was derived from.
    registration_note: text,
    census_flags: text.nullable(),
    // When the series was last checked against its source, and by whom.
    last_checked_at: z.iso.date(),
    last_checked_by: lastCheckedBySchema,
    // Empty when there are no published or inferable dates.
    schedules: z.array(scheduleSchema),
    schedule_notes: text.nullable(),
  })
  // Series with schedules appear on the site, so the filters need values.
  .superRefine(({ schedules, regions, kinds, type }, ctx) => {
    const seen = new Set<string>()
    schedules.forEach(({ schedule_id }, index) => {
      if (seen.has(schedule_id)) {
        ctx.addIssue({
          code: 'custom',
          message: `Duplicate schedule_id "${schedule_id}"`,
          path: ['schedules', index, 'schedule_id'],
        })
      }
      seen.add(schedule_id)
    })

    if (schedules.length === 0) return
    if (regions.length === 0) {
      ctx.addIssue({
        code: 'custom',
        message: 'A series with schedules needs at least one region',
        path: ['regions'],
      })
    }
    if (kinds.length === 0 && type !== excludedType) {
      ctx.addIssue({
        code: 'custom',
        message: 'A series with schedules needs at least one kind',
        path: ['kinds'],
      })
    }
  })

export const sourceFileSchema = z
  .array(seriesSchema)
  .superRefine((series, ctx) => {
    const seen = new Set<string>()
    series.forEach(({ id }, index) => {
      if (seen.has(id)) {
        ctx.addIssue({
          code: 'custom',
          message: `Duplicate series id "${id}"`,
          path: [index, 'id'],
        })
      }
      seen.add(id)
    })
  })

export type RRuleSchedule = z.infer<typeof rruleScheduleSchema>
export type RDatesSchedule = z.infer<typeof rdatesScheduleSchema>
export type Schedule = z.infer<typeof scheduleSchema>
export type Series = z.infer<typeof seriesSchema>
export type SourceFile = z.infer<typeof sourceFileSchema>
