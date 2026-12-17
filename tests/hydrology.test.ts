import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  advanceGarden,
  applyCommand,
  automaticDose,
  balance,
  canWater,
  createGarden,
  dayPlan,
  defaultStops,
  layerBalance,
  MAX_WATERINGS,
  plannedCare,
  tonight,
  validateGarden,
  waterHistory,
  waterState,
  WET_LOSS_DAYS,
  type Bed,
  type Garden,
  type GameAction,
  type Item,
  type ProductId,
  type Soil,
} from '../src/core/index.ts'

const bedId = 'plot'
const radish = 'cherry-belle-seed'
const tomato = 'italian-roma-bush-start'
const plot = (g: Garden) => g.beds[0]
const plant = (g: Garden) => plot(g).plants![0]
const act = (g: Garden, a: GameAction, id = 'act-' + g.revision) => applyCommand(g, { ...a, id })
const next = (g: Garden) => act(g, { type: 'endDay' })
const soak = (g: Garden, n = 1) => {
  for (let i = 0; i < n; i++) g = act(g, { type: 'water', bedId })
  return g
}
const daily = (g: Garden) =>
  act(g, { type: 'routine', bedId, routine: { mode: 'interval', every: 1, firstDay: g.day } })
const assisted = (g: Garden) => act(g, { type: 'routine', bedId, routine: { mode: 'assisted' } })
const skip = (g: Garden, days: number, stops: typeof defaultStops = []) =>
  advanceGarden(g, days, stops, (d) => 'day-' + d)
const close = (actual: number, expected: number) =>
  assert.ok(Math.abs(actual - expected) < 1e-8, actual + ' vs ' + expected)
function start(soil: Soil = 'loam', productId: ProductId = radish, items: Item[] = [], living = true) {
  let g = createGarden({
    worldId: 'layers',
    name: 'Trial',
    soil,
    region: 'orlando',
    layout: 'plots',
    seedbeds: true,
    seasonal: true,
    ...(living ? { living: true as const } : {}),
  })
  g = act(g, { type: 'build', kind: 'native', rotated: false, x: 0, y: 0 }, bedId)
  g = act(g, { type: 'order', productId, quantity: 1 }, 'lot')
  for (const item of items) g = act(g, { type: 'purchase', item })
  return act(
    next(g),
    {
      type: 'plant',
      bedId,
      lotId: 'lot',
      spot: { xIn: 24, yIn: 12, depthIn: productId === radish ? 0.5 : 1 },
    },
    'crop',
  )
}
test('multiple hand waterings count separately, override a routine and retain excess until drainage', () => {
  const g = daily(start('clay'))
  assert.equal(canWater(plot(g)), true)
  const once = soak(g)
  assert.equal(canWater(plot(once)), true)
  assert.equal(dayPlan(once, plot(once)), plot(once))
  const full = soak(once, MAX_WATERINGS - 1)
  const b = plot(full)
  assert.equal(canWater(b), false)
  assert.throws(() => soak(full), /Limit/)
  assert.equal(b.moisture, 18)
  assert.equal(waterState(full, b).soggy, true)
  assert.deepEqual(waterHistory(full, b).at(-1), {
    day: 2,
    hand: true,
    automatic: false,
    count: 3,
    applied: 18,
    rain: 0,
  })
  const step = next(full)
  assert.equal(canWater(plot(step)), true)
  assert.equal(waterState(step, plot(step)).waterings, 0)
  assert.equal(step.journal.filter((e) => e.type === 'water').length, 3)
  assert.equal(waterHistory(step, plot(step)).at(-2)?.rain, 2)
  assert.ok(!step.journal.some((e) => /\d+ (mm|N points)/.test(e.text)))
  assert.deepEqual(validateGarden(step), step)
})

