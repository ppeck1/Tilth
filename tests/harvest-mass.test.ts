import test from 'node:test'
import assert from 'node:assert/strict'
import {
  createGarden,
  foodPicks,
  offers,
  pauseBefore,
  tonight,
  validateGarden,
  type Garden,
} from '../src/core/index.ts'
import { foodValue, grade } from '../src/core/harvest.ts'
import { nutrientPools, rescueDays } from '../src/core/nutrients.ts'
import { decodeGarden, encodeGarden } from '../src/storage/codec.ts'
import { act, bedId, days, mature } from './flowering.ts'

const first = (g: Garden) => g.beds[0].plants![0]
const pick = (g: Garden, id = 'food') => act(g, { type: 'harvest', bedId, plantingId: first(g).id }, id)

function grown(tomato = false) {
  let g = act(mature(1, tomato, true), { type: 'flowers' })
  g = act(g, { type: 'lifelike' })
  return act(g, { type: 'longevity' })
}

test('upgrade leaves receipts unweighed and new food sales follow usable mass through replay', async () => {
  const old = grown()
  const soldLater = act(pick(old), { type: 'stewardship' })
  assert.deepEqual(foodPicks(soldLater), foodPicks(pick(old)))
  assert.equal(foodPicks(soldLater)[0].entry.harvestGrams, undefined)
  const g = act(old, { type: 'stewardship' })
  const picked = pick(g)
  const { entry, price } = foodPicks(picked)[0]
  assert.ok(entry.harvestGrams! > 0)
  assert.ok(entry.usableGrams! > 0 && entry.usableGrams! <= entry.harvestGrams!)
  assert.equal(price, Math.max(1, Math.round(entry.usableGrams! / 4)))
  assert.match(offers(picked)[0].detail, /g picked · \d+ g usable/)
  assert.equal(foodPicks(pick(g, 'different'))[0].entry.harvestGrams, entry.harvestGrams)
  const sold = act(picked, { type: 'sell', source: 'harvest', stockId: 'food', quantity: 1 })
  assert.equal(sold.coins - picked.coins, price)
  assert.equal(foodPicks(sold)[0].sold, true)
  assert.deepEqual(await decodeGarden(await encodeGarden(sold)), sold)
  const forged = structuredClone(sold)
  foodPicks(forged)[0].entry.usableGrams = 5000
  assert.throws(() => validateGarden(forged), /history/)
})

test('small and woody grades affect size and trim separately', () => {
  const g = act(grown(), { type: 'stewardship' })
  const clean = { ...first(g), quality: undefined }
  const full = grade(g, clean)
  const small = grade(g, { ...clean, quality: 'small' })
  const woody = grade(g, { ...clean, quality: 'woody' })
  assert.ok(full.harvestGrams! >= 8 && full.harvestGrams! <= 14)
  assert.equal(small.usableGrams, small.harvestGrams)
  assert.ok(small.harvestGrams! < full.harvestGrams!)
  assert.equal(woody.harvestGrams, full.harvestGrams)
  assert.equal(woody.usableGrams, Math.round(full.harvestGrams! * 0.4))
})

test('Roma pick counts each fruit and soft trim once, saved seed adds no food weight', () => {
  const g = act(grown(true), { type: 'stewardship' })
  const ripe = foodPicks(pick(g))[0]
  const soft = foodPicks(pick(days(g, 6)))[0]
  const { fruitCount, harvestGrams } = ripe.entry
  assert.ok(harvestGrams! >= fruitCount! * 50 && harvestGrams! <= fruitCount! * 70)
  assert.equal(ripe.entry.usableGrams, harvestGrams)
  assert.equal(soft.entry.harvestGrams, harvestGrams)
  assert.equal(soft.entry.usableGrams, Math.round(harvestGrams! / 2))
  assert.equal(soft.price, Math.round(soft.entry.usableGrams! / 10))
  assert.equal(foodValue(ripe.entry, g.day + 3), Math.floor(ripe.price * 0.75))
  assert.equal(foodValue(ripe.entry, g.day + 5), Math.floor(ripe.price * 0.5))
  assert.equal(foodValue(ripe.entry, g.day + 7), 0)
  const saved = act(days(g, 3), { type: 'saveSeed', bedId, plantingId: first(g).id })
  assert.ok(!foodPicks(saved).length)
  assert.equal(saved.journal.find((e) => e.type === 'harvest')!.harvestGrams, undefined)
  assert.deepEqual(validateGarden(saved), saved)
})

