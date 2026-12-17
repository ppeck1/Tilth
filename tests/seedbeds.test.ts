import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  applyCommand,
  createGarden,
  createDemo,
  validateGarden,
  resultsFor,
  tonight,
  balance,
  observe,
  groundCover,
  siblings,
  thinnable,
  plantingLimit,
  seedbedTemperature,
  seedbedMinimum,
  trayStatus,
  type Garden,
  type GameAction,
  type Soil,
  type Region,
} from '../src/core/index.ts'
import { encodeGarden, decodeGarden } from '../src/storage/index.ts'

const bedId = 'plot'
const radish = 'cherry-belle-seed'
const tomato = 'italian-roma-bush-seed'
const start = 'italian-roma-bush-start'
const step = (g: Garden, a: GameAction, id = 'action-' + g.revision) => applyCommand(g, { ...a, id })
const bed = (g: Garden) => g.beds[0]
const plants = (g: Garden) => bed(g).plants!
const water = (g: Garden) => step(g, { type: 'water', bedId })
const sleep = (g: Garden) => step(g, { type: 'endDay' })
const night = (g: Garden) => sleep(water(g))
function sow(g: Garden, id: string, xIn = 12, count = 1, depthIn = 0.5, lotId = 'seeds') {
  return step(g, { type: 'plant', bedId, lotId, spot: { xIn, yIn: 12, depthIn }, count }, id)
}
function plot(soil: Soil = 'loam', region: Region = 'orlando') {
  let g = createGarden({
    worldId: 'seedbeds',
    name: 'Shared space',
    region,
    soil,
    layout: 'plots',
    seedbeds: true,
  })
  g = step(g, { type: 'build', kind: 'native', x: 0, y: 0, rotated: false }, bedId)
  g = step(g, { type: 'order', productId: radish, quantity: 4 }, 'seeds')
  g = step(g, { type: 'order', productId: tomato, quantity: 1 }, 'roma')
  g = step(g, { type: 'order', productId: start, quantity: 3 }, 'starts')
  return sleep(g)
}
function nitrogen(g: Garden) {
  const n = bed(g).nutrition!
  const held = plants(g).reduce((s, p) => s + p.heldN, 0)
  assert.equal(n.available + n.exported + n.tops + n.roots + (n.compost ?? 0) + held, 120 + n.added)
}

test('add another hole on a later day, snip two siblings and replant the cleared spot without losing history', async () => {
  const first = sow(plot('sand'), 'one', 12, 3)
  assert.deepEqual(
    plants(first).map((p) => p.id),
    ['one', 'one~2', 'one~3'],
  )
  assert.equal(first.lots[0].remaining, 45)
  assert.throws(() => step(first, { type: 'thin', bedId, plantingId: 'one' }))
  assert.equal(thinnable(bed(first), plants(first)[0]).length, 0)
  assert.equal(siblings(bed(first), plants(first)[1]).length, 3)
  assert.equal(sow(first, 'one', 12, 3), first)
  let g = sow(night(first), 'more', 24, 2, 1)
  assert.equal(plants(g)[0].stage, 'sprout')
  assert.equal(plants(g)[4].stage, 'sown')
  assert.equal(g.lots[0].remaining, 43)
  const before = structuredClone(g)
  g = step(g, { type: 'thin', bedId, plantingId: 'one~2' }, 'clip')
  assert.deepEqual(
    plants(g).map((p) => p.id),
    ['one~2', 'more', 'more~2'],
  )
  assert.deepEqual(plants(g)[0], plants(before)[1])
  assert.equal(step(g, { type: 'thin', bedId, plantingId: 'one~2' }, 'clip'), g)
  assert.throws(() => step(g, { type: 'thin', bedId, plantingId: 'one~2' }))
  assert.equal(g.lots[0].remaining, 43)
  assert.deepEqual(
    resultsFor(g, radish).map((r) => [r.success, r.thinned, r.pending, r.loss]),
    [
      [3, 0, 2, 0],
      [3, 0, 2, 0],
      [0, 2, 3, 0],
    ],
  )
  g = night(night(g))
  assert.equal(plants(g)[0].quality, undefined)
  g = step(g, { type: 'harvest', bedId, plantingId: 'one~2' })
  g = sow(g, 'new', 12, 1, 0.25, 'roma')
  assert.deepEqual(
    plants(g).map((p) => p.id),
    ['more', 'more~2', 'new'],
  )
  assert.equal(g.journal.filter((e) => e.type === 'thin').length, 2)
  nitrogen(g)
  assert.deepEqual(await decodeGarden(await encodeGarden(g)), g)
})

