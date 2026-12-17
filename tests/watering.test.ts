import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  applyCommand,
  balance,
  barrelState,
  CAN_TICKS,
  canDeliveryFraction,
  canTicks,
  cellWater,
  createGarden,
  dayPlan,
  irrigation,
  layerBalance,
  LITRES_PER_TICK,
  pauseBefore,
  plannedCare,
  sowings,
  tonight,
  validateGarden,
  waterHistory,
  waterIndex,
  weather,
  type DayPart,
  type Garden,
  type GameAction,
  type Soil,
  type WaterSource,
} from '../src/core/index.ts'
import { decodeGarden, encodeGarden } from '../src/storage/codec.ts'

const bedId = 'bed'
const bed = (g: Garden) => g.beds[0]
const act = (g: Garden, a: GameAction, id = 'act-' + g.revision) => applyCommand(g, { ...a, id })
const next = (g: Garden) => act(g, { type: 'endDay' })
const until = (g: Garden, day: number) => {
  while (g.day < day) g = next(g)
  return g
}
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-8, `${a} v ${b}`)
function garden(soil: Soil = 'loam', rotated = false) {
  const g = createGarden({
    worldId: 'test-water',
    name: 'Can trial',
    region: 'orlando',
    soil,
    layout: 'plots',
    seedbeds: true,
    seasonal: true,
    living: true,
    memory: true,
    ecology: true,
    flowers: true,
  })
  return act(g, { type: 'build', kind: 'native', rotated, x: 0, y: 0 }, bedId)
}
function seed(g: Garden) {
  g = act(g, { type: 'claimSeeds' }, 'packet')
  for (const xIn of [6, 18])
    g = act(
      g,
      { type: 'plant', bedId, lotId: 'packet', spot: { xIn, yIn: 6, depthIn: 0.5 } },
      'hole-' + xIn,
    )
  return g
}
const dose = (n: number, index = 0) => Array.from({ length: 32 }, (_, i) => (index === i ? n : 0))
const pour = (g: Garden, doses: number[], source: WaterSource = 'tap', when: DayPart = 'morning') =>
  act(g, { type: 'pour', bedId, doses, when, source })

test('a dry square delays one sowing, leaves its watering record empty and triggers a reminder', async () => {
  const g = seed(garden())
  const poured = pour(g, dose(4))
  const b = bed(poured)
  assert.equal(b.moisture, 4 / 32)
  assert.equal(cellWater(g, bed(g), 0).total, 0)
  assert.equal(cellWater(poured, b, 0).surface, 4)
  assert.equal(cellWater(poured, b, 1).surface, 0)
  assert.deepEqual(
    tonight(poured, b).map((r) => r.dry),
    [true, false],
  )
  assert.equal(pauseBefore(poured, ['dry'])?.plantingId, 'hole-18')
  assert.deepEqual(
    Object.fromEntries(
      sowings(poured).map((s) => [s.spot!.xIn, s.care.filter((e) => e.type === 'water').length]),
    ),
    { 6: 1, 18: 0 },
  )
  assert.equal(waterHistory(poured, b).at(-1)!.applied, 4 / 32)
  const morning = next(poured)
  assert.deepEqual(
    bed(morning).plants!.map((p) => p.progress),
    [1, 0],
  )
  assert.equal(cellWater(morning, bed(morning), 0).surface, 1)
  assert.equal(cellWater(morning, bed(morning), 1).surface, 0)
  assert.equal(weather(morning, 2).rain, 2)
  assert.deepEqual(
    bed(next(morning)).plants!.map((p) => p.progress),
    [2, 1],
  )
  assert.deepEqual(await decodeGarden(await encodeGarden(morning)), morning)
})

test('a local flood can lose one planting and leave the next one growing', () => {
  let g = seed(garden('clay'))
  for (let day = 1; day <= 5; day++) {
    g = next(pour(g, [24, 3, ...Array(30).fill(0)]))
    if (day < 5) {
      assert.equal(bed(g).plants![0].wetStress, day)
      assert.equal(bed(g).plants![1].wetStress, undefined)
    }
  }
  assert.deepEqual(
    bed(g).plants!.map((p) => p.id),
    ['hole-18'],
  )
  assert.equal(bed(g).plants![0].progress, 5)
  assert.match(g.journal.find((e) => e.type === 'loss')!.text, /Waterlogging/)
  assert.deepEqual(validateGarden(g), g)
})

