// Compares a committed events file with a freshly generated one, to catch a
// source change merged without regenerating.
import { isDeepStrictEqual } from 'node:util'
import type { EventsFile, Window } from './output.ts'

const dayMs = 24 * 60 * 60 * 1000

/** The number of days in a window, counting both ends. */
export function windowDays({ from, to }: Window): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / dayMs) + 1
}

/** The command that regenerates a file with the same options. */
export function regenerateCommand({ window, types }: EventsFile): string {
  const typeArgs = types.map((type) => `--type ${type}`).join(' ')
  return `pnpm generate --from ${window.from} --days ${windowDays(window)} ${typeArgs}`
}

/**
 * How the committed file differs from the regenerated one, one line per kind
 * of difference. Empty when they match. `generated_at` is ignored, because it
 * changes on every run.
 */
export function describeDifferences(
  committed: EventsFile,
  regenerated: EventsFile,
): string[] {
  const lines: string[] = []

  if (!isDeepStrictEqual(committed.window, regenerated.window)) {
    lines.push('window differs')
  }
  if (!isDeepStrictEqual(committed.types, regenerated.types)) {
    lines.push('types differ')
  }

  const series = compareById(committed.series, regenerated.series)
  if (series) lines.push(`series: ${series}`)

  const occurrences = compareById(
    Object.fromEntries(committed.occurrences.map((o) => [o.id, o])),
    Object.fromEntries(regenerated.occurrences.map((o) => [o.id, o])),
  )
  if (occurrences) {
    lines.push(`occurrences: ${occurrences}`)
  } else if (
    // Same occurrences, different order
    !isDeepStrictEqual(committed.occurrences, regenerated.occurrences)
  ) {
    lines.push('occurrences: in a different order')
  }

  return lines
}

/** For example, "2 added, 1 changed", or an empty string if they match. */
function compareById(
  committed: Record<string, unknown>,
  regenerated: Record<string, unknown>,
): string {
  let added = 0
  let removed = 0
  let changed = 0
  for (const id of Object.keys(regenerated)) {
    if (!Object.hasOwn(committed, id)) added++
    else if (!isDeepStrictEqual(committed[id], regenerated[id])) changed++
  }
  for (const id of Object.keys(committed)) {
    if (!Object.hasOwn(regenerated, id)) removed++
  }

  return [
    [added, 'added'],
    [removed, 'removed'],
    [changed, 'changed'],
  ]
    .filter(([count]) => count)
    .map(([count, what]) => `${count} ${what}`)
    .join(', ')
}