test('invalid counts, starts, stock and capacity are atomic and IDs cannot collide', () => {
  const g = plot()
  for (const n of [-1, 0, 1.5, 4, NaN, Infinity]) assert.throws(() => sow(g, 'bad', 12, n))
  assert.throws(() => sow(g, 'fake~2'))
  assert.throws(() => sow(g, 'bad', 12, 2, 1, 'starts'))
  const first = sow(g, 'placed', 12, 3)
  assert.throws(() => sow(first, 'other', 12, 2), /occupied/)
  let packed = g
  for (let i = 0; i < 11; i++) packed = sow(packed, 's' + i, i + 1, 3)
  packed = sow(packed, 'almost', 12, 2)
  assert.throws(() => sow(packed, 'tooMany', 13, 2), /36/)
  packed = sow(packed, 'last', 13)
  assert.equal(plants(packed).length, 36)
  assert.equal(packed.lots[0].remaining, 12)
  assert.equal(g.lots[0].remaining, 48)
  const low = structuredClone(g)
  low.lots[0].remaining = 1
  assert.throws(() => sow(low, 'bad', 12, 2), /enough/)
  assert.equal(low.lots[0].remaining, 1)
  assert.equal(validateGarden(packed).revision, packed.revision)
})

for (const soil of ['sand', 'loam', 'clay'] as const)
  test(
    soil + ' · seeds at packet spacing emerge, crowding costs size, early thinning preserves size',
    () => {
      let g = sow(plot(soil), 'left')
      assert.equal(plantingLimit(g, bed(g), radish, { xIn: 13, yIn: 12, depthIn: 0.5 }), undefined)
      g = water(sow(g, 'right', 13))
      const b = balance(g, bed(g))
      assert.ok(b.shares.every((r) => r.withdrawn === 0 && r.shared === 0))
      assert.ok(Math.abs(b.available - b.left - b.used - b.weeds) < 1e-8)
      g = sleep(g)
      assert.ok(plants(g).every((p) => p.stage === 'sprout' && p.heldN === 0))
      const thin = step(g, { type: 'clear', bedId, plantingId: 'left', roots: 'cut', tops: 'remove' })
      const open = night(night(thin))
      assert.equal(plants(open)[0].stage, 'ready')
      assert.equal(plants(open)[0].quality, undefined)
      const crowded = night(night(night(g)))
      assert.deepEqual(
        plants(crowded).map((p) => p.quality),
        ['small', 'small'],
      )
      assert.ok(crowded.journal.some((e) => e.text.includes('shade slowed')))
      nitrogen(crowded)
      assert.deepEqual(validateGarden(crowded), crowded)
    },
  )

test('seven-night survival excludes early removals and survives harvest or clearing on day seven', () => {
  let g = sow(sow(plot(), 'short', 24, 1, 1, 'starts'), 'long', 60, 1, 1, 'starts')
  const remove = (g: Garden, plantingId: string) =>
    step(g, { type: 'clear', bedId, plantingId, roots: 'cut', tops: 'leave' })
  for (let j = 0; j < 6; j++) g = night(g)
  g = remove(g, 'short')
  assert.equal(resultsFor(g, start)[1].pending, 1)
  g = remove(night(g), 'long')
  const [established, survival] = resultsFor(g, start)
  assert.equal(established.success, 2)
  assert.equal(survival.success, 1)
  assert.equal(survival.removed, 1)
  assert.equal(survival.completed, 1)
  assert.deepEqual(validateGarden(g), g)
})

test('a failed emergence leaves underground germination unknown, with outcomes per seed', () => {
  const g = night(sow(plot(), 'buried', 12, 3, 3))
  assert.equal(plants(g).length, 0)
  assert.deepEqual(
    resultsFor(g, radish).map((r) => [r.loss, r.unknown, r.completed]),
    [
      [0, 3, 0],
      [3, 0, 3],
      [3, 0, 3],
    ],
  )
})

test('temperature and origins distinguish cool seed, exposed start, protected tray and outdoor transplant', () => {
  let g = plot('loam', 'columbus')
  g = sow(sow(g, 'protected', 12, 1, 0.25, 'roma'), 'exposed', 60, 1, 1, 'starts')
  const preview = tonight(g, bed(g))
  assert.ok(preview.find((r) => r.id === 'exposed')!.loss)
  assert.ok(seedbedTemperature(g, bed(g), 0.25) < seedbedMinimum(tomato))
  assert.match(preview.find((r) => r.id === 'protected')!.reason, /Cool seedbed/)
  const trayId = 'tray'
  g = step(g, { type: 'startTray', lotId: 'roma' }, trayId)
  assert.throws(() => step(g, { type: 'harden', trayId }))
  g = night(g)
  assert.equal(plants(g).length, 1)
  assert.equal(plants(g)[0].stage, 'sown')
  for (let j = 0; j < 30 && g.trays?.length; j++) {
    if (!trayStatus(g, g.trays[0]).wait) {
      g = step(g, { type: 'harden', trayId })
      assert.throws(() => step(g, { type: 'harden', trayId }))
    }
    g = night(g)
  }
  assert.equal(g.trays!.length, 0)
  assert.equal(g.lots.at(-1)?.source, 'tray')
  assert.equal(g.lots.at(-1)?.parentId, 'roma')
  while (g.day < 59) g = night(g)
  g = night(sow(g, 'fromTray', 70, 1, 1, trayId))
  assert.equal(resultsFor(g, start, 'tray')[0].success, 1)
  assert.equal(resultsFor(g, start, 'nursery')[0].loss, 1)
  assert.equal(
    g.journal
      .find((e) => e.type === 'plant' && e.plantingId === 'fromTray')!
      .text.includes('indoor tray'),
    true,
  )
  assert.deepEqual(validateGarden(g), g)
})

