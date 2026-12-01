import { spawnSync } from 'node:child_process'
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { resolveFrom } from './from-date.ts'
import { eventsFileSchema } from './output.ts'
import { defaultOut, defaultSource, repoRoot, testOutDir } from './paths.ts'

// These run the real commands as child processes, which the unit tests of the
// internals can't: argument handling, exit codes and where files land.

const generateCli = resolve(import.meta.dirname, 'generate-cli.ts')
const checkCli = resolve(import.meta.dirname, 'check-events.ts')
const testDir = resolve(repoRoot, testOutDir)
const committedOut = resolve(repoRoot, defaultOut)

function run(script: string, args: string[]) {
  const result = spawnSync(process.execPath, [script, ...args], {
    encoding: 'utf8',
  })
  return {
    status: result.status,
    stdout: result.stdout,
    stderr: result.stderr,
  }
}

const generate = (...args: string[]) => run(generateCli, args)
const check = (...args: string[]) => run(checkCli, args)

const times = { schedule_id: 's1', start_time: '10:00', end_time: '14:00' }
const series = (id: string, schedule: object) => ({
  id,
  event_name: `Example working bee ${id}`,
  organisation: 'Friends of Example Park',
  dates_or_rule: 'See source',
  location: 'Example Park',
  region: 'Adelaide metro',
  regions: ['adelaide-east-hills'],
  source_url: 'https://example.org/',
  link_ok: true,
  type: 'volunteering',
  category: 'Bushcare',
  kinds: ['bushland-parks'],
  registration: 'unknown',
  registration_note: 'not found',
  census_flags: null,
  last_checked_at: '2026-11-19',
  last_checked_by: 'bot',
  schedules: [schedule],
  schedule_notes: null,
})
const fixture = () => [
  series('E001', { rrule: 'FREQ=WEEKLY;BYDAY=TU', ...times }),
  series('E002', { rdates: ['2026-12-19', '2027-01-16'], ...times }),
]

let tmp: string
let source: string
const args = (extra: string[] = []) => [
  '--from',
  '2026-12-01',
  '--days',
  '30',
  '--type',
  'volunteering',
  '--source',
  source,
  ...extra,
]

// Files under data/generated-test before the suite, so cleanup removes only
// what the tests created.
const listTestDir = (): string[] | null =>
  existsSync(testDir)
    ? readdirSync(testDir, { recursive: true, encoding: 'utf8' }).sort()
    : null
let testDirBefore: string[] | null

function cleanTestDir() {
  if (testDirBefore === null) {
    rmSync(testDir, { recursive: true, force: true })
    return
  }
  for (const entry of listTestDir() ?? []) {
    if (!testDirBefore.includes(entry)) {
      rmSync(join(testDir, entry), { recursive: true, force: true })
    }
  }
}

beforeAll(() => {
  tmp = mkdtempSync(join(tmpdir(), 'events-cli-'))
  source = join(tmp, 'source.json')
  writeFileSync(source, JSON.stringify(fixture()))
  testDirBefore = listTestDir()
})

afterEach(() => {
  writeFileSync(source, JSON.stringify(fixture()))
  cleanTestDir()
})

afterAll(() => {
  rmSync(tmp, { recursive: true, force: true })
  cleanTestDir()
})

