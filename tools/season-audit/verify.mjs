// Replay the archived current-edition saves against the sources as they stand now.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { applyCommand, dateInput } from '../../src/core/index.ts'
import { decodeGarden } from '../../src/storage/codec.ts'
import { output, write } from './io.mjs'
import { totals } from './checks.mjs'

const read = (name) => readFileSync(output(name), 'utf8')
const verified = []
async function verify(file, date, actions, coins, mass) {
  const g = await decodeGarden(read(file))
  assert.equal(g.longevity, true)
  assert.equal(g.stewardship, true)
  assert.equal(g.resilient, true)
  assert.equal(dateInput(g.day), date)
  assert.equal(g.revision, actions)
  assert.equal(g.coins, coins)
  assert.deepEqual(totals(g, undefined, mass.length), mass)
  assert.equal(applyCommand(g, { type: 'endDay', id: 'audit.next' }).day, g.day + 1)
  verified.push({ file, date, actions, coins, balancedPlots: g.beds.length, mass })
  console.log('Verified', file)
}
for (const run of JSON.parse(read('runs.json')).filter((r) => r.index === 0)) {
  let actions = 0
  for (const y of run.years) {
    actions += y.actions
    const file = run.region + '-' + run.care + '-after-' + y.year + '.garden'
    await verify(file, y.year + 1 + '-03-20', actions, y.coins, run.mass.slice(0, y.year - 2025))
  }
}
assert.equal(verified.length, 12)
const households = read('activity.jsonl')
  .trim()
  .split(/\r?\n/)
  .map((s) => JSON.parse(s))
for (const r of households.filter((h) => h.used > 5000)) {
  const file = 'active-' + r.beds + '-plots-' + r.logPeriod + '-' + r.brushPeriod + '.garden'
  await verify(file, r.today, r.used, r.coins, r.mass)
}
assert.ok(verified.length >= 14)
write('verified.json', verified)
