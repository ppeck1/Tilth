import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import {
  resultsFor,
  plantingLimit,
  applyCommand,
  createGarden,
  createDemo,
  validateGarden,
  tonight,
  mm,
  spacingFor,
  spent,
  balance,
  groundCover,
  observe,
  products,
  type GameAction,
  type Garden,
  type Spot,
} from '../src/core/index.ts'
import { decodeGarden, encodeGarden } from '../src/storage/index.ts'

const bedId = 'plot'
const rootId = 'mother'
function act(g: Garden, c: GameAction, id = 'event-' + g.revision) {
  return applyCommand(g, { id, ...c })
}
function garden(rotated = false, soil: 'loam' | 'sand' | 'clay' = 'loam') {
  let g = createGarden({
    worldId: 'tilth',
    name: 'Trials',
    region: 'orlando',
    soil,
    layout: 'plots',
  })
  g = act(g, { type: 'build', kind: 'native', x: 0, y: 0, rotated }, bedId)
  g = act(g, { type: 'order', productId: 'cherry-belle-seed', quantity: 4 }, 'radishes')
  g = act(g, { type: 'order', productId: 'italian-roma-bush-start', quantity: 2 }, 'starts')
  g = act(g, { type: 'order', productId: 'italian-roma-bush-seed', quantity: 1 }, 'tomatoes')
  return act(g, { type: 'endDay' })
}
function plant(g: Garden, id: string, xIn: number, depthIn = 0.5, lotId = 'radishes', yIn = 12) {
  return act(g, { type: 'plant', bedId, lotId, spot: { xIn, yIn, depthIn } }, id)
}
const night = (g: Garden, water = true) =>
  act(water ? act(g, { type: 'water', bedId }) : g, { type: 'endDay' })
const rows = (g: Garden) => tonight(g, g.beds[0])
const plants = (g: Garden) => g.beds[0].plants!
const tomato = () => night(night(plant(garden(), rootId, 30, 1, 'starts')))
const harvest = (g: Garden) => act(g, { type: 'harvest', bedId, plantingId: rootId })
const soil = (g: Garden, care: 'mulch' | 'uncover' | 'till' | 'compost') =>
  act(g, { type: 'soil', bedId, care })
function account(g: Garden) {
  const n = g.beds[0].nutrition!
  assert.equal(
    n.available + n.roots + n.tops + n.exported + plants(g).reduce((v, p) => v + p.heldN, 0),
    120 + n.added,
  )
}

test('packet spacing and seed depths match the plant cards in metric units', () => {
  for (const product of products) {
    const card = JSON.parse(
      readFileSync('library/cards/plant.' + product.cultivar + '.json', 'utf8'),
    ).plant
    const ref = spacingFor(product.id)
    assert.equal(ref.spacingIn * 2.54, card.spacingCm.min)
    assert.equal(ref.rowIn * 2.54, card.rowSpacingCm.min)
    if (ref.sowIn) assert.equal(ref.sowIn * 2.54, card.seedSpacingCm.min)
    if (product.form === 'seed') assert.equal(ref.depthIn * 2.54, card.seedDepthCm.min)
  }
})

test('placement warning matches actual water limits without consuming a seed or changing a save', () => {
  for (const soil of ['sand', 'loam', 'clay'] as const) {
    const g = plant(garden(false, soil), 'a', 12)
    const snapshot = structuredClone(g)
    const limit = (xIn: number, depthIn = 0.5) =>
      plantingLimit(g, g.beds[0], 'cherry-belle-seed', { xIn, yIn: 12, depthIn })
    assert.equal(limit(14), undefined)
    assert.equal(limit(13, 4), undefined)
    assert.deepEqual(limit(13), soil === 'sand' ? { received: 2.75, need: 3 } : undefined)
    assert.deepEqual(snapshot, g)
    let pair = plant(g, 'b', 13)
    for (let i = 0; i < 3; i++) pair = night(pair)
    assert.equal(plants(pair).length, soil === 'sand' ? 0 : 2)
    assert.deepEqual(validateGarden(pair), pair)
  }
})

