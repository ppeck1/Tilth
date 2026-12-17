import 'fake-indexeddb/auto'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import {
  advanceGarden,
  advanceLimit,
  applyCommand,
  createGarden,
  dateInput,
  dayPlan,
  defaultStops,
  pauseBefore,
  plannedCare,
  targetDays,
  validateGarden,
  waterHistory,
  weather,
  type GameAction,
  type Garden,
  type ProductId,
  type Region,
  type Routine,
  type StopKey,
} from '../src/core/index.ts'
import {
  commitSlot,
  ConflictError,
  createSlot,
  decodeGarden,
  encodeGarden,
  readSlot,
} from '../src/storage/index.ts'

const bedId = 'plot'
const lotId = 'packet'
const radish = 'cherry-belle-seed'
const tomato = 'italian-roma-bush-start'
const assisted = { mode: 'assisted' } as const
const act = (g: Garden, c: GameAction, id = 'c-' + g.revision) => applyCommand(g, { ...c, id })
const set = (g: Garden, routine: Routine) => act(g, { type: 'routine', bedId, routine })
const idForDay = (d: number) => 'day-' + d
const go = (g: Garden, n = 365, watch: StopKey[] = defaultStops) => advanceGarden(g, n, watch, idForDay)
function home(region: Region = 'orlando') {
  return createGarden({
    region,
    worldId: 'clock',
    name: 'Calendar',
    soil: 'loam',
    layout: 'plots',
    seedbeds: true,
    seasonal: true,
  })
}
function plot(productId: ProductId = radish, region: Region = 'orlando') {
  const g = act(home(region), { type: 'build', kind: 'native', x: 0, y: 0, rotated: false }, bedId)
  return act(g, { type: 'order', productId, quantity: 1 }, lotId)
}
function plant(productId: ProductId = radish, count = 1, region: Region = 'orlando', start = 2) {
  const g = go(plot(productId, region), start - 1, []).garden
  return act(
    g,
    {
      type: 'plant',
      bedId,
      lotId,
      count,
      spot: { xIn: 24, yIn: 24, depthIn: productId === tomato ? 1 : 0.5 },
    },
    'crop',
  )
}
test('7, 80 and 365 day advances match individual mornings including weather, watering, stock and coins', async () => {
  for (const [start, n] of [
    [set(plant(), assisted), 7],
    [set(plant(tomato), assisted), 80],
    [plot(), 365],
  ] as const) {
    const prior = structuredClone(start)
    const { garden, reason } = go(start, n, [])
    assert.equal(reason, undefined)
    assert.deepEqual(start, prior)
    let manual = start
    for (let i = 0; i < n; i++) manual = act(manual, { type: 'endDay' }, idForDay(manual.day))
    assert.deepEqual(garden, manual)
    assert.deepEqual(await decodeGarden(await encodeGarden(garden)), manual)
    assert.equal(garden.journal.filter((e) => e.type === 'delivery').length, 1)
    if (n === 365) {
      assert.equal(garden.coins, 246 + 4 * 30)
      assert.equal(dateInput(garden.day), '2027-03-20')
    }
    if (n === 80) {
      assert.equal(garden.beds[0].plants![0].stage, 'ready')
      assert.equal(garden.beds[0].nutrition!.available, 108)
      assert.equal(garden.journal.filter((e) => e.automatic).length, 27)
    }
  }
})

test('intervals keep the first date and distinguish hand watering, including on a scheduled day', () => {
  const starting = plant()
  const routine: Routine = { mode: 'interval', every: 2, firstDay: 3 }
  const planned = set(starting, routine)
  routine.every = 10
  assert.equal(plannedCare(planned, planned.beds[0]).water, false)
  const today = go(planned, 1).garden
  assert.equal(plannedCare(today, today.beds[0]).water, true)
  const hand = act(today, { type: 'water', bedId })
  assert.equal(dayPlan(hand, hand.beds[0]), hand.beds[0])
  const last = go(hand, 5, []).garden
  const history = waterHistory(last, last.beds[0])
  assert.deepEqual(
    history.filter((e) => e.hand).map((e) => e.day),
    [3],
  )
  assert.deepEqual(
    history.filter((e) => e.automatic).map((e) => e.day),
    [5, 7],
  )
  assert.equal(last.journal.filter((e) => e.type === 'water').length, 3)
  assert.deepEqual(validateGarden(last), last)
  const off = set(last, { mode: 'manual' })
  assert.equal(off.beds[0].routine, undefined)
  assert.equal(go(off, 2, []).garden.journal.filter((e) => e.automatic).length, 2)
})

