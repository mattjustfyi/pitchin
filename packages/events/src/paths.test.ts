import { describe, expect, it } from 'vitest'
import { resolve } from 'node:path'
import { nextTestOut, repoRoot, resolveTestOut, testOutDir } from './paths.ts'

const existing = (...paths: string[]) => {
  const set = new Set(paths)
  return (path: string) => set.has(path)
}

describe('nextTestOut', () => {
  it('starts with events-test.json', () => {
    expect(nextTestOut('d', existing())).toBe('d/events-test.json')
  })

  it('counts up from 2', () => {
    expect(nextTestOut('d', existing('d/events-test.json'))).toBe(
      'd/events-test-2.json',
    )
    expect(
      nextTestOut('d', existing('d/events-test.json', 'd/events-test-2.json')),
    ).toBe('d/events-test-3.json')
  })

  it('reuses the lowest free number', () => {
    expect(nextTestOut('d', existing('d/events-test-2.json'))).toBe(
      'd/events-test.json',
    )
    expect(
      nextTestOut('d', existing('d/events-test.json', 'd/events-test-3.json')),
    ).toBe('d/events-test-2.json')
  })
})

describe('resolveTestOut', () => {
  it('resolves relative to the test folder', () => {
    expect(resolveTestOut('my-run.json')).toBe(`${testOutDir}/my-run.json`)
  })

  it('allows subfolders', () => {
    expect(resolveTestOut('a/b.json')).toBe(`${testOutDir}/a/b.json`)
  })

  it('rejects paths that climb out of the test folder', () => {
    expect(resolveTestOut('../generated/events.json')).toBeNull()
    expect(resolveTestOut('a/../../x.json')).toBeNull()
    expect(resolveTestOut('..')).toBeNull()
  })

  it('rejects absolute paths elsewhere', () => {
    expect(
      resolveTestOut(resolve(repoRoot, 'data/generated/events.json')),
    ).toBeNull()
    expect(resolveTestOut('/tmp/x.json')).toBeNull()
  })

  it('accepts an absolute path inside the test folder', () => {
    const inside = resolve(repoRoot, testOutDir, 'x.json')
    expect(resolveTestOut(inside)).toBe(`${testOutDir}/x.json`)
  })
})
