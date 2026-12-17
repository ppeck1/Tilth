import assert from 'node:assert/strict'
import { foodPicks, gardenYear } from '../../src/core/index.ts'
import { nutrientPools } from '../../src/core/nutrients.ts'

// Cross-check harvested food against receipts and every bed against actual
// uptake. Only native plots occur in these schedules. No old saves are edited.
export function totals(g, unsold, completeYears = 3) {
  assert.equal(g.stewardship, true)
  assert.equal(g.resilient, true)
  assert.equal(g.day, [1, 366, 732, 1097][completeYears])
  assert.equal(g.commands.filter((c) => c.type === 'endDay').length, g.day - 1)
  const picks = foodPicks(g)
  const kept = picks.filter((p) => !p.sold).length
  if (unsold !== undefined) assert.equal(kept, unsold)
  assert.equal(picks.length, g.commands.filter((c) => c.type === 'harvest').length)
  assert.equal(picks.length - kept, g.commands.filter((c) => c.type === 'sell').length)
  const years = Array.from({ length: completeYears }, (_, i) => ({
    year: 2026 + i,
    roots_g: 0,
    roots_usable_g: 0,
    fruit_g: 0,
    fruit_usable_g: 0,
    exhaustion: 0,
  }))
  for (const { entry: e, unit } of picks) {
    assert.ok(Number.isInteger(e.harvestGrams) && e.harvestGrams >= 1)
    assert.ok(Number.isInteger(e.usableGrams) && e.usableGrams >= 1 && e.usableGrams <= e.harvestGrams)
    const y = years[gardenYear(e.day) - 1]
    const crop = unit === 'root' ? 'roots' : 'fruit'
    y[crop + '_g'] += e.harvestGrams
    y[crop + '_usable_g'] += e.usableGrams
  }
  // Overnight losses are posted the following morning. Attribute the last
  // simulated night to its opening date, even if it ends on March 20.
  for (const e of g.journal)
    if (e.fieldLoss === 'exhaustion') years[gardenYear(e.day - 1) - 1].exhaustion++
  checkPools(g)
  return years
}
export function checkPools(g) {
  for (const b of g.beds) {
    assert.equal(b.kind, 'native')
    for (const [i, [pool, key]] of nutrientPools(b).entries()) {
      assert.ok(Number.isFinite(pool.initialReserve) && pool.initialReserve >= 0)
      const amounts = [
        pool.available,
        pool.exported,
        pool.roots,
        pool.tops,
        pool.compost ?? 0,
        pool.reserve ?? 0,
        ...b.plants.map((p) => p[key] ?? 0),
      ]
      assert.ok(amounts.every((n) => n >= -1e-8))
      const total = amounts.reduce((a, b) => a + b)
      assert.ok((pool.reserve ?? 0) <= (pool.initialReserve ?? 0) + 1e-8)
      assert.ok(
        Math.abs(total - pool.added - (pool.initialReserve ?? 0) - [120, 32, 56][i]) < 1e-7,
        'NPK imbalance in ' + b.id,
      )
    }
  }
}