test('threshold is strict, assistance uses the morning store, and empty beds are skipped', () => {
  const empty = set(plot(), { mode: 'interval', every: 1, firstDay: 1 })
  assert.ok(!plannedCare(empty, empty.beds[0]).water)
  const threshold = set(plant(), { mode: 'threshold', below: 3 })
  for (const [held, water] of [
    [3, false],
    [2, true],
  ] as const) {
    const bed = { ...threshold.beds[0], moisture: held }
    assert.equal(plannedCare(threshold, bed).water, water)
    assert.equal(dayPlan(threshold, bed).moisture, held + (water ? 6 : 0))
    assert.equal(bed.moisture, held)
  }
  const g = set(plant(), assisted)
  const day = Array.from({ length: 30 }, (_, i) => i + 2).find((i) => weather(g, i).rain >= 6)!
  assert.ok(day)
  assert.equal(plannedCare({ ...g, day }, { ...g.beds[0], moisture: 0 }).water, true)
  assert.equal(plannedCare(g, { ...g.beds[0], moisture: 9 }).water, false)
})

test('invalid schedules, destinations and duplicate day receipts cannot partially advance a garden', () => {
  const g = plant()
  for (const r of [
    { mode: 'threshold', below: 0 },
    { mode: 'threshold', below: 100 },
    { mode: 'interval', every: 0, firstDay: 2 },
    { mode: 'interval', every: 31, firstDay: 2 },
    { mode: 'interval', every: 1, firstDay: 1 },
    { mode: 'interval', every: 1, firstDay: 4 },
    { mode: 'assisted', below: 3 },
    { mode: 'unknown' },
  ])
    assert.throws(() => set(g, r as Routine), /routine/)
  assert.throws(() => act(g, { type: 'routine', bedId: 'other', routine: assisted }), /routine/)
  for (const n of [0, 1.2, 366, NaN]) assert.throws(() => go(g, n), /valid/)
  assert.throws(() => go(g, 3, ['unknown' as StopKey]), /valid/)
  assert.throws(() => advanceGarden(g, 3, [], () => 'same'), /Repeated/)
  assert.equal(g.day, 2)
  const nearlyFull = { ...g, commands: Array(5_000 - 1).fill(g.commands[0]) }
  assert.equal(advanceLimit(nearlyFull), 365)
  assert.equal(go(nearlyFull, 2, []).garden.day, g.day + 2)
  const leap = go(go(home(), 365, []).garden, 346, []).garden
  assert.equal(dateInput(leap.day), '2028-02-29')
  assert.equal(dateInput(go(leap, 1).garden.day), '2028-03-01')
})

test('arrivals stop only on the transition, thinning takes priority, and watch choices can be changed', () => {
  const delivery = go(plot())
  assert.equal(delivery.garden.day, 2)
  assert.equal(delivery.reason?.kind, 'delivery')
  assert.equal(go(delivery.garden, 3).reason, undefined)
  const sow = set(plant(), assisted)
  const emerged = go(sow)
  assert.deepEqual([emerged.reason?.kind, emerged.garden.day], ['emergence', 8])
  const ready = go(emerged.garden)
  assert.deepEqual([ready.reason?.kind, ready.garden.day], ['harvest', 26])
  assert.deepEqual(ready.garden, go(sow, 80, ['harvest']).garden)
  assert.equal(go(ready.garden, 3).reason, undefined)
  const group = go(set(plant(radish, 3), assisted))
  assert.equal(group.reason?.kind, 'thin')
  assert.equal(group.reason?.bedId, bedId)
  assert.equal(group.garden.beds[0].plants!.length, 3)
  assert.equal(go(group.garden, 3).garden.day, 11)
})

