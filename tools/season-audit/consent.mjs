import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { run } from './gardens.mjs'
import { output } from './io.mjs'

// Same no-feed policy, one travel choice differs. No amendment, inspection
// or additional override. The UI decides which plots can be acknowledged.
const regular = JSON.parse(readFileSync(output('runs.json'), 'utf8')).filter((r) => r.care === 'no-feed')
const results = []
for (const base of regular) {
  const r = await run(base.region, base.index, 'no-feed', false, '08-20', true)
  assert.equal(r.interventions.length, 0)
  assert.ok(r.consents.every((c) => c.options.length && c.request >= 2 && c.request <= 7))
  if (!r.consents.length) {
    // The four archived reference runs have additional mid-year backups.
    for (const key of ['counts', 'mass', 'ledger', 'plants', 'stops'])
      assert.deepEqual(JSON.parse(JSON.stringify(r[key])), base[key])
  }
  results.push({ ...r, care: 'opt-in' })
  if (results.length % 6 === 0) console.log('Consent', results.length, '/ 24')
}
assert.equal(results.length, 24)
writeFileSync(output('consent.json'), JSON.stringify(results))