test('the lower zone can sustain older roots while the seedbed and young sprouts remain dry', () => {
  const g = start()
  const seed = plant(g)
  const early = {
    ...seed,
    id: 'sprout',
    stage: 'sprout' as const,
    establishment: 'emerged' as const,
    progress: 6,
  }
  const mature = {
    ...seed,
    id: 'root',
    stage: 'growing' as const,
    establishment: 'established' as const,
    progress: 14,
    xIn: 25,
  }
  const b: Bed = {
    ...plot(g),
    moisture: 6,
    surface: 0,
    plants: [seed, early, mature],
    routine: { mode: 'assisted' },
  }
  const water = layerBalance(g, b, 0, 75)
  const receipts = Object.fromEntries(water.shares.map((s) => [s.id, s.received]))
  assert.deepEqual(receipts, { crop: 0, sprout: 0, root: 2 })
  assert.equal(plannedCare(g, b).water, true)
  assert.deepEqual(layerBalance(g, { ...b, plants: [mature, early, seed] }, 0, 75), water)
  const topWet = { ...b, surface: 3 }
  assert.equal(plannedCare(g, topWet).water, false)
  const withRain = layerBalance(g, b, 2, 75)
  assert.equal(withRain.shares.find((s) => s.id === 'crop')?.received, 2)
  assert.ok(water.surfaceLeft > 0)
})

test('drip changes only scheduled doses and the meter keeps the amount applied at the time', () => {
  const equip = (g: Garden, install: boolean) => act(g, { type: 'equip', bedId, item: 'drip', install })
  let g = equip(daily(start('loam', radish, ['drip'])), true)
  assert.equal(automaticDose(plot(g)), 3)
  const preview = dayPlan(g, plot(g))
  const prediction = balance(g, preview)
  assert.equal(preview.moisture, 3)
  assert.equal(plot(g).moisture, 0)
  g = next(g)
  assert.equal(plot(g).moisture, prediction.left)
  assert.equal(plot(g).surface, prediction.surfaceLeft)
  g = next(soak(g))
  g = next(equip(g, false))
  assert.deepEqual(
    waterHistory(g, plot(g))
      .slice(1, -1)
      .map((r) => [r.applied, r.automatic]),
    [
      [3, true],
      [6, false],
      [6, true],
    ],
  )
  assert.deepEqual(validateGarden(g), g)
})

test('drainage varies by texture, raised beds drain more and mulch conserves moisture', () => {
  const drainage = (soil: Soil) => {
    const g = start(soil)
    return layerBalance(g, plot(g), 40, 75)
  }
  const sand = drainage('sand'),
    loam = drainage('loam'),
    clay = drainage('clay')
  assert.ok(sand.drainage > loam.drainage && loam.drainage > clay.drainage)
  const g = start('clay')
  const raised = layerBalance(g, { ...plot(g), kind: 'raised' }, 40, 75)
  assert.ok(raised.drainage > clay.drainage)
  assert.ok(clay.overflow > 0)
  const bare = layerBalance(g, plot(g), 6, 75)
  const mulched = layerBalance(g, { ...plot(g), mulch: true }, 6, 75)
  assert.ok(mulched.surfaceLeft > bare.surfaceLeft)
  assert.ok(mulched.used < bare.used)
})

test('two wet days delay a seed, drainage restores growth, and continued excess can cause loss', () => {
  let g = start('clay')
  g = next(soak(g, 3))
  assert.equal(plant(g).progress, 1)
  assert.equal(plant(g).wetStress, 1)
  g = next(soak(g, 3))
  assert.equal(plant(g).progress, 1)
  assert.equal(plant(g).wetStress, 2)
  assert.match(plant(g).lastReason!, /Waterlogged/)
  const recovered = skip(g, 3).garden
  assert.equal(plant(recovered).progress, 2)
  assert.equal(plant(recovered).wetStress, undefined)
  assert.equal(plot(recovered).wetDays, undefined)
  assert.deepEqual(validateGarden(recovered), recovered)
  for (let i = 2; i < WET_LOSS_DAYS - 1; i++) g = next(soak(g, 3))
  g = soak(g, 3)
  const risk = tonight(g, plot(g))[0]
  assert.ok(risk.wetLoss && risk.loss)
  const pause = skip(g, 3)
  assert.equal(pause.garden, g)
  assert.equal(pause.reason?.kind, 'loss')
  const lost = next(g)
  assert.equal(plot(lost).plants!.length, 0)
  assert.match(lost.journal.find((e) => e.type === 'loss')!.text, /Waterlogging/)
  assert.deepEqual(validateGarden(lost), lost)
})