test('a rotating bed maps boundary coordinates consistently and roots share the actual watered inches', () => {
  const g = seed(garden('loam', true))
  const b = bed(pour(g, dose(5, 1)))
  assert.equal(waterIndex(b, 12, 12), 5)
  assert.equal(waterIndex(b, 47, 95), 31)
  const [first, second] = b.plants!
  const root = {
    ...first,
    xIn: 12,
    stage: 'growing' as const,
    establishment: 'established' as const,
    progress: 16,
  }
  const one = layerBalance(g, { ...b, plants: [root] }, 0, 75)
  near(one.shares[0].received, one.shares[0].need / 2)
  const shallow = {
    ...second,
    xIn: 12,
    stage: 'sprout' as const,
    establishment: 'emerged' as const,
    progress: 6,
  }
  const mixed = layerBalance(g, { ...b, plants: [root, shallow] }, 0, 75)
  assert.deepEqual(mixed, layerBalance(g, { ...b, plants: [shallow, root] }, 0, 75))
  assert.ok(mixed.shares.every((s) => s.shared > 0))
})

test('partial pours share a daily budget, validate their source, copy doses and preserve older receipts', () => {
  const before = garden(),
    d = dose(1)
  let g = pour(before, d)
  d[0] = 20
  assert.deepEqual(validateGarden(g), g)
  for (const pattern of [
    dose(0),
    dose(-1),
    dose(0.5),
    dose(193),
    dose(1).slice(1),
    Array(32).fill(7),
    Array(32),
  ]) {
    assert.throws(() => pour(g, pattern))
  }
  assert.throws(() => pour(g, dose(2), 'well' as WaterSource))
  assert.throws(() => pour(g, dose(2), 'barrel'))
  assert.throws(() => pour(g, dose(2), 'tap', 'dawn' as DayPart))
  g = act(g, { type: 'water', bedId })
  g = pour(g, dose(CAN_TICKS))
  assert.equal(canTicks(g, 'tap', bed(g)), CAN_TICKS - 1)
  assert.throws(() => pour(g, dose(CAN_TICKS)))
  g = pour(g, dose(CAN_TICKS - 1))
  assert.equal(canTicks(g, 'tap', bed(g)), 0)
  assert.throws(() => pour(g, dose(1)))
  g = next(g)
  assert.equal(canTicks(g, 'tap', bed(g)), CAN_TICKS)
  assert.deepEqual(validateGarden(g), g)
  assert.equal(bed(next(act(before, { type: 'water', bedId }))).waterCells, undefined)
})

test('midday hand loss is proportional to local dose, independent of gesture count', () => {
  const g = until(garden(), 6)
  assert.equal(weather(g, g.day).high, 86)
  const split = pour(pour(g, dose(3), 'tap', 'midday'), dose(3), 'tap', 'midday')
  const once = pour(g, dose(6), 'tap', 'midday')
  near(canDeliveryFraction(g, bed(g), 'midday'), 5 / 6)
  near(cellWater(once, bed(once), 0).total, 5)
  near(bed(split).moisture!, bed(once).moisture!)
  const mulched = act(g, { type: 'soil', bedId, care: 'mulch' })
  const wet = pour(mulched, dose(6), 'tap', 'midday')
  near(cellWater(wet, bed(wet), 0).total, 5.5)
  near(waterHistory(wet, bed(wet)).at(-1)!.delivered!, 5.5 / 32)
})

