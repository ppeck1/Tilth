import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import {
  advanceGarden,
  visitors,
  observe,
  validateGarden,
  tomatoSeedReady,
  type Garden,
} from '../src/core/index.ts'
import { decodeGarden, encodeGarden } from '../src/storage/codec.ts'
import { mature, act, days, bedId, leaveForSeed } from './flowering.ts'
const crop = (g: Garden) => g.beds[0].plants![0]
const getSeed = { type: 'saveSeed' as const, bedId, plantingId: 'crop0' }
const cover = (g: Garden, install = true) => act(g, { type: 'equip', bedId, item: 'mesh', install })
const treat = (g: Garden, item: 'soap' | 'pyrethroid') => act(g, { type: 'applyProduct', bedId, item })
const sign = (g: Garden) => observe(g, g.beds[0], 'crop0')
test('earlier sample and care history stay unmeasured while a v6 copy gains new NPK balances', async () => {
  const prior = await decodeGarden(readFileSync('tests/fixtures/planted-v6.json', 'utf8'))
  const g = days(act(prior, { type: 'memory' }), 2)
  assert.equal(g.samples![0].phosphorus, undefined)
  assert.equal(g.samples![0].potassium, undefined)
  assert.equal(g.journal.find((e) => e.type === 'plant')?.when, undefined)
  assert.equal(g.beds[0].sensor, true)
  assert.ok(g.beds[0].phosphorus)
  assert.equal(prior.beds[0].phosphorus, undefined)
  assert.deepEqual(await decodeGarden(await encodeGarden(g)), g)
  assert.throws(() => act(g, { type: 'memory' }))
  assert.throws(() => act(prior, { type: 'purchase', item: 'potash' }))
})
test('only the dry pod stop allows seed harvest and its packet can be sown after winter', () => {
  const g = leaveForSeed(mature())
  assert.equal(crop(g).seedStage, 'bolting')
  assert.throws(() => act(g, getSeed))
  assert.throws(() => act(g, { ...getSeed, type: 'harvest' }))
  const stop = advanceGarden(g, 100, ['harvest'], (d) => 'skip.' + d)
  assert.equal(stop.reason?.kind, 'harvest')
  assert.equal(crop(stop.garden).seedStage, 'dry-pods')
  assert.ok(stop.garden.journal.some((e) => e.text.includes('Pods are forming')))
  const saved = act(stop.garden, getSeed, 'packet')
  assert.equal(saved.lots.at(-1)?.remaining, 6)
  assert.equal(saved.lots.at(-1)?.pollenId, 'crop1')
  assert.equal(saved.lots.at(-1)?.parentId, 'crop0')
  assert.throws(() => act(saved, getSeed))
  const empty = act(saved, { type: 'clear', bedId, plantingId: 'crop1', roots: 'pull', tops: 'remove' })
  const spring = days(empty, 367 - empty.day)
  const next = act(spring, {
    type: 'plant',
    lotId: 'packet',
    bedId,
    spot: { xIn: 12, yIn: 12, depthIn: 0.5 },
  })
  assert.equal(next.lots.at(-1)?.remaining, 5)
  assert.deepEqual(validateGarden(next), next)
})
test('pollination needs access and a partner, more blooms attract more visitors', () => {
  const alone = days(leaveForSeed(mature(1)), 14)
  const flowers = days(leaveForSeed(mature(4)), 14)
  assert.equal(crop(alone).seedStage, 'bloom')
  assert.equal(visitors(alone).bees, 1)
  assert.equal(visitors(flowers).bees, 2)
  assert.equal(visitors(flowers).butterflies, 2)
  const guarded = cover(flowers)
  assert.equal(visitors(guarded).bees, 0)
  assert.equal(crop(days(guarded, 40)).seedStage, 'bloom')
  assert.equal(crop(days(alone, 40)).seedStage, 'bloom')
  assert.equal(crop(days(cover(guarded, false), 40)).seedStage, 'dry-pods')
  assert.throws(() => treat(flowers, 'soap'), /flowers/i)
})
test('scouting gates treatment and its suppression of helpful visitors delays seed set', () => {
  const g = days(leaveForSeed(mature()), 13)
  assert.equal(sign(g).sign, 'clusters')
  assert.throws(() => treat(g, 'soap'), /log plot/i)
  const logged = act(g, { type: 'logPlot', bedId })
  assert.throws(() => treat(cover(logged), 'soap'), /mesh/i)
  const soap = treat(logged, 'soap')
  const broad = treat(logged, 'pyrethroid')
  assert.equal(sign(soap).sign, 'clear')
  assert.equal(sign(days(soap, 1)).sign, 'clusters')
  assert.equal(sign(days(broad, 1)).sign, 'clear')
  assert.equal(visitors(days(broad, 1)).bees, 0)
  assert.equal(visitors(days(soap, 1)).bees, 1)
  assert.match(sign(days(broad, 3)).followUp, /no lady beetles/)
  assert.throws(() => treat(broad, 'soap'), /scout/i)
  assert.equal(broad.stock!.pyrethroid, 0)
  assert.equal(logged.stock!.pyrethroid, 1)
  const stop = (g: Garden) => advanceGarden(g, 90, ['harvest'], (d) => 'a' + d).garden
  assert.ok(stop(broad).day > stop(soap).day)
  assert.deepEqual(validateGarden(broad), broad)
})
test('a fully ripe tomato supplies a seed lot only after cleaning and drying', () => {
  const g = mature(1, true)
  assert.ok(!tomatoSeedReady(g, crop(g)))
  assert.throws(() => act(g, getSeed), /maturing/)
  const stop = advanceGarden(g, 10, ['harvest'], (d) => 'skip.' + d)
  assert.equal(stop.garden.day, g.day + 3)
  const picked = act(stop.garden, getSeed, 'lot')
  assert.equal(crop(picked).picks, 1)
  assert.equal(picked.lots.at(-1)?.drying, 6)
  assert.equal(days(picked, 4).lots.at(-1)?.remaining, 0)
  const dried = days(picked, 5)
  assert.equal(dried.lots.at(-1)?.remaining, 6)
  assert.deepEqual(validateGarden(dried), dried)
})
