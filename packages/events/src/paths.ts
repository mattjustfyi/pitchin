// Default file locations, shared by the scripts.
import { isAbsolute, relative, resolve } from 'node:path'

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

// With --test, --out is relative to the test folder. Returns the repo-relative
// path, or null if it would land outside that folder, so a trial run can never
// overwrite the committed events file.
export function resolveTestOut(out: string): string | null {
  const dir = resolve(repoRoot, testOutDir)
  const full = resolve(dir, out)
  const rel = relative(dir, full)
  if (rel === '' || rel.startsWith('..') || isAbsolute(rel)) return null
  return relative(repoRoot, full)
}