test('placement checks the rotated bounds, shape, depth, occupancy and slot limit before consuming stock', () => {
  const origin = garden(true)
  const spot = { xIn: 47, yIn: 95, depthIn: 0.125 }
  const place = (spot?: Spot) => act(origin, { type: 'plant', bedId, lotId: 'radishes', spot }, 'seed')
  for (const invalid of [
    undefined,
    { ...spot, xIn: 48 },
    { ...spot, xIn: 0 },
    { ...spot, yIn: 96 },
    { ...spot, yIn: 1.5 },
    { ...spot, depthIn: 0.7 },
    { ...spot, extra: 'bad' },
  ])
    assert.throws(() => place(invalid), /position/)
  assert.throws(() => plant(origin, 'tomato', 12, 0.5, 'starts'), /position/)
  let g = place(spot)
  spot.xIn = 2
  assert.equal(plants(g)[0].xIn, 47)
  assert.deepEqual(validateGarden(g), g)
  assert.throws(() => plant(g, 'twin', 47, 0.25, 'radishes', 95), /occupied/)
  assert.equal(origin.lots[0].remaining, 48)
  for (let i = 1; i <= 35; i++) g = plant(g, 'r' + i, i)
  assert.throws(() => plant(g, 'one-too-many', 41), /36/)
  assert.equal(g.lots[0].remaining, 12)
  assert.throws(() => act(g, { type: 'harvest', bedId }), /living plant/)
  const altered = structuredClone(g)
  plants(altered)[0].depthIn = 0.25
  assert.throws(() => validateGarden(altered), /history/)
})

test('depth changes moisture demand, emergence and establishment independently for each planting', () => {
  let g = plant(
    plant(plant(plant(plant(garden(), 'a', 10), 'b', 16, 1), 'c', 22, 3), 'd', 28, 0.125),
    'e',
    70,
    3,
    'starts',
  )
  const wet = act(g, { type: 'water', bedId })
  assert.equal(rows(wet).find((r) => r.id === 'd')!.need, 4)
  assert.equal(rows(wet).find((r) => r.id === 'c')!.loss, true)
  g = night(wet, false)
  assert.deepEqual(
    plants(g).map((p) => p.establishment),
    ['emerged', 'germinated', 'emerged', 'waiting'],
  )
  assert.equal(g.journal.find((e) => e.type === 'loss')?.plantingId, 'c')
  assert.equal(observe(g, g.beds[0], 'b').sign, 'seed')
  const log = act(g, { type: 'inspect', bedId, plantingId: 'a' })
  assert.equal(observe(log, log.beds[0], 'b').logged, false)
  g = night(log)
  assert.deepEqual(
    plants(g).map((p) => p.establishment),
    ['established', 'emerged', 'established', 'established'],
  )
  assert.equal(plants(wet)[1].delay, 1)
  assert.deepEqual(validateGarden(g), g)
})

test('three dry nights kill an unestablished transplant and a seed while an established plant pauses', () => {
  let g = plant(garden(), 'old', 60)
  g = night(night(g))
  while (g.day < 7) g = night(g, false)
  g = plant(plant(g, 'new', 14, 1, 'starts'), 'seed', 38, 0.25, 'tomatoes')
  g = night(night(g, false), false)
  assert.equal(plants(g)[1].stressed, 2)
  assert.equal(rows(g).filter((r) => r.loss).length, 2)
  assert.equal(plants(night(g)).length, 3)
  g = night(g, false)
  assert.deepEqual(
    plants(g).map((p) => p.id),
    ['old'],
  )
  assert.equal(g.journal.filter((e) => e.type === 'loss').length, 2)
  assert.deepEqual(validateGarden(g), g)
})

