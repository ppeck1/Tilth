import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  createGarden,
  validateGarden,
  offers,
  foodPicks,
  spent,
  sowings,
  advanceGarden,
  type Garden,
} from '../src/core/index.ts'
import { agingWarning } from '../src/core/aging.ts'
import { foodValue } from '../src/core/harvest.ts'
import { clusterCounts } from '../src/core/trusses.ts'
import { act, days, bedId, mature } from './flowering.ts'
import { decodeGarden, encodeGarden } from '../src/storage/codec.ts'

function modern(tomato = false, count = 1) {
  let g = act(mature(count, tomato, true), { type: 'flowers' })
  g = act(g, { type: 'lifelike' })
  return act(g, { type: 'longevity' })
}
const first = (g: Garden) => g.beds[0].plants![0]
const take = (g: Garden) => act(g, { type: 'harvest', bedId, plantingId: first(g).id }, 'food')

test('living seasons begin on a copy, preserve the old branches and give ripe plants a fresh window', async () => {
  const old = act(act(mature(1, true, true), { type: 'flowers' }), { type: 'lifelike' })
  const previous = days(old, 45)
  const g = act(previous, { type: 'longevity' })
  assert.equal(g.biologyStart, g.day + 1)
  assert.throws(() => act(g, { type: 'longevity' }))
  assert.equal(agingWarning(g, first(g)), '')
  assert.deepEqual(await decodeGarden(await encodeGarden(g)), g)
  assert.deepEqual(validateGarden(previous), previous)
  assert.equal(first(days(previous, 20)).stage, 'ready')
  assert.ok(!previous.longevity)
  assert.throws(() => validateGarden({ ...g, biologyStart: 1 }), /history/)
})

test('overripe fruit drops without a sale or a phantom harvest and a spent vine returns its residue', () => {
  const g = modern(true)
  const soft = days(g, 6)
  assert.match(agingWarning(soft, first(soft)), /softening/)
  const dropped = days(g, 10)
  assert.equal(first(dropped).droppedPicks, 1)
  assert.equal(foodPicks(dropped).length, 0)
  assert.ok(sowings(dropped).some((s) => s.outcomes.has('Fruit dropped')))
  assert.equal(first(g).picks, 0)
  assert.ok(spent(first(dropped)) || first(dropped).stage === 'growing')
  const over = days(dropped, 90)
  assert.equal(over.beds[0].plants!.length, 0)
  assert.equal(foodPicks(over).length, 0)
  assert.deepEqual(validateGarden(over), over)
})

test('root bolts unpicked, a solitary bloom ends, and paired seed pods have a limited collection window', () => {
  const g = modern()
  const bolted = days(g, 12)
  assert.ok(first(bolted).seedStage)
  assert.throws(() => take(bolted), /left for seed/)
  const end = days(bolted, 65)
  assert.equal(first(end), undefined)
  assert.ok(end.journal.some((e) => e.type === 'loss' && e.text.includes('without a pod')))
  const pair = modern(false, 2)
  let pods = pair
  for (let i = 0; i < 105 && first(pods)?.seedStage !== 'dry-pods'; i++) pods = days(pods, 1)
  assert.equal(first(pods)?.seedStage, 'dry-pods')
  const original = first(pods).id
  assert.ok(days(pods, 20).beds[0].plants!.some((p) => p.id === original))
  const later = days(pods, 21)
  assert.ok(!later.beds[0].plants!.some((p) => p.id === original))
  assert.ok(later.beds[0].plants!.some((p) => p.volunteer))
  assert.deepEqual(validateGarden(later), later)
  assert.deepEqual(validateGarden(end), end)
})

test('the stand pays for cluster size, quality and freshness once and only once', () => {
  const g = modern(true)
  const n = clusterCounts(first(g))[0]
  const picked = take(g)
  const offer = (garden: Garden) => offers(garden).find((r) => r.stockId === 'food')
  assert.equal(offer(picked)?.price, n * 6)
  assert.equal(offer(take(days(g, 6)))?.price, n * 3)
  assert.equal(offer(days(picked, 3))?.price, Math.floor(n * 4.5))
  assert.equal(offer(days(picked, 5))?.price, n * 3)
  assert.equal(offer(days(picked, 7)), undefined)
  const sold = act(picked, { type: 'sell', source: 'harvest', quantity: 1, stockId: 'food' })
  assert.equal(sold.coins - picked.coins, 6 * n)
  assert.equal(offer(sold), undefined)
  assert.equal(foodPicks(sold)[0].sold, true)
  assert.deepEqual(validateGarden(sold), sold)
  const entry = foodPicks(take(modern()))[0].entry
  assert.deepEqual(
    (['prime', 'small', 'woody', 'small and woody'] as const).map((q) =>
      foodValue({ ...entry, harvestQuality: q }, entry.day),
    ),
    [3, 2, 1, 1],
  )
  assert.equal(foodValue({ ...entry, harvestQuality: undefined }, entry.day), 3)
})

test('nursery stock warns once, ages on the shelf and cannot be planted after the loss', () => {
  let g = createGarden({
    name: 'Try again',
    worldId: 'shelf',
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
  })
  g = act(g, { type: 'build', kind: 'native', x: 0, y: 0, rotated: false }, bedId)
  g = days(act(g, { type: 'order', productId: 'italian-roma-bush-start', quantity: 1 }, 'start'), 1)
  let i = 0
  const trip = (from: Garden) => advanceGarden(from, 40, ['care'], () => 'trip.' + ++i).garden
  const warning = trip(g)
  assert.equal(warning.day, g.day + 14)
  assert.equal(warning.lots[0].trayStress, 3)
  assert.equal(g.lots[0].trayStress, undefined)
  const end = trip(warning)
  assert.equal(end.day, g.day + 28)
  assert.equal(end.lots[0].remaining, 0)
  assert.throws(() =>
    act(end, { type: 'plant', lotId: 'start', bedId, spot: { xIn: 8, yIn: 8, depthIn: 1 } }),
  )
  assert.deepEqual(validateGarden(end), end)
})
