import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { run } from './gardens.mjs'
import { output } from './io.mjs'

// An extra treatment, kept out of the paired 48-garden denominators.
const baseline = JSON.parse(readFileSync(output('runs.json'), 'utf8')).filter((r) => r.care === 'no-feed')
const results = []
for (const base of baseline) {
  const result = await run(base.region, base.index, 'leaves')
  assert.ok(!result.counts.purchase && !result.counts.equip)
  assert.ok(result.interventions.every((i) => i.sign && !i.npk))
  const setup = (r) => r.crops.map((c) => [c.key, c.holes, c.count, c.productId])
  assert.deepEqual(setup(result), setup(base))
  assert.deepEqual(
    result.years.map((y) => y.rain),
    base.years.map((y) => y.rain),
  )
  results.push(result)
  if (results.length % 6 === 0) console.log('Visible leaf signs', results.length, '/ 24')
}
assert.equal(results.length, 24)
writeFileSync(output('leaves.json'), JSON.stringify(results))
