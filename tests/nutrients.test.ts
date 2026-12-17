import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import {
  applyCommand,
  createGarden,
  validateGarden,
  type Feed,
  type GameAction,
  type Garden,
  type Item,
  type ProductId,
} from '../src/core/index.ts'
import { decodeGarden, encodeGarden } from '../src/storage/index.ts'

const bedId = 'plot'
const lotId = 'packet'
const plantingId = 'crop'
const radish = 'cherry-belle-seed'
const roma = 'italian-roma-bush-start'
const plot = (g: Garden) => g.beds[0]
const plant = (g: Garden) => plot(g).plants![0]
const available = (g: Garden) =>
  [plot(g).nutrition!, plot(g).phosphorus!, plot(g).potassium!].map((l) => l.available)
const act = (g: Garden, command: GameAction, id = 'step-' + g.revision) =>
  applyCommand(g, { ...command, id })
const feed = (g: Garden, item: Feed) => act(g, { type: 'applyProduct', bedId, item })
function days(g: Garden, count = 1) {
  for (let i = 0; i < count; i++) g = act(g, { type: 'endDay' })
  return g
}
function home(items: Item[] = [], productId: ProductId = radish, packets = 1) {
  let g = createGarden({
    worldId: 'npk',
    name: 'Garden nutrition',
    soil: 'loam',
    layout: 'plots',
    region: 'orlando',
    seedbeds: true,
    seasonal: true,
    living: true,
    memory: true,
  })
  g = act(g, { type: 'build', kind: 'native', x: 0, y: 0, rotated: false }, bedId)
  g = act(g, { type: 'order', productId, quantity: packets }, lotId)
  for (const item of items) g = act(g, { type: 'purchase', item })
  return days(act(g, { type: 'routine', bedId, routine: { mode: 'assisted' } }))
}
function plantAt(g: Garden, xIn = 24, id = plantingId, count?: number) {
  const depthIn = g.lots[0].productId === radish ? 0.5 : 1
  return act(
    g,
    { type: 'plant', bedId, lotId, spot: { xIn, yIn: 18, depthIn }, ...(count ? { count } : {}) },
    id,
  )
}

function balanced(g: Garden) {
  const b = plot(g)
  for (const [pool, key, start] of [
    [b.nutrition!, 'heldN', 120],
    [b.phosphorus!, 'heldP', 32],
    [b.potassium!, 'heldK', 56],
  ] as const) {
    const held = b.plants!.reduce((total, p) => total + (p[key] ?? 0), 0)
    const amounts = [pool.available, pool.roots, pool.tops, pool.compost ?? 0, pool.exported, held]
    assert.ok(amounts.every((value) => Number.isInteger(value) && value >= 0))
    assert.equal(
      amounts.reduce((a, b) => a + b, 0),
      start + pool.added,
    )
  }
}

test('a dated NPK report remains sealed through feeding, decay, save transfer and tamper checks', async () => {
  const before = home(['kit', 'castings'])
  const sampled = act(before, { type: 'sample', bedId })
  let g = act(sampled, { type: 'castings', bedId })
  assert.deepEqual(available(g), [126, 34, 60])
  g = act(g, { type: 'soil', care: 'compost', bedId })
  g = days(act(g, { type: 'water', bedId }), 2)
  assert.deepEqual(available(g), [132, 36, 64])
  const sample = g.samples![0]
  assert.deepEqual(
    [sample.nutrition.available, sample.phosphorus!.available, sample.potassium!.available],
    [120, 32, 56],
  )
  assert.deepEqual([sample.held, sample.heldP, sample.heldK], [0, 0, 0])
  assert.deepEqual(available(sampled), [120, 32, 56])
  assert.notEqual(sample.phosphorus, plot(sampled).phosphorus)
  assert.notEqual(sample.potassium, plot(sampled).potassium)
  balanced(g)
  assert.deepEqual(await decodeGarden(await encodeGarden(g)), g)
  const tampered = structuredClone(g)
  tampered.samples![0].phosphorus!.available++
  assert.throws(() => validateGarden(tampered), /history/)
})

test('both grades have distinct game effects and the feeding interval is shared by the whole plot', () => {
  const before = home(['balanced', 'potash'])
  const all = feed(before, 'balanced')
  assert.deepEqual(available(all), [132, 37, 66])
  assert.deepEqual(available(feed(before, 'potash')), [120, 32, 76])
  assert.deepEqual(available(before), [120, 32, 56])
  assert.throws(() => feed(days(all, 13), 'potash'))
  const after = feed(days(all, 14), 'potash')
  assert.deepEqual(available(after), [132, 37, 86])
  assert.throws(() => feed(days(after, 14), 'balanced'))
  balanced(after)
  assert.deepEqual(validateGarden(after), after)
})

test('each nutrient can limit a new growth stage without draining the others on retries', () => {
  const garden = plantAt(home(['balanced', 'potash']))
  for (const [key, stage] of [
    ['nutrition', 9],
    ['phosphorus', 9],
    ['potassium', 13],
  ] as const) {
    // Isolate each shortage against the same weather and plant stage.
    const g = days(garden, stage)
    const ledger = plot(g)[key]!
    ledger.exported = ledger.available
    ledger.available = 0
    const stalled = days(g, 2)
    assert.equal(plant(stalled).progress, stage)
    assert.deepEqual(available(stalled), available(g))
    const selective = days(feed(stalled, 'potash'))
    assert.equal(plant(selective).progress, stage + Number(key === 'potassium'))
    const resumed = days(feed(stalled, 'balanced'))
    assert.equal(plant(resumed).progress, stage + 1)
    balanced(resumed)
  }
})

