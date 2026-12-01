import { describe, expect, it } from 'vitest'
import { nextTestOut } from './paths.ts'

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
