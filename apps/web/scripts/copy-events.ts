// Copies the generated events file into public/, so Vite serves it at
// /events.json in dev and includes it in dist/ on build. The copy is
// gitignored: data/generated/events.json is the one committed version.
import { copyFileSync } from 'node:fs'
import { resolve } from 'node:path'

const webRoot = resolve(import.meta.dirname, '..')
const from = resolve(webRoot, '../../data/generated/events.json')
const to = resolve(webRoot, 'public/events.json')

copyFileSync(from, to)
console.log(`Copied ${from} to ${to}`)