test('in a full row, scarce potassium is shared by position even if plants are stored in reverse order', () => {
  let g = home(['potash'], radish, 3)
  for (let i = 0; i < 30; i++) g = plantAt(g, 4 + i * 3, 'seed-' + i)
  const before = days(g, 19)
  const reversed = structuredClone(before)
  plot(reversed).plants!.reverse()
  const after = days(before)
  const other = days(reversed)
  const results = (state: Garden) =>
    plot(state)
      .plants!.map((p) => [p.id, p.progress, p.heldK])
      .sort()
  assert.deepEqual(results(after), results(other))
  assert.equal(plot(after).potassium!.available, 0)
  assert.equal(plot(after).plants!.filter((p) => p.progress === 19).length, 4)
  const rescued = days(feed(after, 'potash'))
  assert.ok(plot(rescued).plants!.every((p) => p.progress >= 20))
  balanced(rescued)
  assert.deepEqual(validateGarden(rescued), rescued)
})

test('a recent feed at high supply pauses growth for three nights and recovery needs no extra fertilizer', () => {
  const once = days(feed(plantAt(home(['potash', 'potash'])), 'potash'), 14)
  assert.equal(plant(once).progress, 14)
  const twice = feed(once, 'potash')
  assert.equal(plot(twice).potassium!.available, 95)
  assert.equal(plant(days(twice, 3)).progress, 14)
  const recovered = days(twice, 4)
  assert.equal(plant(recovered).progress, 15)
  balanced(recovered)
  assert.deepEqual(validateGarden(recovered), recovered)
})

test('tomato pruning, harvest, residue return, tillage and the next crop conserve all three elements', () => {
  const flowering = days(plantAt(home([], roma, 2)), 21)
  const pruned = act(flowering, { type: 'prune', shoot: 'upper', root: true, bedId, plantingId })
  const ripe = days(pruned, 59)
  assert.equal(plant(ripe).stage, 'ready')
  assert.deepEqual(available(ripe), [108, 28, 46])
  const picked = act(ripe, { type: 'harvest', bedId, plantingId })
  assert.deepEqual([plant(picked).heldN, plant(picked).heldP, plant(picked).heldK], [9, 2, 7])
  const cut = act(picked, { type: 'clear', bedId, plantingId, roots: 'cut', tops: 'leave' })
  assert.deepEqual([plot(cut).phosphorus!.roots, plot(cut).phosphorus!.tops], [1, 1])
  assert.deepEqual([plot(cut).potassium!.roots, plot(cut).potassium!.tops], [3, 4])
  const tilled = act(cut, { type: 'soil', bedId, care: 'till' })
  const returned = days(act(tilled, { type: 'water', bedId }))
  assert.deepEqual(available(returned), [112, 30, 50])
  const next = plantAt(returned, 24, 'next')
  for (const g of [flowering, pruned, ripe, picked, cut, tilled, returned, next]) balanced(g)
  assert.deepEqual(validateGarden(next), next)
})

test('snipping, waterlogging loss and whole-root harvest account for removed nutrients once', () => {
  const group = days(plantAt(home(), 24, plantingId, 2), 25)
  assert.ok(plot(group).plants!.every((p) => (p.heldP ?? 0) > 0))
  const keeper = act(group, { type: 'thin', bedId, plantingId })
  assert.equal(plot(keeper).phosphorus!.roots, 1)
  balanced(keeper)
  let drowning = keeper
  for (let i = 0; i < 8; i++) {
    for (let n = 0; n < 3; n++) drowning = act(drowning, { type: 'water', bedId })
    drowning = days(drowning)
    balanced(drowning)
  }
  assert.equal(plot(drowning).plants!.length, 0)
  assert.ok(drowning.journal.some((e) => e.type === 'loss' && e.plantingId === plantingId))
  const harvested = act(days(plantAt(home()), 24), { type: 'harvest', bedId, plantingId })
  assert.deepEqual(
    [
      plot(harvested).nutrition!.exported,
      plot(harvested).phosphorus!.exported,
      plot(harvested).potassium!.exported,
    ],
    [3, 1, 2],
  )
  balanced(harvested)
  assert.deepEqual(validateGarden(harvested), harvested)
})

test('a v6 copy starts fresh P and K ledgers and leaves archived nitrogen-only reports intact', async () => {
  const file = await readFile(new URL('./fixtures/planted-v6.json', import.meta.url), 'utf8')
  const old = await decodeGarden(file)
  const copy = act(old, { type: 'memory' })
  assert.equal(plot(old).phosphorus, undefined)
  assert.equal(copy.samples![0].phosphorus, undefined)
  assert.equal(copy.samples![0].potassium, undefined)
  assert.deepEqual(copy.samples, old.samples)
  assert.deepEqual(available(copy), [plot(old).nutrition!.available, 32, 56])
  balanced(copy)
  const later = days(copy, 8)
  balanced(later)
  assert.deepEqual(validateGarden(later), later)
})