test('simultaneous uptake conserves water and is invariant to planting order', () => {
  const initial = garden()
  const list: [string, number][] = [
    ['a', 12],
    ['b', 13],
    ['c', 18],
  ]
  const mix = (sites: [string, number][]) => sites.reduce((g, [id, x]) => plant(g, id, x), initial)
  const g = mix(list)
  const b = g.beds[0]
  b.moisture = 1 // Day two adds 2 mm of rain
  const r = mix([...list].reverse())
  r.beds[0].moisture = 1
  assert.deepEqual(rows(g), rows(r))
  assert.deepEqual(
    rows(g).map((s) => [s.shared, s.received, s.advances]),
    [
      [0.5, 2.25, false],
      [0.5, 2.25, false],
      [0, 3, true],
    ],
  )
  const w = balance(g, b)
  assert.equal(w.used + w.weeds + w.left, w.available)
  assert.ok(rows(g).reduce((x, r) => x + r.withdrawn, 0) <= w.used)
  const next = night(g, false)
  assert.deepEqual(
    plants(next).map((p) => p.progress),
    [0, 0, 1],
  )
  assert.deepEqual(rows(next), rows(night(r, false)))
  assert.equal(b.moisture, 1)
  const crowded = night(night(plant(plant(initial, 'x', 20), 'y', 21)))
  assert.ok(rows(crowded).every((r) => r.shaded && !r.advances))
  assert.ok(plants(night(crowded)).every((p) => p.pauses === 1))
})

test('a shared nitrogen shortage pauses the stand as a whole and compost unblocks it', () => {
  let g = plant(plant(garden(), 'a', 6), 'b', 72, 1, 'starts')
  g = act(g, { type: 'water', bedId })
  g.beds[0].nutrition!.available = 3
  assert.ok(rows(g).every((r) => !r.advances && r.reason.includes('4 N points')))
  assert.equal(night(g, false).beds[0].nutrition!.available, 3)
  g = soil(g, 'compost')
  assert.ok(rows(g).every((r) => r.advances))
  assert.equal(night(g, false).beds[0].nutrition!.available, 29)
  assert.throws(() => soil(g, 'compost'), /today/)
})

test('root a lower sucker, replant it, take a second pick, then keep roots and return only retained N', async () => {
  const parent = tomato()
  const action = { type: 'prune', bedId, plantingId: rootId, shoot: 'lower', root: true } as const
  let g = act(parent, action, 'jar')
  assert.throws(() => act(g, action), /live tomato/)
  assert.throws(() => act(g, { type: 'refresh', cuttingId: 'jar' }), /water/)
  assert.throws(() => soil(g, 'till'), /cleared/)
  assert.equal(plants(parent)[0].lower, true)
  g = night(g)
  const refreshed = act(g, { type: 'refresh', cuttingId: 'jar' })
  assert.equal(g.cuttings![0].refreshed, 4)
  g = harvest(night(refreshed))
  assert.equal(plants(g)[0].picks, 1)
  assert.throws(() => harvest(g), /ready/)
  g = night(g)
  assert.equal(g.cuttings![0].status, 'rooted')
  assert.equal(g.lots.at(-1)?.parentId, rootId)
  g = plant(g, 'child', 73, 2, 'jar')
  assert.equal(g.lots.at(-1)?.remaining, 0)
  g = harvest(night(g))
  assert.ok(spent(plants(g)[0]))
  assert.throws(() => harvest(g), /ready/)
  account(g)
  g = act(g, { type: 'clear', bedId, plantingId: rootId, roots: 'cut', tops: 'leave' })
  assert.equal(plants(g)[0].id, 'child')
  const n = g.beds[0].nutrition!
  assert.deepEqual([n.roots, n.tops, n.exported], [4, 9, 5])
  account(g)
  g = act(g, { type: 'clear', bedId, plantingId: 'child', roots: 'pull', tops: 'remove' })
  const idle = night(g, false)
  assert.equal(idle.beds[0].nutrition!.available, n.available + 2)
  g = soil(g, 'mulch')
  assert.throws(() => soil(g, 'till'), /uncovered/)
  g = soil(soil(g, 'uncover'), 'till')
  assert.throws(() => soil(g, 'till'), /once/)
  g = night(g, false)
  assert.equal(g.beds[0].nutrition!.available, n.available + 4)
  for (let i = 0; i < 10; i++) g = night(g, false)
  account(g)
  assert.deepEqual(await decodeGarden(await encodeGarden(g)), g)
})

