import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { validateJson } from './validate.ts'

const schema = z.array(
  z.object({
    id: z.string(),
    name: z.string(),
    schedules: z.array(
      z.union([
        z.strictObject({ rule: z.string(), start: z.string().nullable() }),
        z.strictObject({
          dates: z.array(z.string()),
          start: z.string().nullable(),
        }),
      ]),
    ),
  }),
)

function errorsFor(input: unknown): string[] {
  const result = validateJson(JSON.stringify(input), schema)
  return result.ok ? [] : result.errors
}

const record = (fields: object) => ({
  id: 'E1',
  name: 'Working bee',
  schedules: [],
  ...fields,
})

describe('validateJson', () => {
  it('returns the parsed data when it matches', () => {
    const input = [record({ schedules: [{ rule: 'weekly', start: null }] })]

    expect(validateJson(JSON.stringify(input), schema)).toEqual({
      ok: true,
      data: input,
    })
  })

  it('reports text that is not JSON', () => {
    const result = validateJson('[{ "id": }]', schema)

    expect(result).toEqual({
      ok: false,
      errors: [expect.stringMatching(/^Not valid JSON: /)],
    })
  })

  it('names the record by id and shows the bad value', () => {
    expect(errorsFor([record({ name: 5 })])).toEqual([
      'E1 name: expected string, received number (got 5)',
    ])
  })

  it('reports every problem', () => {
    expect(
      errorsFor([record({ name: 5 }), record({ id: 'E2', name: 6 })]),
    ).toHaveLength(2)
  })

  it('falls back to the position when there is no id', () => {
    expect(errorsFor([record({ id: undefined })])).toEqual([
      '[0].id: is missing',
    ])
  })

  it('reports a problem with the file as a whole', () => {
    expect(errorsFor({})).toEqual([
      '(top level): expected array, received object',
    ])
  })

  it('explains a failed union using the closest option', () => {
    const input = [record({ schedules: [{ rule: 'weekly', start: 9 }] })]

    expect(errorsFor(input)).toEqual([
      'E1 schedules[0].start: expected string, received number (got 9)',
    ])
  })

  it('lists the choices when options are equally close', () => {
    const input = [record({ schedules: [{ start: null }] })]

    expect(errorsFor(input)).toEqual([
      'E1 schedules[0]: matches none of the allowed forms. Fix one of: ' +
        '(rule: is missing) or (dates: is missing)',
    ])
  })

  it('reports a problem shared by every option once', () => {
    expect(errorsFor([record({ schedules: [3] })])).toEqual([
      'E1 schedules[0]: expected object, received number (got 3)',
    ])
  })

  it("keeps a union's own message", () => {
    const link = z.union([z.httpUrl(), z.literal('none')], {
      error: 'Expected a URL or "none"',
    })
    const result = validateJson('5', link)

    expect(result).toEqual({
      ok: false,
      errors: ['(top level): Expected a URL or "none" (got 5)'],
    })
  })

  it('gives the position when the id itself is the problem', () => {
    expect(errorsFor([record({ id: 7 })])).toEqual([
      '[0].id: expected string, received number (got 7)',
    ])
  })

  it('truncates long values', () => {
    const result = validateJson(JSON.stringify('x'.repeat(500)), z.number())

    expect(result.ok ? '' : result.errors[0].length).toBeLessThan(160)
  })
})
