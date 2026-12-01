// `pnpm check:events`: checks the generated events file against its schema,
// and that it matches what the generator makes from the current source file.
// Catches a source change merged without running `pnpm generate`.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  describeDifferences,
  regenerateCommand,
  windowDays,
} from './freshness.ts'
import { defaultOut, defaultSource, repoRoot } from './paths.ts'
import { generate } from './generate.ts'
import { eventsFileSchema } from './output.ts'
import { sourceFileSchema } from './source.ts'
import { validateJson } from './validate.ts'
import type { z } from 'zod'

function main([
  file = defaultOut,
  sourceFile = defaultSource,
]: string[]): number {
  const events = load(file, eventsFileSchema)
  const source = load(sourceFile, sourceFileSchema)
  if (!events || !source) return 1

  const regenerated = generate(source, {
    from: events.window.from,
    days: windowDays(events.window),
    types: events.types,
  })

  const differences = describeDifferences(events, regenerated)
  if (differences.length > 0) {
    console.error(`${file} is out of date with ${sourceFile}:`)
    for (const line of differences) console.error(`  ${line}`)
    console.error(`Run: ${regenerateCommand(events)}`)
    return 1
  }

  console.log(`${file}: valid and up to date`)
  return 0
}

/** Reads and validates a file, printing any problems. */
function load<S extends z.ZodType>(file: string, schema: S) {
  let text: string
  try {
    text = readFileSync(resolve(repoRoot, file), 'utf8')
  } catch (error) {
    console.error(error instanceof Error ? error.message : error)
    return undefined
  }

  const result = validateJson(text, schema)
  if (result.ok) return result.data

  const count = result.errors.length
  console.error(`${file}: ${count} ${count === 1 ? 'problem' : 'problems'}`)
  for (const line of result.errors) console.error(`  ${line}`)
  return undefined
}

process.exitCode = main(process.argv.slice(2))