test('upper shoot costs a cluster and a neglected jar never creates a start', () => {
  let g = act(tomato(), { type: 'prune', bedId, plantingId: rootId, shoot: 'upper', root: true }, 'jar')
  g = harvest(night(night(g)))
  assert.ok(spent(plants(g)[0]))
  g = night(g)
  assert.equal(g.cuttings![0].status, 'lost')
  assert.ok(!g.lots.some((l) => l.parentId))
  assert.throws(() => act(g, { type: 'refresh', cuttingId: 'jar' }), /water/)
  account(g)
})

test('mulched beds suppress cover and reduce surface loss while keeping whole-plot water accounting', () => {
  let g = createDemo('cherry-belle-seed', true)
  const b = g.beds[0]
  assert.equal(groundCover(b), 'sprig')
  assert.match(
    g.journal.filter((e) => e.type === 'conditions' && e.bedId === 'second').at(-1)!.text,
    /25°F paused tomatoes/,
  )
  const before = balance(g, b)
  g = act(g, { type: 'soil', bedId: b.id, care: 'mulch' })
  const after = balance(g, g.beds[0])
  assert.equal(groundCover(g.beds[0]), 'bare')
  assert.ok(before.used > after.used)
  assert.equal(mm(after.left + after.used), mm(after.available))
  assert.deepEqual(validateGarden(night(g, false)), night(g, false))
})

test('phone counts completed milestones separately from pending, early removal and legacy assumptions', () => {
  let g = plant(plant(plant(garden(), 'a', 11), 'b', 24, 3), 'c', 37, 1)
  g = night(g)
  g = act(g, { type: 'clear', bedId, plantingId: 'a', roots: 'cut', tops: 'leave' })
  const results = resultsFor(g, 'cherry-belle-seed')
  assert.deepEqual(
    results.map((r) => [r.success, r.loss, r.completed, r.pending, r.removed]),
    [
      [2, 1, 3, 0, 0],
      [1, 1, 2, 1, 0],
      [0, 1, 1, 1, 1],
    ],
  )
  let t = act(tomato(), { type: 'prune', bedId, plantingId: rootId, shoot: 'lower', root: true }, 'jar')
  t = night(night(night(t)))
  assert.deepEqual(
    resultsFor(t, 'italian-roma-bush-start').map((r) => [r.success, r.loss]),
    [
      [1, 0],
      [0, 1],
    ],
  )
  const inferred = act(createDemo(), { type: 'expand', manual: false })
  assert.ok(resultsFor(inferred, 'cherry-belle-seed').every((r) => r.completed === 0 && r.pending === 0))
})

for (const version of [1, 2]) {
  test(
    'v' + version + ' planted backups upgrade into a replayable copy and retain the original',
    async () => {
      const old = await decodeGarden(readFileSync('tests/fixtures/planted-v' + version + '.json', 'utf8'))
      const snapshot = structuredClone(old)
      const copy = act(old, { type: 'expand', manual: version === 1 })
      assert.deepEqual(old, snapshot)
      assert.equal(copy.soil, 'loam')
      assert.ok(copy.beds.some((b) => b.plants?.[0].inferred))
      assert.deepEqual(
        copy.beds.map((b) => b.plants?.[0]?.id),
        old.beds.map((b) => b.plant?.id),
      )
      assert.throws(() => act(copy, { type: 'expand', manual: false }), /already/)
      assert.throws(() => validateGarden(copy, 'v2'), /older/)
      const next = night(copy, false)
      assert.deepEqual(await decodeGarden(await encodeGarden(next)), next)
    },
  )
}