test('barrels share one catchment, fill only after delivery, overflow and debit the actual volume', () => {
  let g = act(garden(), { type: 'purchase', item: 'rainBarrel' })
  assert.equal(barrelState(g).capacity, 0)
  g = next(g)
  assert.equal(barrelState(g).capacity, 50)
  assert.equal(barrelState(g).litres, 0)
  g = next(g)
  assert.equal(barrelState(g).litres, 16)
  const servings = canTicks(g, 'barrel', bed(g))
  assert.equal(servings, 172)
  assert.throws(() => pour(g, dose(servings + 1), 'barrel'))
  const last = pour(g, dose(servings), 'barrel')
  near(barrelState(last).litres, 16 - servings * LITRES_PER_TICK)
  assert.equal(canTicks(last, 'barrel', bed(last)), 0)
  near(barrelState(pour(last, dose(2))).litres, barrelState(last).litres)
  const one = until(g, 15)
  assert.equal(barrelState(one).litres, 50)
  assert.ok(one.journal.some((e) => e.text.includes('overflowed')))
  const two = until(act(g, { type: 'purchase', item: 'rainBarrel' }), 15)
  assert.equal(barrelState(two).capacity, 100)
  assert.equal(barrelState(two).litres, 88)
  assert.deepEqual(validateGarden(last), last)
  assert.deepEqual(validateGarden(two), two)
})

test('one irrigation device per plot, distinct deliveries and manual override of scheduled care', () => {
  let g = garden()
  for (const item of ['drip', 'soaker', 'sprinkler'] as const) g = act(g, { type: 'purchase', item })
  g = seed(until(g, 6))
  g = act(g, {
    type: 'routine',
    bedId,
    routine: { mode: 'interval', every: 1, firstDay: g.day, when: 'midday' },
  })
  for (const [item, mm, delivered] of [
    ['drip', 3, 3],
    ['soaker', 5, 5],
    ['sprinkler', 8, 7],
  ] as const) {
    const ready = act(g, { type: 'equip', bedId, item, install: true })
    assert.equal(irrigation(bed(ready)), item)
    assert.throws(
      () =>
        act(ready, { type: 'equip', bedId, item: item === 'drip' ? 'soaker' : 'drip', install: true }),
      /irrigation/,
    )
    const receipt = next(ready).journal.find((e) => e.type === 'water')!
    assert.deepEqual([receipt.applied, receipt.delivered], [mm, delivered])
    const wet = pour(ready, dose(1))
    assert.equal(dayPlan(wet, bed(wet)), bed(wet))
    const tomorrow = next(wet)
    const plan = dayPlan(tomorrow, bed(tomorrow))
    near(cellWater(tomorrow, plan, 1).total, delivered)
    const off = act(ready, { type: 'equip', bedId, item, install: false })
    assert.equal(off.stock![item], 1)
    assert.deepEqual(validateGarden(off), off)
  }
})

test('assistance sees a missed square despite pooling elsewhere', () => {
  let g = seed(garden('sand'))
  g = act(g, { type: 'routine', bedId, routine: { mode: 'assisted' } })
  g = pour(g, [0, ...Array(31).fill(6)])
  assert.equal(plannedCare(g, bed(g)).water, false)
  const b = { ...bed(g), watered: false }
  assert.ok(b.moisture! > 5)
  assert.equal(plannedCare(g, b).water, true)
})

test('localized balances conserve water through repeated irrigation, root overlap, drainage and rain', () => {
  for (const soil of ['sand', 'clay', 'loam'] as const) {
    let g = act(
      garden(soil),
      { type: 'order', productId: 'italian-roma-bush-start', quantity: 2 },
      'tray',
    )
    g = next(g)
    for (const xIn of [12, 17])
      g = act(g, { type: 'plant', bedId, lotId: 'tray', spot: { xIn, yIn: 12, depthIn: 1 } })
    g = act(g, { type: 'routine', bedId, routine: { mode: 'assisted' } })
    for (let i = 0; i < 45; i++) {
      if (i % 3 === 0)
        g = pour(
          g,
          Array.from({ length: 32 }, (_, j) => (j === 15 ? 36 : (i + j) % 9)),
          'tap',
          'midday',
        )
      const plan = dayPlan(g, bed(g))
      const w = balance(g, plan)
      near(plan.moisture! + w.rain, w.weeds + w.used + w.drainage + w.overflow + w.left)
      near(w.surfaceLeft + w.rootLeft, w.left)
      assert.ok(w.shares.reduce((sum, s) => sum + s.withdrawn, 0) <= w.used + 1e-8)
      g = next(g)
      near(bed(g).moisture!, w.left)
      near(bed(g).surface!, w.surfaceLeft)
      for (const c of bed(g).waterCells!) {
        assert.ok(c.surface >= 0 && c.surface <= c.moisture)
      }
    }
    assert.deepEqual(validateGarden(g), g)
  }
})
