import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  applyCommand,
  advanceGarden,
  createGarden,
  dayPlan,
  layerBalance,
  routineLabel,
  tonight,
  validateGarden,
  waterDelivery,
  waterHistory,
  weather,
  type DayPart,
  type GameAction,
  type Garden,
  type ProductId,
} from '../src/core/index.ts'

const act = (g: Garden, a: GameAction, id = 'a' + g.revision) => applyCommand(g, { ...a, id })
const bedId = 'plot'
const next = (g: Garden) => act(g, { type: 'endDay' }, 'd' + g.day)
function trial(day = 6, productId: ProductId = 'cherry-belle-seed', memory = true) {
  let g = createGarden({
    worldId: 'heat',
    name: 'Three visits',
    region: 'orlando',
    soil: 'loam',
    layout: 'plots',
    seedbeds: true,
    seasonal: true,
    living: true,
    ...(memory ? { memory: true as const } : {}),
  })
  g = act(g, { type: 'order', productId, quantity: 1 }, 'packet')
  g = act(g, { type: 'purchase', item: 'drip' })
  while (g.day < day) g = next(g)
  return act(g, { type: 'build', kind: 'native', x: 0, y: 0, rotated: false }, bedId)
}
const sow = (g: Garden, when?: DayPart, count = 1) =>
  act(g, {
    type: 'plant',
    bedId,
    lotId: 'packet',
    spot: { xIn: 24, yIn: 18, depthIn: g.lots[0].productId.endsWith('start') ? 1 : 0.5 },
    count,
    ...(when ? { when } : {}),
  })
const pour = (g: Garden, when?: DayPart) => act(g, { type: 'water', bedId, ...(when ? { when } : {}) })

test('Garden actions store local day parts, reject invalid times and keep earlier receipts unknown', () => {
  const old = trial(6, 'cherry-belle-seed', false)
  assert.throws(() => sow(old, 'midday'))
  assert.throws(() => pour(old, 'evening'))
  const migrated = act(pour(sow(old)), { type: 'memory' })
  assert.equal(migrated.beds[0].plants![0].when, undefined)
  assert.equal(migrated.journal.find((e) => e.type === 'water')?.when, undefined)
  const step = pour(migrated)
  assert.equal(step.journal.at(-1)?.when, 'morning')
  assert.equal(waterHistory(step, step.beds[0]).at(-1)?.times, undefined)
  assert.deepEqual(validateGarden(step), step)
  const g = trial()
  assert.throws(() => sow(g, 'sunset' as DayPart))
  assert.throws(() => pour(g, 'sunset' as DayPart))
  assert.throws(() =>
    act(g, { type: 'routine', bedId, routine: { mode: 'assisted', when: 'night' as DayPart } }),
  )
  assert.throws(() => act(g, { type: 'routine', bedId, routine: { mode: 'manual', when: 'morning' } }))
})

test('Each hand watering records its own time, applied and delivered amounts', () => {
  const g = trial()
  assert.equal(weather(g, g.day).high, 86)
  const result = pour(pour(pour(g), 'midday'), 'evening')
  assert.equal(result.beds[0].moisture, 17)
  assert.deepEqual(waterHistory(result, result.beds[0]).at(-1), {
    day: 6,
    hand: true,
    automatic: false,
    count: 3,
    applied: 18,
    delivered: 17,
    times: ['morning', 'midday', 'evening'],
    rain: 0,
  })
  assert.deepEqual(validateGarden(result), result)
  assert.throws(() => pour(result))
  const altered = structuredClone(result)
  altered.journal.at(-1)!.when = 'midday'
  assert.throws(() => validateGarden(altered))
})

test('Midday losses track heat and cover, and an installed line only protects automatic watering', () => {
  const hot = trial(46)
  assert.equal(weather(hot, hot.day).high, 92)
  assert.equal(waterDelivery(6, 84, 'midday', false, false), 6)
  assert.equal(waterDelivery(6, 85, 'midday', false, false), 5)
  assert.equal(waterDelivery(6, 89, 'midday', true, false), 5.5)
  assert.equal(waterDelivery(6, 90, 'midday', false, false), 4)
  const sheltered = act(hot, { type: 'soil', bedId, care: 'mulch' })
  assert.equal(pour(sheltered, 'midday').beds[0].moisture, 5)
  assert.equal(pour(hot, 'evening').beds[0].moisture, 6)
  const drip = act(sow(hot), { type: 'equip', bedId, item: 'drip', install: true })
  assert.equal(pour(drip, 'midday').beds[0].moisture, 4)
  const scheduled = act(drip, { type: 'routine', bedId, routine: { mode: 'assisted', when: 'midday' } })
  assert.equal(dayPlan(scheduled, scheduled.beds[0]).moisture, 3)
  const overnight = next(scheduled)
  const delivered = overnight.journal.find((e) => e.type === 'water')!
  assert.deepEqual([delivered.when, delivered.applied, delivered.delivered], ['midday', 3, 3])
})

test('An exposed midday hole checks moisture once per seed on sowing day only', () => {
  const g = sow(trial(), 'midday', 3)
  const b = { ...g.beds[0], surface: 2, moisture: 2 }
  const checks = (day: number, mulch = false) =>
    layerBalance(g, { ...b, mulch }, 0, 86, day).shares.map((s) => s.need)
  assert.deepEqual(checks(g.day), [3, 3, 3])
  assert.deepEqual(checks(g.day + 1), [2, 2, 2])
  assert.deepEqual(checks(g.day, true), [2, 2, 2])
  assert.ok(tonight(g, b).every((row) => row.dry))
  assert.equal(next(pour(g, 'evening')).beds[0].plants![0].progress, 1)
  const other = sow(trial(), 'evening')
  assert.equal(tonight(other, { ...other.beds[0], surface: 2, moisture: 2 })[0].advances, true)
  const warmed = pour(g, 'midday')
  assert.deepEqual(validateGarden(warmed), warmed)
})

test('Hot midday transplant loses one suitable settling day without changing depth', () => {
  const g = trial(6, 'italian-roma-bush-start')
  for (const when of ['midday', 'morning', 'evening'] as const) {
    const planted = pour(sow(g, when))
    const row = tonight(planted, planted.beds[0])[0]
    if (when === 'midday') assert.match(row.reason, /Midday heat/)
    const p = next(planted).beds[0].plants![0]
    assert.deepEqual([p.when, p.depthIn, p.delay, p.progress], [when, 1, 0, when === 'midday' ? 0 : 1])
  }
})

test('Scheduled visits repeat daily midday doses and retain the interval when changing the hour', () => {
  const initial = sow(trial())
  const interval = { mode: 'interval' as const, every: 2, firstDay: initial.day, when: 'midday' as const }
  const g = act(initial, { type: 'routine', bedId, routine: interval })
  assert.equal(dayPlan(g, g.beds[0]).moisture, 5)
  const manual = next(pour(g, 'evening'))
  assert.ok(!manual.journal.some((e) => e.automatic))
  let loop = g
  for (let i = 0; i < 5; i++) loop = next(loop)
  assert.deepEqual(advanceGarden(g, 5, [], (day) => 'd' + day).garden, loop)
  const changed = act(loop, { type: 'routine', bedId, routine: { ...interval, when: 'evening' } })
  assert.equal(dayPlan(changed, changed.beds[0]), changed.beds[0])
  assert.match(routineLabel(changed.beds[0]), /Evening/)
  assert.throws(() => act(loop, { type: 'routine', bedId, routine: { ...interval, firstDay: 1 } }))
  assert.deepEqual(validateGarden(changed), changed)
})
