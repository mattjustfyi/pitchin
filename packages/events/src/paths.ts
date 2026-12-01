// Default file locations, shared by the scripts.
import { resolve } from 'node:path'

// pnpm runs package scripts from the package's folder, so paths are resolved
// from the repo root instead of the working directory.
export const repoRoot = resolve(import.meta.dirname, '../../..')
export const defaultSource = 'data/working-bee-events-rrule.json'
export const defaultOut = 'data/generated/events.json'
