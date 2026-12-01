// `pnpm generate`: expands the source series into the occurrences of a date
// window and writes the events file the site loads.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { resolveFrom } from './from-date.ts'
import { generate } from './generate.ts'
import {
  defaultOut,
  defaultSource,
  nextTestOut,
  repoRoot,
  resolveTestOut,
  testOutDir,
} from './paths.ts'
import { sourceFileSchema } from './source.ts'
import { validateJson } from './validate.ts'

const usage = `Usage: pnpm generate --from YYYY-MM-DD --days N --type TYPE [--type TYPE ...]
                     [--source ${defaultSource}] [--out ${defaultOut}]
       pnpm generate:test --from YYYY-MM-DD --days N --type TYPE [--type TYPE ...]
                          [--source ${defaultSource}] [--out events-test.json]

  --from    first day of the window, or "today" for the current local date
  --days    number of days in the window, including --from
  --type    series type to include, such as volunteering. Repeat for more.
  --source  source file of event series, relative to the repo root
  --out     where to write the events file, relative to the repo root
            (relative to ${testOutDir}/ with --test)
  --test    trial run: write under ${testOutDir}/ instead. Without --out,
            uses the next free events-test file there (set by pnpm generate:test)`

function main(args: string[]): number {
  let values
  try {
    ;({ values } = parseArgs({
      args,
      options: {
        from: { type: 'string' },
        days: { type: 'string' },
        type: { type: 'string', multiple: true },
        source: { type: 'string', default: defaultSource },
        out: { type: 'string' },
        test: { type: 'boolean' },
      },
      strict: true,
      allowPositionals: false,
    }))
  } catch (error) {
    console.error(error instanceof Error ? error.message : error)
    console.error(usage)
    return 1
  }

  const { from, days, type: types = [] } = values
  if (!from || !days || types.length === 0) {
    console.error('--from, --days and at least one --type are required')
    console.error(usage)
    return 1
  }
  if (!/^\d+$/.test(days)) {
    console.error(`--days must be a whole number (got "${days}")`)
    return 1
  }

  const source = resolve(repoRoot, values.source)
  // Trial runs stay inside the test folder so the committed events.json is
  // untouched. Without --out they get a fresh file; a named one may be reused.
  let outPath: string
  if (!values.test) {
    outPath = values.out ?? defaultOut
  } else if (values.out === undefined) {
    outPath = nextTestOut(testOutDir, (path) =>
      existsSync(resolve(repoRoot, path)),
    )
  } else {
    const testPath = resolveTestOut(values.out)
    if (testPath === null) {
      console.error(`--out must stay inside ${testOutDir}/ with --test`)
      console.error(usage)
      return 1
    }
    outPath = testPath
  }
  const out = resolve(repoRoot, outPath)

  let text: string
  try {
    text = readFileSync(source, 'utf8')
  } catch (error) {
    console.error(error instanceof Error ? error.message : error)
    return 1
  }

  const result = validateJson(text, sourceFileSchema)
  if (!result.ok) {
    const count = result.errors.length
    console.error(
      `${values.source}: ${count} ${count === 1 ? 'problem' : 'problems'}`,
    )
    for (const line of result.errors) console.error(`  ${line}`)
    return 1
  }

  let events
  try {
    events = generate(result.data, {
      from: resolveFrom(from),
      days: Number(days),
      types,
    })
  } catch (error) {
    console.error(error instanceof Error ? error.message : error)
    return 1
  }

  mkdirSync(dirname(out), { recursive: true })
  writeFileSync(out, `${JSON.stringify(events, null, 2)}\n`)

  const { window, occurrences, series } = events
  console.log(
    `${outPath}: ${window.from} to ${window.to}, ` +
      `${occurrences.length} occurrences from ${Object.keys(series).length} series`,
  )
  return 0
}

process.exitCode = main(process.argv.slice(2))