test('fruit set can pause, heat or a late harvest toughens roots, forecast agrees with the next day', () => {
  let g = night(night(sow(plot(), 'start', 30, 1, 1, 'starts')))
  assert.match(tonight(g, bed(g))[0].reason, /Fruit set paused/)
  assert.equal(plants(night(g))[0].progress, 2)
  while (g.day < 110) g = sleep(g)
  g = night(night(night(sow(g, 'hot'))))
  assert.equal(plants(g).find((p) => p.id === 'hot')?.quality, 'woody')
  const ready = night(night(night(sow(plot(), 'early'))))
  const late = night(night(night(ready)))
  assert.equal(plants(late)[0].quality, 'woody')
  assert.match(step(late, { type: 'harvest', bedId, plantingId: 'early' }).journal.at(-1)!.text, /woody/)
})

test('empty beds host weeds, mulch ages and compost releases gradually on moist nights', () => {
  let g = plot('sand', 'columbus')
  g = night(night(g))
  assert.equal(groundCover(bed(g)), 'sprig')
  g = step(g, { type: 'soil', bedId, care: 'mulch' })
  g = step(g, { type: 'soil', bedId, care: 'compost' })
  assert.equal(bed(g).nutrition!.available, 120)
  g = night(g)
  assert.equal(bed(g).nutrition!.compost, 27)
  assert.throws(() => step(g, { type: 'soil', bedId, care: 'compost' }))
  assert.equal(groundCover(bed(g)), 'bare')
  for (let i = 1; i < 30; i++) {
    g = night(g)
    nitrogen(g)
  }
  assert.equal(bed(g).mulch, false)
  assert.equal(bed(g).nutrition!.available, 150)
})

test('partial uptake carries toward growth even when a plot cannot feed every plant', () => {
  let g = sow(sow(plot(), 'a', 12, 1, 1, 'starts'), 'b', 60, 1, 1, 'starts')
  // A depleted test bed with two points left.
  bed(g).nutrition!.available = 2
  bed(g).nutrition!.exported = 118
  g = night(g)
  assert.deepEqual(
    plants(g).map((p) => p.creditN),
    [1, 1],
  )
  nitrogen(g)
  g = night(step(g, { type: 'soil', bedId, care: 'compost' }))
  g = night(night(g))
  assert.ok(plants(g).every((p) => p.progress >= 1))
  nitrogen(g)
})

test('practice observations revisit the same plant and never diagnose or infect the plot', () => {
  let g = createDemo(radish, true, true)
  const p = plants(g)[0]
  assert.equal(observe(g, bed(g), p.id).sign, 'clusters')
  g = step(g, { type: 'inspect', bedId: bed(g).id, plantingId: p.id })
  g = sleep(g)
  assert.match(observe(g, bed(g), p.id).followUp, /lady beetle/)
  assert.equal(observe(g, g.beds[1], g.beds[1].plants![0].id).followUp, '')
  assert.deepEqual(validateGarden(g), g)
})

for (const version of [1, 2, 3])
  test('v' + version + ' replays before a separate upgrade to seedbeds', async () => {
    const file = readFileSync('tests/fixtures/planted-v' + version + '.json', 'utf8')
    const old = await decodeGarden(file)
    const expanded = old.layout ? old : step(old, { type: 'expand', manual: !old.soil })
    const g = step(expanded, { type: 'adopt' })
    assert.ok(g.seedbeds)
    assert.ok(!old.seedbeds)
    assert.deepEqual(g.journal.slice(0, old.journal.length), old.journal)
    assert.equal(plants(g)[0].xIn, plants(expanded)[0].xIn)
    assert.throws(() => step(g, { type: 'adopt' }))
    assert.throws(() => validateGarden(g, 'v3'))
    assert.deepEqual(await decodeGarden(await encodeGarden(sleep(g))), sleep(g))
    assert.deepEqual(await decodeGarden(file), old)
  })
