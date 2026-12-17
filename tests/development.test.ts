import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  applyCommand,
  balance,
  canPrune,
  createGarden,
  developmentalStage,
  resultsFor,
  rootingDays,
  spacingFor,
  stageName,
  targetDays,
  tonight,
  validateGarden,
  type GameAction,
  type Garden,
  type ProductId,
  type Region,
  type Soil,
} from '../src/core/index.ts'

const bedId = 'bed'
const lotId = 'lot'
const plantingId = 'crop'
const radish = 'cherry-belle-seed'
const romaSeed = 'italian-roma-bush-seed'
const romaStart = 'italian-roma-bush-start'
const plant = (g: Garden) => g.beds[0].plants![0]
const nutrition = (g: Garden) => g.beds[0].nutrition!
const act = (g: Garden, c: GameAction, id = 'e' + g.revision) => applyCommand(g, { ...c, id })
const sleep = (g: Garden) => act(g, { type: 'endDay' })
function grow(g: Garden, days = 1) {
  for (let i = 0; i < days; i++) g = sleep(act(g, { type: 'water', bedId }))
  return g
}
function start(
  id: ProductId,
  options: {
    seasonal?: boolean
    soil?: Soil
    region?: Region
    day?: number
    depthIn?: number
    count?: number
  } = {},
) {
  const {
    seasonal = true,
    soil = 'loam',
    region = 'orlando',
    day = 2,
    depthIn = spacingFor(id).depthIn,
    count = 1,
  } = options
  let g = createGarden({
    worldId: 'trial',
    name: 'Growth',
    region,
    soil,
    seedbeds: true,
    layout: 'plots',
    ...(seasonal ? { seasonal: true as const } : {}),
  })
  while (g.day < day - 1) g = sleep(g)
  g = act(g, { type: 'build', kind: 'native', x: 0, y: 0, rotated: false }, bedId)
  g = act(g, { type: 'order', productId: id, quantity: 1 }, lotId)
  g = sleep(g)
  return act(g, { type: 'plant', bedId, lotId, count, spot: { xIn: 24, yIn: 12, depthIn } }, plantingId)
}
function checkBalance(g: Garden) {
  const n = nutrition(g)
  const held = g.beds[0].plants!.reduce((sum, p) => sum + p.heldN, 0)
  assert.equal(held + n.available + n.exported + n.roots + n.tops + (n.compost ?? 0), 120 + n.added)
}

test('the radish follows a 24-day calendar without consuming a full root dose every day', () => {
  const g = start(radish)
  assert.equal(targetDays(plant(g)), 24)
  for (const [n, name, stage, held] of [
    [0, 'sown', 'sown', 0],
    [3, 'germinated', 'sown', 0],
    [6, 'sprout', 'sprout', 0],
    [10, 'true-leaves', 'growing', 1],
    [14, 'enlargement', 'growing', 2],
    [23, 'enlargement', 'growing', 3],
    [24, 'ready', 'ready', 3],
  ] as const) {
    const now = grow(g, n)
    const p = plant(now)
    assert.equal(developmentalStage(p), name)
    assert.equal(p.stage, stage)
    assert.equal(p.heldN, held)
    checkBalance(now)
  }
  const ready = grow(g, 24)
  assert.equal(plant(ready).quality, undefined)
  assert.equal(plant(ready).readyDay, 26)
  assert.equal(nutrition(ready).available, 117)
  assert.deepEqual(
    ready.journal.filter((e) => e.milestone).map((e) => [e.milestone, e.day - g.day]),
    [
      ['germination', 3],
      ['emergence', 6],
      ['establishment', 10],
    ],
  )
  assert.equal(plant(grow(ready, 7)).quality, 'woody')
  assert.deepEqual(validateGarden(ready), ready)
})

test('depth delays emergence after germination, excessive cover leaves germination unknown', () => {
  const deep = start(radish, { depthIn: 1 })
  const check = grow(deep, 5)
  assert.equal(plant(check).establishment, 'germinated')
  const wet = act(check, { type: 'water', bedId })
  assert.match(tonight(wet, wet.beds[0])[0].reason, /Depth delay/)
  const sprout = grow(deep, 7)
  assert.equal(plant(sprout).stage, 'sprout')
  assert.equal(plant(sprout).pauses, 1)
  const lost = grow(start(radish, { depthIn: 3 }))
  assert.equal(resultsFor(lost, radish)[0].unknown, 1)
})

test('early thinning protects a root while a crowded watered group in sand grows more slowly', () => {
  const shared = grow(start(radish, { soil: 'sand', count: 3 }), 6)
  assert.ok(shared.beds[0].plants!.every((p) => p.stage === 'sprout'))
  const single = grow(act(shared, { type: 'thin', bedId, plantingId: 'crop~2' }), 18)
  assert.equal(plant(single).stage, 'ready')
  assert.equal(plant(single).quality, undefined)
  assert.equal(plant(single).id, 'crop~2')
  const crowded = grow(shared, 55)
  assert.ok(
    crowded.beds[0].plants!.every(
      (p) => p.stage === 'ready' && p.readyDay! > single.day && p.quality?.includes('small'),
    ),
  )
  assert.deepEqual(validateGarden(crowded), crowded)
  checkBalance(crowded)
})