describe('pnpm generate', () => {
  it.each([
    ['--from', ['--days', '7', '--type', 'volunteering']],
    ['--days', ['--from', '2026-12-01', '--type', 'volunteering']],
    ['--type', ['--from', '2026-12-01', '--days', '7']],
  ])('exits 1 with usage when %s is missing', (_, rest) => {
    const result = generate(...rest)
    expect(result.status).toBe(1)
    expect(result.stderr).toContain('are required')
    expect(result.stderr).toContain('Usage: pnpm generate')
  })

  it('rejects a --days that is not a whole number', () => {
    const result = generate(...args(['--days', 'abc']))
    expect(result.status).toBe(1)
    expect(result.stderr).toContain('--days must be a whole number')
  })

  it('rejects an unknown option', () => {
    const result = generate(...args(['--bogus']))
    expect(result.status).toBe(1)
    expect(result.stderr).toContain('Usage: pnpm generate')
  })

  it('writes a valid events file and prints a summary', () => {
    const out = join(tmp, 'events.json')
    const result = generate(...args(['--out', out]))
    expect(result.status).toBe(0)
    expect(result.stdout).toMatch(
      /events\.json: 2026-12-01 to 2026-12-30, \d+ occurrences from 2 series/,
    )
    const events = eventsFileSchema.parse(JSON.parse(readFileSync(out, 'utf8')))
    expect(events.window).toEqual({ from: '2026-12-01', to: '2026-12-30' })
    expect(events.types).toEqual(['volunteering'])
    expect(events.occurrences.length).toBeGreaterThan(0)
  })

  it('starts "today" at the local date', () => {
    const out = join(tmp, 'today.json')
    // Compute either side of the run in case it spans midnight.
    const before = resolveFrom('today')
    const result = generate(...args(['--from', 'today', '--out', out]))
    const after = resolveFrom('today')
    expect(result.status).toBe(0)
    const { window } = eventsFileSchema.parse(
      JSON.parse(readFileSync(out, 'utf8')),
    )
    expect([before, after]).toContain(window.from)
  })

  it('runs against the real source', () => {
    const out = join(tmp, 'real.json')
    const result = generate(
      '--from',
      '2026-12-01',
      '--days',
      '14',
      '--type',
      'volunteering',
      '--source',
      defaultSource,
      '--out',
      out,
    )
    expect(result.status).toBe(0)
    eventsFileSchema.parse(JSON.parse(readFileSync(out, 'utf8')))
  })

  it('exits 1 with the problems for an invalid source file', () => {
    writeFileSync(source, JSON.stringify([{ id: 'E001' }]))
    const result = generate(...args(['--out', join(tmp, 'never.json')]))
    expect(result.status).toBe(1)
    expect(result.stderr).toMatch(/: \d+ problems?\n {2}\S/)
    expect(existsSync(join(tmp, 'never.json'))).toBe(false)
  })
})

describe('pnpm generate --test', () => {
  const generateTest = (...extra: string[]) =>
    generate(...args(['--test', ...extra]))

  it('numbers trial files so runs do not overwrite each other', () => {
    expect(generateTest().status).toBe(0)
    expect(existsSync(join(testDir, 'events-test.json'))).toBe(true)
    expect(generateTest().status).toBe(0)
    expect(existsSync(join(testDir, 'events-test-2.json'))).toBe(true)
  })

  it('refuses an --out outside the test folder', () => {
    const before = readFileSync(committedOut)
    const result = generateTest('--out', '../generated/events.json')
    expect(result.status).toBe(1)
    expect(result.stderr).toContain('--out must stay inside')
    expect(readFileSync(committedOut).equals(before)).toBe(true)
    expect(listTestDir()).toEqual(testDirBefore)
  })

  it('writes a relative --out under the test folder', () => {
    const result = generateTest('--out', 'sub/x.json')
    expect(result.status).toBe(0)
    eventsFileSchema.parse(
      JSON.parse(readFileSync(join(testDir, 'sub/x.json'), 'utf8')),
    )
  })
})

describe('pnpm check:events', () => {
  function generateFresh() {
    const out = join(tmp, 'fresh.json')
    expect(generate(...args(['--out', out])).status).toBe(0)
    return out
  }

  it('passes on a freshly generated file', () => {
    const out = generateFresh()
    const result = check(out, source)
    expect(result.status).toBe(0)
    expect(result.stdout).toContain('valid and up to date')
  })

  it('fails with a regenerate hint when the source has changed', () => {
    const out = generateFresh()
    const changed = fixture()
    changed[0].schedules[0] = {
      ...changed[0].schedules[0],
      start_time: '09:00',
    }
    writeFileSync(source, JSON.stringify(changed))
    const result = check(out, source)
    expect(result.status).toBe(1)
    expect(result.stderr).toContain('out of date')
    expect(result.stderr).toContain('Run: pnpm generate')
  })

  it('fails on an events file that does not match the schema', () => {
    const bad = join(tmp, 'bad.json')
    writeFileSync(bad, '{}')
    const result = check(bad, source)
    expect(result.status).toBe(1)
    expect(result.stderr).toMatch(/: \d+ problems?\n {2}\S/)
  })
})
