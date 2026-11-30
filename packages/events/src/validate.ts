import type { z } from 'zod'

export type ValidationResult<T> =
  { ok: true; data: T } | { ok: false; errors: string[] }

/** Parses JSON text and checks it against a schema. */
export function validateJson<S extends z.ZodType>(
  text: string,
  schema: S,
): ValidationResult<z.output<S>> {
  let input: unknown
  try {
    input = JSON.parse(text)
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    return { ok: false, errors: [`Not valid JSON: ${reason}`] }
  }

  const result = schema.safeParse(input)
  if (result.success) return { ok: true, data: result.data }

  return {
    ok: false,
    errors: result.error.issues.flatMap((issue) => describe(issue, input)),
  }
}

/** One line for each problem an issue represents. */
function describe(
  issue: z.core.$ZodIssue,
  input: unknown,
  parentPath: PropertyKey[] = [],
): string[] {
  const path = [...parentPath, ...issue.path]

  // A failed union only says "Invalid input", unless the schema gives it a
  // message. The useful detail is in the issues for each option, so report the
  // option that came closest to matching.
  if (
    issue.code === 'invalid_union' &&
    issue.message === 'Invalid input' &&
    issue.errors.length > 0
  ) {
    const fewest = Math.min(...issue.errors.map((option) => option.length))
    const closest = issue.errors
      .filter((option) => option.length === fewest)
      .map((option) => option.flatMap((i) => describe(i, input, path)))
    const distinct = [...new Set(closest.map((lines) => lines.join('; ')))]

    if (distinct.length === 1) return closest[0]
    const here = locate(path, input)
    // The options are all inside this place, so don't repeat it for each one
    const options = distinct.map((o) => `(${o.replaceAll(`${here}.`, '')})`)
    return [
      `${here}: matches none of the allowed forms. Fix one of: ` +
        options.join(' or '),
    ]
  }

  const value = valueAt(input, path)
  if (value === undefined) return [`${locate(path, input)}: is missing`]

  const message = issue.message.replace(/^Invalid input: /, '')
  // Objects and arrays are too long to be worth repeating
  const got =
    value === null || typeof value !== 'object'
      ? ` (got ${truncate(JSON.stringify(value))})`
      : ''

  return [`${locate(path, input)}: ${message}${got}`]
}

/**
 * Names the place a path points to. Records are easier to find by `id` than by
 * position, so the path starts from the nearest enclosing object that has one.
 * A problem with an `id` itself, such as a duplicate, needs the position.
 */
function locate(path: PropertyKey[], input: unknown): string {
  const start = path.at(-1) === 'id' ? path.length - 2 : path.length
  for (let depth = start; depth >= 0; depth--) {
    const id = valueAt(input, [...path.slice(0, depth), 'id'])
    if (typeof id === 'string' && id !== '') {
      const rest = formatPath(path.slice(depth))
      return rest ? `${id} ${rest}` : id
    }
  }
  return formatPath(path) || '(top level)'
}

/** For example, `[2].schedules[0].start_time`. */
function formatPath(path: PropertyKey[]): string {
  return path.reduce<string>((text, key) => {
    if (typeof key === 'number') return `${text}[${key}]`
    return text ? `${text}.${String(key)}` : String(key)
  }, '')
}

function valueAt(input: unknown, path: PropertyKey[]): unknown {
  return path.reduce<unknown>(
    (value, key) =>
      typeof value === 'object' && value !== null && Object.hasOwn(value, key)
        ? (value as Record<PropertyKey, unknown>)[key]
        : undefined,
    input,
  )
}

function truncate(text: string, max = 80): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text
}