test('Roma sets the pruning window by flowering, roots a side shoot and ripens two separate clusters', () => {
  const g = start(romaStart)
  assert.equal(targetDays(plant(g)), 80)
  assert.equal(balance(g, g.beds[0]).shares[0].need, 2)
  assert.equal(canPrune(plant(grow(g, 20))), false)
  const flowering = grow(g, 21)
  assert.equal(stageName(plant(flowering)), 'Flowering')
  assert.equal(canPrune(plant(flowering)), true)
  assert.equal(balance(flowering, flowering.beds[0]).shares[0].need, 3)
  let jar = act(flowering, { type: 'prune', bedId, plantingId, shoot: 'lower', root: true }, 'jar')
  assert.equal(rootingDays(jar), 10)
  assert.equal(grow(jar, 3).cuttings![0].status, 'lost')
  for (let i = 0; i < rootingDays(jar); i++) {
    assert.equal(jar.cuttings![0].status, 'rooting')
    if (i && i % 2 === 0) jar = act(jar, { type: 'refresh', cuttingId: 'jar' })
    jar = grow(jar)
  }
  assert.equal(jar.cuttings![0].status, 'rooted')
  assert.equal(jar.lots.at(-1)!.parentId, plantingId)
  assert.equal(developmentalStage(plant(jar)), 'fruit-set')
  const filling = grow(jar, 4)
  assert.equal(developmentalStage(plant(filling)), 'filling')
  const ripening = grow(filling, 31)
  assert.equal(developmentalStage(plant(ripening)), 'ripening')
  const ready = grow(ripening, 14)
  assert.equal(ready.day - g.day, 80)
  assert.equal(plant(ready).stage, 'ready')
  assert.equal(nutrition(ready).available, 108)
  assert.ok(ready.journal.filter((e) => e.plantingId === plantingId).length < 20)
  const first = act(ready, { type: 'harvest', bedId, plantingId })
  assert.equal(developmentalStage(plant(first)), 'ripening')
  assert.equal(plant(grow(first, 9)).stage, 'growing')
  const done = act(grow(first, 10), { type: 'harvest', bedId, plantingId })
  assert.equal(developmentalStage(plant(done)), 'finished')
  checkBalance(done)
  assert.deepEqual(validateGarden(done), done)
})

test('direct seeding includes the seedling weeks, with one early resource budget', () => {
  const g = start(romaSeed)
  assert.equal(targetDays(plant(g)), 115)
  assert.equal(plant(grow(g, 7)).stage, 'sprout')
  assert.equal(developmentalStage(plant(grow(g, 14))), 'true-leaves')
  assert.equal(developmentalStage(plant(grow(g, 35))), 'vegetative')
  assert.equal(developmentalStage(plant(grow(g, 56))), 'flowering')
  const ready = grow(g, 115)
  assert.equal(plant(ready).stage, 'ready')
  assert.equal(nutrition(ready).available, 106)
  checkBalance(ready)
  assert.deepEqual(validateGarden(ready), ready)
})

test('the same crop responds to pilot dates and heat during root enlargement', () => {
  const ice = grow(start(romaStart, { region: 'columbus' }))
  assert.equal(ice.beds[0].plants!.length, 0)
  assert.match(ice.journal.at(-1)!.text, /Freeze/)
  const may = grow(start(romaStart, { region: 'columbus', day: 59 }), 80)
  assert.equal(plant(may).stage, 'ready')
  assert.equal(plant(grow(start(radish, { day: 110 }), 24)).quality, 'woody')
  // A cool night delays establishment even when watered.
  const cool = grow(start(romaStart, { day: 26, region: 'columbus' }), 1)
  assert.equal(plant(cool).progress, 0)
  assert.match(plant(cool).lastReason!, /Chilling/)
  const hot = grow(start(romaStart, { day: 64 }), 28)
  assert.equal(developmentalStage(plant(hot)), 'flowering')
  assert.match(plant(hot).lastReason!, /Fruit set paused/)
  assert.equal(developmentalStage(plant(grow(hot))), 'fruit-set')
})

test('adoption preserves earlier events, stock, positions and nutrient pools across a stage change', () => {
  const old = grow(start(radish, { seasonal: false }), 1)
  const modern = act(old, { type: 'season' })
  assert.equal(plant(old).progress, 1)
  assert.equal(plant(modern).progress, 6)
  assert.equal(plant(modern).stage, plant(old).stage)
  assert.deepEqual(modern.lots, old.lots)
  assert.deepEqual(nutrition(modern), nutrition(old))
  assert.deepEqual(modern.journal.slice(0, old.journal.length), old.journal)
  const harvest = grow(modern, 18)
  assert.equal(plant(harvest).stage, 'ready')
  checkBalance(harvest)
  assert.deepEqual(validateGarden(harvest), harvest)
})
