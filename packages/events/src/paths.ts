// Default file locations, shared by the scripts.
import { resolve } from 'node:path'

// pnpm runs package scripts from the package's folder, so paths are resolved
// from the repo root instead of the working directory.
export const repoRoot = resolve(import.meta.dirname, '../../..')
export const defaultSource = 'data/working-bee-events-rrule.json'
export const defaultOut = 'data/generated/events.json'
export const testOutDir = 'data/generated-test'

// Trial runs never overwrite each other: events-test.json, then
// events-test-2.json, and so on. The lowest free number wins.
export function nextTestOut(
  dir: string,
  exists: (path: string) => boolean,
): string {
  for (let n = 1; ; n++) {
    const path = `${dir}/${n === 1 ? 'events-test' : `events-test-${n}`}.json`
    if (!exists(path)) return path
  }
}