test('dry, freeze and mandatory loss warnings pause before damage and permit a single deliberate night', () => {
  const dry = go(plant())
  assert.equal(dry.reason?.kind, 'dry')
  assert.equal(go(dry.garden, 3).garden, dry.garden)
  assert.equal(pauseBefore(set(dry.garden, assisted), defaultStops), undefined)
  const harm = go(dry.garden, 7, [])
  assert.equal(harm.reason?.kind, 'loss')
  assert.ok(harm.garden.beds[0].plants!.length)
  assert.equal(go(harm.garden, 1).garden.beds[0].plants!.length, 0)
  const cold = plant(tomato, 1, 'columbus')
  assert.equal(go(cold, 7, []).garden, cold)
  const warning = go(set(plant(tomato, 1, 'columbus', 5), assisted))
  assert.equal(warning.reason?.kind, 'freeze')
  assert.equal(warning.garden.day, 7)
  assert.equal(go(warning.garden, 7, []).reason?.kind, 'loss')
})

test('cutting care pauses every second morning and the rooted cutting becomes a single start', () => {
  let g = go(set(plant(tomato), assisted), 21).garden
  g = act(g, { type: 'prune', bedId, plantingId: 'crop', shoot: 'upper', root: true }, 'jar')
  for (const expected of [25, 27, 29, 31]) {
    const step = go(g, 30, [])
    assert.deepEqual([step.garden.day, step.reason?.kind], [expected, 'loss'])
    g = act(step.garden, { type: 'refresh', cuttingId: 'jar' })
  }
  const rooted = go(g)
  assert.deepEqual([rooted.garden.day, rooted.reason?.kind], [33, 'care'])
  assert.equal(rooted.garden.lots.find((l) => l.id === 'jar')?.remaining, 1)
  validateGarden(rooted.garden)
})

test('the tray waits four weeks before a supervised hardening sequence spanning at least two weeks', () => {
  let g = act(go(plot('italian-roma-bush-seed'), 1).garden, { type: 'startTray', lotId }, 'tray')
  let next = 30
  for (let i = 0; i < 3; i++) {
    assert.throws(() => act(g, { type: 'harden', trayId: 'tray' }))
    const step = go(g, 90, ['care'])
    assert.equal(step.reason?.kind, 'care')
    assert.ok(step.garden.day >= next)
    next = step.garden.day + 7
    g = act(step.garden, { type: 'harden', trayId: 'tray' })
  }
  assert.equal(g.trays!.length, 0)
  assert.equal(g.lots.at(-1)?.productId, tomato)
  validateGarden(g)
})

test('a long advance commits once with two recent mornings and the departure even if another tab tries to write', async () => {
  const slot = await createSlot(set(plant(), assisted))
  const { garden, recent } = go(slot.garden, 24, [])
  const saved = await commitSlot(slot, garden, recent)
  assert.equal(saved.revision, slot.revision + 1)
  assert.deepEqual(
    saved.checkpoints.map((g) => g.day),
    [25, 24, 2],
  )
  for (const g of saved.checkpoints) validateGarden(g)
  await assert.rejects(commitSlot(slot, go(slot.garden, 3).garden), ConflictError)
  assert.deepEqual((await readSlot(slot.id)).garden, garden)
})

test('v1–v4 planted snapshots upgrade in copies with stage, receipts and positions preserved', async () => {
  for (const version of [1, 2, 3, 4]) {
    const source = await readFile(
      new URL('./fixtures/planted-v' + version + '.json', import.meta.url),
      'utf8',
    )
    const old = await decodeGarden(source)
    let g = old
    if (!g.layout) g = act(g, { type: 'expand', manual: !g.soil })
    if (!g.seedbeds) g = act(g, { type: 'adopt' })
    const before = g
    g = act(g, { type: 'season' })
    assert.throws(() => act(g, { type: 'season' }))
    assert.throws(() => validateGarden(g, 'v4'))
    assert.deepEqual(old, JSON.parse(source).garden)
    assert.deepEqual(g.journal.slice(0, -1), before.journal)
    assert.equal(g.beds[0].plants![0].progress, 24)
    for (const [i, b] of g.beds.entries()) {
      assert.equal(b.routine, undefined)
      for (const [j, p] of b.plants!.entries()) {
        const prior = before.beds[i].plants![j]
        assert.deepEqual([p.id, p.xIn, p.stage, p.heldN], [prior.id, prior.xIn, prior.stage, prior.heldN])
        assert.ok(p.progress >= 0 && p.progress <= targetDays(p))
      }
    }
    assert.deepEqual(await decodeGarden(await encodeGarden(go(g, 1).garden)), go(g, 1).garden)
  }
})
