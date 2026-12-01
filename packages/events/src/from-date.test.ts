import { describe, expect, it } from 'vitest'
import { resolveFrom } from './from-date.ts'

describe('resolveFrom', () => {
  it('passes dates through unchanged', () => {
    expect(resolveFrom('2026-11-21')).toBe('2026-11-21')
  })

  it('turns "today" into the local calendar date', () => {
    // Constructed from local parts, so this holds in any time zone.
    expect(resolveFrom('today', new Date(2026, 0, 5, 0, 30))).toBe('2026-01-05')
    expect(resolveFrom('today', new Date(2026, 11, 31, 23, 59))).toBe(
      '2026-12-31',
    )
  })

  it('does not use the UTC date', () => {
    const now = new Date(2026, 5, 15, 0, 5)
    const utc = now.toISOString().slice(0, 10)
    const local = resolveFrom('today', now)
    expect(local).toBe('2026-06-15')
    // Differs from UTC wherever local midnight is on another UTC day.
    if (now.getTimezoneOffset() !== 0) expect(utc).not.toBe(local)
  })
})
