// Resolves the --from argument of `pnpm generate`.

// "today" is the local calendar date, not the UTC one: in the morning in
// Adelaide, UTC is still yesterday.
export function resolveFrom(from: string, now: Date = new Date()): string {
  if (from !== 'today') return from
  const year = String(now.getFullYear()).padStart(4, '0')
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}