// Start one plant in a controlled bed, adjusting only the initial mineral
// pools. No invented plot states enter the save/replay tests above.
function depleted(n: number, p: number, k: number) {
  let g = createGarden({
    worldId: 'audit',
    name: 'Wilt',
    region: 'orlando',
    soil: 'loam',
    layout: 'plots',
    seedbeds: true,
    seasonal: true,
    living: true,
    memory: true,
    ecology: true,
    flowers: true,
    lifelike: true,
    longevity: true,
    stewardship: true,
  })
  g = act(g, { type: 'build', kind: 'native', x: 0, y: 0, rotated: false }, bedId)
  g = act(g, { type: 'routine', routine: { mode: 'assisted' }, bedId })
  g = act(g, { type: 'purchase', item: 'balanced' })
  g = act(g, { type: 'claimSeeds' }, 'seeds1')
  g = act(g, { type: 'plant', bedId, lotId: 'seeds1', spot: { xIn: 5, yIn: 12, depthIn: 0.5 } }, 's0')
  for (const [i, [pool]] of nutrientPools(g.beds[0]).entries()) pool.available = [n, p, k][i]
  return g
}

test('persistent exhaustion has a finite rescue window, no phantom uptake and no sellable loss', () => {
  let g = depleted(0.25, 0.25, 0)
  for (let i = 0; i < 50 && !first(g)?.exhaustionDays; i++) g = days(g, 1)
  assert.equal(first(g).exhaustionDays, 1)
  assert.equal(first(g).shortfall, 1.5)
  assert.ok(g.journal.some((e) => e.type === 'progress' && /crop may fail/.test(e.text)))
  const last = days(g, rescueDays - 1)
  const before = structuredClone(last)
  assert.ok(tonight(last, last.beds[0])[0].exhaustion)
  assert.match(pauseBefore(last, [])!.label, /nutrient/i)
  assert.deepEqual(last, before)
  const lost = days(last, 1)
  assert.equal(first(lost), undefined)
  assert.equal(lost.journal.filter((e) => e.fieldLoss === 'exhaustion').length, 1)
  assert.deepEqual(
    nutrientPools(lost.beds[0]).map(([pool]) => pool.exported),
    [0.25, 0.25, 0],
  )
  assert.deepEqual(
    nutrientPools(lost.beds[0]).map(([pool]) => pool.available),
    [0, 0, 0],
  )
  assert.deepEqual(foodPicks(lost), [])
  const fed = act(last, { type: 'applyProduct', bedId, item: 'balanced' })
  assert.ok(!tonight(fed, fed.beds[0])[0].loss)
  const resumed = days(fed, 1)
  assert.equal(first(resumed).exhaustionDays, undefined)
  assert.equal(first(resumed).progress, 14)
  assert.equal(first(resumed).shortfall, 1.5)
  assert.ok(resumed.journal.some((e) => /Growth resumed/.test(e.text)))
})

test('moderate deficit gives a smaller marketable root and exports only actual uptake', () => {
  let g = depleted(3, 1, 0)
  for (let i = 0; i < 60 && first(g)?.stage !== 'ready'; i++) g = days(g, 1)
  assert.equal(first(g).shortfall, 2)
  const picked = pick(g)
  const { entry, marketable } = foodPicks(picked)[0]
  assert.match(entry.harvestQuality!, /small/)
  assert.ok(marketable && entry.usableGrams! > 0 && entry.harvestGrams! < 8)
  assert.deepEqual(
    nutrientPools(picked.beds[0]).map(([pool]) => pool.exported),
    [3, 1, 0],
  )
})
