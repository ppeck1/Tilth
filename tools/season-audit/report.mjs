// Offline comparison. Embed only aggregate measures and never a garden save.
import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { output, previous } from './io.mjs'

const data = JSON.parse(readFileSync(output('summary.json'), 'utf8'))
if (!data.v18 || !data.v19)
  throw Error('Run the paired audit with the v0.18 archive before building this comparison.')
const read = (name) => JSON.parse(readFileSync(output(name), 'utf8'))
const dates = read('orlando.json')
const priorDates = JSON.parse(previous('orlando.json'))
const identity = (r) => r.map((d) => [d.date, d.plants.map((p) => [p.world, p.id])])
assert.deepEqual(identity(dates), identity(priorDates))
data.orlando = [priorDates, dates].map((r) => r.map(({ plants, ...row }) => row))
data.calendar = read('season-calendar.json')
  .filter((r) => r.care !== 'opt-in')
  .map(({ version, care, region, bed, planted, first, last, days_to_median }) => ({
    version,
    care,
    region,
    bed,
    planted,
    first,
    last,
    days_to_median,
  }))
const probes = read('probes.json')
data.volunteers = Object.fromEntries(Object.entries(probes.volunteers).filter(([k]) => k !== 'tracked'))
data.beneficial = probes.beneficial.length
data.verified = read('verified.json').length
data.legacy = read('recovery.json').length
const template = readFileSync(new URL('./report.html', import.meta.url), 'utf8')
const marker = /\/\*trial-data\*\/\s*null/
if (!marker.test(template)) throw Error('Missing report data marker')
writeFileSync(
  output('Tilth-three-years.html'),
  template.replace(marker, () => JSON.stringify(data).replaceAll('<', '\\u003c')),
)
