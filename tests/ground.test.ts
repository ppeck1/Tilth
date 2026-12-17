import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  practiceGarden,
  offers,
  soilRecovery,
  validateGarden,
  canPrune,
  deadheadCount,
  barrelState,
  weather,
  sowings,
  applyCommand,
} from '../src/core/index.ts'
import { decompose, nutrientPools } from '../src/core/nutrients.ts'
import { encodeGarden, decodeGarden } from '../src/storage/codec.ts'
import { act, days, bedId, leaveForSeed, mature } from './flowering.ts'
import { cuttingGarden, zinnia, tend, trim } from './cuttingGarden.ts'

test('main demo gives real practice with all three stages of stock and live seedlings', async () => {
  const g = practiceGarden()
  const [row, flowers, soil, roma, roots, parent] = g.beds
  assert.equal(row.plants!.filter((p) => p.stage === 'sprout' && p.holeId === 'row-18').length, 3)
  assert.ok(row.plants!.some((p) => p.colony?.aphids))
  assert.equal(deadheadCount(flowers.plants![0]), 6)
  assert.ok(!soil.mulch && !soil.plants!.length)
  assert.ok(canPrune(roma.plants![0]))
  assert.equal(roots.plants![0].stage, 'ready')
  assert.ok(parent.plants!.some((p) => p.volunteer))
  assert.equal(barrelState(g).litres, 50)
  assert.ok(weather(g, g.day).rain)
  assert.deepEqual(await decodeGarden(await encodeGarden(g)), g)
})

test('sales draw on genuine picks, saved seed and rooted starts and can never pay twice', async () => {
  let g = practiceGarden()
  const original = g
  const items = offers(g)
  assert.deepEqual(
    items.map((i) => i.unit),
    ['root', 'start', 'seed'],
  )
  const sale = (i: number, n = 1) => ({
    type: 'sell' as const,
    source: items[i].source,
    stockId: items[i].stockId,
    quantity: n,
  })
  for (const q of [0, 0.5, NaN, Number.MAX_SAFE_INTEGER, -1])
    assert.throws(() => act(g, sale(2, q)), /quantity/)
  for (const stockId of ['radish', 'seeds', 'start', 'nonexistent'])
    assert.throws(() => act(g, { ...sale(1), stockId }), /quantity/)
  assert.throws(() => act(g, { ...sale(0), source: 'lot' }))
  g = act(g, sale(0), 'sale')
  assert.equal(applyCommand(g, { ...sale(0), id: 'sale' }), g)
  assert.throws(() => act(g, sale(0)), /quantity/)
  g = act(g, sale(1))
  g = act(g, sale(2, 2))
  assert.equal(g.coins, original.coins + 3 + 9 + 2)
  assert.equal(offers(g)[0].count, items[2].count - 2)
  assert.equal(offers(original).length, 3)
  assert.equal(offers(days(original, 7)).filter((x) => x.source === 'harvest').length, 0)
  assert.deepEqual(await decodeGarden(await encodeGarden(g)), g)
})

test('saving Roma seed consumes the fruit pick and drying seed cannot be sold', () => {
  let g = act(act(mature(1, true, true), { type: 'flowers' }), {
    type: 'routine',
    bedId,
    routine: { mode: 'assisted' },
  })
  g = days(g, 3)
  const c = { bedId, plantingId: 'crop0' }
  assert.equal(offers(act(g, { type: 'harvest', ...c }))[0].unit, 'pick')
  const seed = act(g, { type: 'saveSeed', ...c })
  assert.deepEqual(offers(seed), [])
  assert.equal(offers(days(seed, 5))[0].unit, 'seed')
})

