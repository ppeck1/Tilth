// Node 24+, no network or player saves. See README.md for input files.
import { paired } from './gardens.mjs'
import { handsOn } from './households.mjs'

if (!process.argv.includes('--fresh')) await import('./recovery.mjs')
await paired()
await import('./leaves.mjs')
await import('./consent.mjs')
await handsOn()
await import('./probes.mjs')
await import('./orlando.mjs')
await import('./verify.mjs')
await import('./summarize.mjs')
if (!process.argv.includes('--fresh')) await import('./report.mjs')
