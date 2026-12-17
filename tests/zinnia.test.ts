import test from 'node:test'
import assert from 'node:assert/strict'
import { act, days, bedId } from './flowering.ts'
import {
  cuttingGarden,
  faded,
  sowFlowers,
  tend,
  trim,
  twoForSeed,
  zinnia,
  target,
} from './cuttingGarden.ts'
import { cover } from './scouting.ts'
import {
  advanceGarden,
  deadheadCount,
  openHeads,
  validateGarden,
  vaseFlowers,
  visitors,
  type Garden,
} from '../src/core/index.ts'
import { nutrientPools } from '../src/core/nutrients.ts'
import { encodeGarden, decodeGarden } from '../src/storage/codec.ts'

const start = sowFlowers()
const first = faded(start)
const mixed = twoForSeed(first)
const later = days(mixed, 25)
const heads = (g: Garden) => zinnia(g).heads!
const nutrients = (g: Garden) =>
  nutrientPools(g.beds[0]).map(
    ([pool, key]) =>
      pool.available +
      pool.roots +
      pool.tops +
      pool.exported +
      (pool.compost ?? 0) -
      pool.added +
      g.beds[0].plants!.reduce((sum, p) => sum + (p[key] ?? 0), 0),
  )
test('flower reminders stop on first opening, last fade and seed maturity', () => {
  const travel = (g: Garden, bloom = true) =>
    advanceGarden(g, 120, [bloom ? 'bloom' : 'harvest'], (d) => 'travel.' + d)
  const open = travel(start)
  assert.equal(open.reason?.kind, 'bloom')
  assert.equal(openHeads(zinnia(open.garden)), 1)
  assert.equal(open.garden.day, zinnia(first).readyDay)
  assert.equal(open.garden.journal.filter((e) => e.milestone === 'bloom').length, 1)
  const end = travel(open.garden)
  assert.equal(end.garden.day, first.day)
  assert.equal(deadheadCount(zinnia(end.garden)), 6)
  const dry = travel(mixed, false)
  assert.equal(dry.reason?.kind, 'harvest')
  assert.equal(heads(dry.garden)[0].stage, 'dry')
  assert.ok(heads(dry.garden)[0].tagged)
  assert.throws(() => tend(start, 1, 'tag'))
  assert.throws(() => tend(open.garden, 2, 'tag'))
  assert.throws(() => tend(open.garden, 1, 'deadhead'))
  for (const type of ['reserveSeed', 'harvest', 'saveSeed'] as const)
    assert.throws(() => act(first, { type, ...target }))
})
test('a ribbon protects only its own head, bulk removal skips every other stage', () => {
  const some = days(start, first.day - start.day - 2)
  assert.equal(deadheadCount(zinnia(some)), 4)
  const tagged = tend(some, 1, 'tag')
  assert.throws(() => tend(tagged, 1, 'deadhead'), /Confirm/)
  assert.throws(() => tend(tagged, 1, 'tag'))
  assert.throws(() => tend(tagged, 1, 'untag', true))
  assert.equal(deadheadCount(zinnia(tend(tagged, 1, 'untag'))), 4)
  assert.equal(heads(tend(tagged, 1, 'deadhead', true))[0].removal, 'deadhead')
  const removed = trim(tagged)
  assert.deepEqual(
    heads(removed)
      .filter((h) => h.removal)
      .map((h) => h.id),
    [2, 3, 4],
  )
  assert.equal(openHeads(zinnia(removed)), 2)
  assert.equal(deadheadCount(zinnia(some)), 4)
  assert.throws(() => trim(removed))
  assert.throws(() => tend(removed, 3, 'tag'))
  assert.throws(() => tend(removed, 9, 'tag'))
  assert.throws(() => tend(first, 1, 'collect'))
  assert.throws(() => tend(first, 1, 'cut'))
  assert.deepEqual(
    heads(mixed)
      .filter((h) => h.tagged)
      .map((h) => h.id),
    [1, 2],
  )
  assert.deepEqual(
    heads(mixed)
      .filter((h) => h.removal)
      .map((h) => h.id),
    [3, 4, 5, 6],
  )
  assert.deepEqual(nutrients(mixed), nutrients(start))
  assert.deepEqual(nutrients(later), nutrients(start))
  assert.equal(deadheadCount(zinnia(first)), 6)
})
test('a picked bloom spends one week in the vase and can no longer attract visitors', () => {
  const sample = cuttingGarden()
  assert.equal(openHeads(sample.beds[1].plants![0]), 4)
  const open = days(start, zinnia(first).readyDay! - start.day + 5)
  const tagged = tend(open, 1, 'tag')
  assert.throws(() => tend(tagged, 1, 'cut'), /Confirm/)
  const cut = tend(tagged, 1, 'cut', true)
  assert.equal(visitors(cut).blooms, 5)
  assert.equal(vaseFlowers(cut)[0].headId, 1)
  assert.equal(vaseFlowers(days(cut, 6)).length, 1)
  assert.equal(vaseFlowers(days(cut, 7)).length, 0)
  assert.throws(() => tend(cut, 1, 'cut'))
  assert.throws(() => tend(cut, 1, 'collect'))
  const soap = days(act(start, { type: 'purchase', item: 'soap' }), open.day - start.day)
  assert.throws(() => act(soap, { type: 'applyProduct', bedId, item: 'soap' }), /bloom|flower/i)
})
test('repeated blooms need reserves and suitable days and never reuse head numbers', () => {
  assert.deepEqual(
    heads(later).map((h) => h.id),
    [1, 2, 7, 8, 9, 10],
  )
  assert.throws(() => tend(later, 3, 'cut'))
  assert.equal(openHeads(zinnia(later)), 3)
  assert.equal(openHeads(zinnia(days(first, 25))), 0)
  assert.ok(
    heads(later)
      .slice(0, 2)
      .every((h) => h.stage === 'dry' && h.tagged),
  )
  for (const pool of ['nutrition', 'phosphorus', 'potassium'] as const) {
    const low = structuredClone(mixed)
    low.beds[0][pool]!.available = 0
    assert.deepEqual(
      heads(days(low, 25)).map((h) => h.id),
      [1, 2, 3, 4, 5, 6],
    )
  }
  const late = structuredClone(mixed)
  zinnia(late).readyDay = late.day - 100
  assert.equal(heads(days(late, 25)).filter((h) => h.removal).length, 4)
})
test('each saved packet remembers the parent and head through replant, clearing, export and reload', async () => {
  const saved = tend(tend(later, 1, 'collect'), 2, 'collect')
  const lots = saved.lots.slice(-2)
  assert.deepEqual(
    lots.map((l) => [l.parentId, l.headId, l.remaining]),
    [
      ['crop', 1, 6],
      ['crop', 2, 6],
    ],
  )
  assert.throws(() => tend(saved, 1, 'collect'))
  assert.equal(act(saved, { type: 'flower', ...target, headId: 1, care: 'collect' }, lots[0].id), saved)
  let g = act(
    saved,
    { type: 'plant', bedId, spot: { xIn: 12, yIn: 12, depthIn: 0.25 }, lotId: lots[0].id },
    'daughter',
  )
  g = act(g, { type: 'clear', ...target, roots: 'cut', tops: 'leave' })
  assert.equal(zinnia(g).lotId, lots[0].id)
  assert.equal(g.lots.at(-2)?.remaining, 5)
  assert.deepEqual(nutrients(g), nutrients(start))
  assert.deepEqual(await decodeGarden(await encodeGarden(g)), g)
  const forged = structuredClone(g)
  forged.lots.at(-2)!.headId = 6
  assert.throws(() => validateGarden(forged))
  const swapped = structuredClone(later)
  heads(swapped)[0].id = 12
  assert.throws(() => validateGarden(swapped))
})
test('both regions reward leaving open flowers accessible before drying', () => {
  for (const region of ['orlando', 'columbus'] as const) {
    const s = sowFlowers(region)
    const normal = faded(s),
      net = faded(cover(s))
    assert.equal(first.flowers, true)
    assert.equal(normal.day, net.day)
    assert.ok(heads(normal).every((h) => h.visited))
    assert.ok(heads(net).every((h) => !h.visited))
    assert.equal(tend(days(net, 25), 1, 'collect').lots.at(-1)?.remaining, 3)
    const branch = days(twoForSeed(normal), 25)
    assert.ok(openHeads(zinnia(branch)) > 0)
    assert.equal(tend(branch, 1, 'collect').lots.at(-1)?.remaining, 6)
  }
})
