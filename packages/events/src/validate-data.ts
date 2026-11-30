// `pnpm validate:data`: checks a source file of event series against its schema.
// Takes the file's path, and exits with an error if the file doesn't match.
import { readFileSync } from 'node:fs'
import { sourceFileSchema } from './source.ts'
import { validateJson } from './validate.ts'

function main([file]: string[]): number {
  if (!file) {
    console.error('Usage: node validate-data.ts <file>')
    return 1
  }

  let text: string
  try {
    text = readFileSync(file, 'utf8')
  } catch (error) {
    console.error(error instanceof Error ? error.message : error)
    return 1
  }

  const result = validateJson(text, sourceFileSchema)
  if (!result.ok) {
    const count = result.errors.length
    console.error(`${file}: ${count} ${count === 1 ? 'problem' : 'problems'}`)
    for (const line of result.errors) console.error(`  ${line}`)
    return 1
  }

  console.log(`${file}: valid, ${result.data.length} series`)
  return 0
}

process.exitCode = main(process.argv.slice(2))
