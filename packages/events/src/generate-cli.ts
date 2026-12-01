// `pnpm generate`: expands the source series into the occurrences of a date
// window and writes the events file the site loads.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { generate } from './generate.ts'
import { defaultOut, defaultSource, repoRoot } from './paths.ts'
import { sourceFileSchema } from './source.ts'
import { validateJson } from './validate.ts'

const usage = `Usage: pnpm generate --from YYYY-MM-DD --days N --type TYPE [--type TYPE ...]
                     [--source ${defaultSource}] [--out ${defaultOut}]

  --from    first day of the window
  --days    number of days in the window, including --from
  --type    series type to include, such as volunteering. Repeat for more.
  --source  source file of event series, relative to the repo root
  --out     where to write the events file, relative to the repo root`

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
        out: { type: 'string', default: defaultOut },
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
  const out = resolve(repoRoot, values.out)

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
    events = generate(result.data, { from, days: Number(days), types })
  } catch (error) {
    console.error(error instanceof Error ? error.message : error)
    return 1
  }

  mkdirSync(dirname(out), { recursive: true })
  writeFileSync(out, `${JSON.stringify(events, null, 2)}\n`)

  const { window, occurrences, series } = events
  console.log(
    `${values.out}: ${window.from} to ${window.to}, ` +
      `${occurrences.length} occurrences from ${Object.keys(series).length} series`,
  )
  return 0
}

process.exitCode = main(process.argv.slice(2))