test('turning disrupts decomposition, repeat tillage extends recovery and no minerals vanish', () => {
  const g = practiceGarden()
  const till = { type: 'soil' as const, bedId: 'soil', care: 'till' as const }
  const once = act(g, till)
  const twice = act(days(once, 1), till)
  const b = twice.beds[2]
  assert.equal(soilRecovery(g.beds[2], g.day), 0)
  assert.equal(soilRecovery(once.beds[2], once.day), 14)
  assert.equal(soilRecovery(b, twice.day), 27)
  assert.throws(() => act(twice, till), /once/)
  assert.throws(() => act(g, { ...till, bedId: 'row' }), /cleared/)
  validateGarden(twice)
  const compost = act(once, { ...till, care: 'compost' }).beds[2]
  for (const [pool] of nutrientPools(compost)) pool.roots = 10
  const total = () => nutrientPools(compost).map(([p]) => p.available + p.roots + (p.compost ?? 0))
  const initial = total()
  decompose(compost, g.day, true)
  assert.equal(compost.nutrition!.roots, 8)
  assert.equal(compost.nutrition!.compost, 28.5)
  decompose(compost, g.day + 3, true)
  assert.equal(compost.nutrition!.roots, 7.5)
  decompose(compost, g.day + 14, true)
  assert.equal(compost.nutrition!.roots, 6.5)
  assert.deepEqual(total(), initial)
  // Pre-update receipts still replay the original positive-only rule.
  const old = structuredClone(once)
  const receipt = old.commands.at(-1)!
  if (receipt.type === 'soil') delete receipt.wild
  delete old.beds[2].nutrition!.recoveryUntil
  old.journal.at(-1)!.text =
    'Plot 3 · Tilled the whole plot. Residues break down faster for three nights.'
  validateGarden(old)
})

function dryHead() {
  let g = trim(tend(cuttingGarden(), 1, 'tag'))
  while (!zinnia(g).heads!.some((h) => h.stage === 'dry')) g = days(g, 1)
  return g
}
test('dry seed stays in a cleared bed across winter, then emerges with its parent in memory', async () => {
  const g = dryHead()
  const clear = {
    type: 'clear' as const,
    bedId,
    plantingId: 'crop',
    roots: 'cut' as const,
    tops: 'leave' as const,
  }
  let next = act(g, clear)
  assert.equal(next.beds[0].fallen?.[0].headId, 1)
  assert.equal(g.beds[0].fallen, undefined)
  assert.equal(act(g, { ...clear, tops: 'remove' }).beds[0].fallen, undefined)
  const bank = next.beds[0].fallen
  const tilled = act(next, { type: 'soil', bedId, care: 'till' })
  assert.equal(tilled.beds[0].fallen, undefined)
  assert.equal(bank?.[0].nights, 0)
  while (next.day < 366) {
    if (!next.beds[0].mulch) next = act(next, { type: 'soil', bedId, care: 'mulch' })
    next = days(next, 1)
  }
  assert.equal(next.beds[0].plants!.length, 0)
  if (next.beds[0].mulch) next = act(next, { type: 'soil', bedId, care: 'uncover' })
  for (let i = 0; i < 90 && !next.beds[0].plants?.length; i++) next = days(next, 1)
  const p = next.beds[0].plants![0]
  assert.ok(p?.volunteer)
  assert.equal(p.stage, 'sprout')
  const entry = sowings(next).find((r) => r.members.includes(p.id))!
  assert.equal(entry.source, 'volunteer')
  assert.equal(entry.packet?.parentId, 'crop')
  assert.equal(entry.packet?.remaining, 0)
  assert.equal(entry.spot?.xIn, p.xIn)
  assert.equal(bank?.[0].nights, 0)
  assert.deepEqual(await decodeGarden(await encodeGarden(next)), next)
  const cleared = act(next, { ...clear, plantingId: p.id })
  assert.equal(cleared.beds[0].plants!.length, 0)
})

test('bagging the only retained head prevents seed falling, and volunteers can become real flowering plants', () => {
  const protectedPlot = days(trim(tend(tend(cuttingGarden(), 1, 'tag'), 1, 'bag')), 50).beds[0]
  assert.equal(protectedPlot.fallen, undefined)
  assert.equal(protectedPlot.plants!.length, 1)
  const g = days(dryHead(), 100)
  const child = g.beds[0].plants!.find((p) => p.volunteer)
  assert.ok(child?.heads?.length)
})

test('leaving mature radish pods deposits seed in the same plot once per parent', () => {
  let g = leaveForSeed(act(mature(2, false, true), { type: 'flowers' }))
  for (let i = 0; i < 95 && !g.beds[0].plants!.some((p) => p.seedStage === 'dry-pods'); i++)
    g = days(g, 1)
  assert.ok(g.beds[0].plants!.some((p) => p.seedStage === 'dry-pods'))
  const next = days(g, 2)
  assert.equal(next.beds[0].fallen?.length, 2)
  assert.equal(next.beds[0].fallen?.[0].productId, 'cherry-belle-seed')
  validateGarden(next)
})