test('scheduled visits can warn on the first wet day before a loss becomes imminent', () => {
  const g = daily(start('clay'))
  const pause = skip(g, 30, defaultStops)
  assert.equal(pause.reason?.kind, 'wet')
  assert.equal(plant(pause.garden).wetStress, 1)
  const rescued = skip(assisted(pause.garden), 60, ['harvest'])
  assert.equal(rescued.reason?.kind, 'harvest')
  const flood = skip(g, 60)
  assert.equal(flood.reason?.kind, 'loss')
  assert.equal(plant(flood.garden).wetStress, WET_LOSS_DAYS - 1)
  validateGarden(rescued.garden)
})

test('all inputs and outputs balance in three textures across changing weather and repeated care', () => {
  for (const soil of ['sand', 'loam', 'clay'] as const) {
    let g = assisted(start(soil, tomato))
    for (let i = 0; i < 160; i++) {
      if (i % 17 === 0) g = soak(g, (i % 3) + 1)
      if (i === 24) g = act(g, { type: 'soil', bedId, care: 'mulch' })
      const b = plot(g)
      const plan = dayPlan(g, b)
      const w = balance(g, plan)
      const applied = plan === b ? 0 : automaticDose(b)
      close(b.moisture! + applied + w.rain, w.drainage + w.overflow + w.used + w.weeds + w.left)
      close(w.surfaceLeft + w.rootLeft, w.left)
      assert.ok(w.weeds >= 0 && w.overflow >= 0 && w.surfaceLeft >= 0 && w.rootLeft >= 0)
      assert.ok(w.rootLeft <= waterState(g, b).rootCapacity + 1e-8)
      assert.ok(w.shares.reduce((sum, s) => sum + s.withdrawn, 0) <= w.used + 1e-8)
      g = next(g)
      assert.equal(plot(g).moisture, w.left)
      assert.equal(plot(g).surface, w.surfaceLeft)
    }
    validateGarden(g)
  }
})

test('assisted growth reaches the familiar Orlando dates, with identical daily and scheduled outcomes', () => {
  for (const [product, days] of [
    [radish, 24],
    [tomato, 80],
  ] as const) {
    const startGarden = assisted(start('loam', product))
    const elapsed = skip(startGarden, 120, ['harvest'])
    assert.equal(elapsed.reason?.kind, 'harvest')
    assert.equal(elapsed.garden.day, 2 + days)
    let g = startGarden
    for (let i = 0; i < days; i++) g = act(g, { type: 'endDay' }, 'day-' + g.day)
    assert.deepEqual(g, elapsed.garden)
    assert.ok(!g.journal.some((e) => /\d+ (mm|N points)/.test(e.text)))
    validateGarden(g)
  }
})

test('v5 watering stays capped before migration and splits preserved moisture only in the living copy', () => {
  const old = soak(start('sand', radish, [], false))
  assert.throws(() => soak(old), /already watered/)
  const upgraded = act(old, { type: 'living' })
  assert.equal(plot(upgraded).moisture, 5)
  const saved = waterState(upgraded, plot(upgraded))
  assert.deepEqual([saved.surface, saved.root, saved.waterings], [3, 2, 1])
  const extra = soak(upgraded)
  assert.equal(waterHistory(extra, plot(extra)).at(-1)?.applied, 12)
  assert.equal(plot(old).moisture, 5)
  assert.equal(plot(old).surface, undefined)
  assert.deepEqual(validateGarden(extra), extra)
})
