import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  advanceGarden,
  applyCommand,
  defaultStops,
  pauseBefore,
  shortageOptions,
  SHORTAGE_WINDOW,
  validateGarden,
} from '../src/core/index.ts'
import { shortageWarning } from '../src/core/shortages.ts'
import { poorGrowth } from '../src/core/nutrients.ts'
import { pauseText, plantUpdate } from '../src/ui/observations.ts'
import { successiveShortages } from './shortages.ts'

const { before, after, bedId } = successiveShortages()
const idForDay = (day: number) => 'day-' + day

test('the first warning and the last chance before a loss survive an empty reminder list', () => {
  const expected = pauseBefore(before, [])!
  assert.equal(expected.kind, 'loss')
  assert.equal(expected.cause, 'exhaustion')
  assert.ok(expected.count)
  assert.match(expected.label, /Severe nutrient shortage/)
  assert.deepEqual(shortageOptions(before), [])
  const first = advanceGarden(before, 7, [], idForDay, [bedId])
  assert.deepEqual(first.reason, expected)
  assert.strictEqual(first.garden, before)
  assert.equal(after.day, before.day + 1)
  const repeat = pauseBefore(after, [])!
  assert.equal(repeat.cause, 'exhaustion')
  assert.ok(repeat.count! > 1)
  assert.match(repeat.label, new RegExp(repeat.count + ' plants at risk'))
  for (const selected of [undefined, [], ['unrelated']]) {
    const r = advanceGarden(after, 7, [], idForDay, selected)
    assert.strictEqual(r.garden, after)
    assert.deepEqual(r.reason, repeat)
  }
})

test('continuing once preserves each loss, all game outcomes and ordinary replayable day receipts', () => {
  const snapshot = structuredClone(after)
  const [option] = shortageOptions(after)
  assert.equal(option.plot, 1)
  assert.equal(option.bedId, bedId)
  assert.equal(option.count, option.plantingIds.length)
  assert.equal(pauseBefore(after, [], [bedId]), undefined)
  const trip = advanceGarden(after, 7, [], idForDay, [bedId])
  assert.equal(trip.reason, undefined)
  assert.equal(trip.garden.day, after.day + 7)
  let manual = after
  for (let d = 0; d < 7; d++) manual = applyCommand(manual, { type: 'endDay', id: idForDay(manual.day) })
  assert.deepEqual(trip.garden, manual)
  assert.deepEqual(validateGarden(trip.garden), trip.garden)
  const losses = trip.garden.journal
    .slice(after.journal.length)
    .filter((e) => e.fieldLoss === 'exhaustion')
  assert.deepEqual(losses.map((e) => e.plantingId).sort(), option.plantingIds.sort())
  assert.deepEqual(after, snapshot)
  const resumed = validateGarden(advanceGarden(after, 1, [], idForDay, [bedId]).garden)
  assert.equal(advanceGarden(resumed, 7, [], idForDay).reason?.cause, 'exhaustion')
})

test('a wet warning stops a consented advance and the next request starts unchecked', () => {
  const paused = advanceGarden(after, 7, defaultStops, idForDay, [bedId])
  assert.equal(paused.reason?.kind, 'wet')
  assert.equal(paused.garden.day, after.day + 1)
  const next = advanceGarden(paused.garden, 7, [], idForDay)
  assert.strictEqual(next.garden, paused.garden)
  assert.equal(next.reason?.cause, 'exhaustion')
})

test('first pale and stalled groups are distinct, repeat only after recovery, and retain plant details', () => {
  const healthy = structuredClone(after.beds[0])
  for (const p of healthy.plants!) {
    delete p.exhaustionDays
    delete p.stressDays
    delete p.stillDays
  }
  const pale = structuredClone(healthy)
  for (const p of pale.plants!.slice(0, 3)) p.stressDays = 3
  const first = shortageWarning(healthy, pale, 1, defaultStops)!
  assert.equal(first.count, 3)
  assert.equal(first.cause, 'pale')
  assert.ok(first.label.includes(poorGrowth))
  assert.equal(plantUpdate(after, pale.plants![0]), poorGrowth)
  const more = structuredClone(pale)
  more.plants![3].stressDays = 3
  assert.equal(shortageWarning(pale, more, 1, defaultStops), undefined)
  const stalled = structuredClone(more)
  for (const p of stalled.plants!.slice(0, 2)) p.exhaustionDays = 1
  const warning = shortageWarning(more, stalled, 1, defaultStops)!
  assert.equal(warning.cause, 'stall')
  assert.equal(warning.count, 2)
  assert.equal(shortageWarning(stalled, after.beds[0], 1, defaultStops), undefined)
  assert.equal(shortageWarning(stalled, healthy, 1, defaultStops), undefined)
  assert.equal(shortageWarning(healthy, stalled, 1, defaultStops)?.cause, 'stall')
})

// Isolate overlapping hazards without depending on the weather in a second garden.
test('wet plants, other plots and tray losses stay protected even while a nutrient warning is accepted', () => {
  const g = structuredClone(after)
  const bed = g.beds[0]
  const elsewhere = structuredClone(bed)
  elsewhere.id = 'second'
  for (const p of elsewhere.plants!) p.id = 'second-' + p.id
  g.beds.push(elsewhere)
  bed.plants![0].wetStress = 8
  bed.surface = 20
  const all = pauseText(g, pauseBefore(g, [])!)
  assert.match(all, /Severe nutrient shortage/)
  assert.match(all, /Persistent pooling/)
  assert.match(all, /Plot 2/)
  const paired = pauseBefore(g, [], [bedId, elsewhere.id])!
  assert.equal(paired.cause, 'wet')
  assert.equal(paired.bedId, bedId)
  assert.equal(paired.also?.[0].bedId, elsewhere.id)
  assert.equal(paired.also?.[0].cause, 'exhaustion')
  g.trays = [
    {
      id: 'tray',
      lotId: 'lot0',
      cell: 1,
      moisture: 0,
      stress: 2,
      started: g.day - 5,
      outings: 0,
      manual: true,
    },
  ]
  const tray = advanceGarden(g, 7, [], idForDay, [bedId])
  assert.strictEqual(tray.garden, g)
  assert.match(pauseText(g, tray.reason!), /Shed tray/)
  assert.match(pauseText(g, tray.reason!), /Plot 2/)
})

test('a plant that starts stalling during the trip keeps its own final warning in the selected plot', () => {
  const g = structuredClone(after)
  const bed = g.beds[0]
  const p = bed.plants!.find((p) => p.id === pauseBefore(g, [])!.plantingId)!
  delete p.exhaustionDays
  for (const pool of [bed.nutrition!, bed.phosphorus!, bed.potassium!]) pool.reserve = pool.available = 0
  assert.ok(!shortageOptions(g)[0].plantingIds.includes(p.id))
  const next = advanceGarden(g, 7, [], idForDay, [bedId])
  assert.equal(next.reason?.plantingId, p.id)
  assert.equal(next.reason?.cause, 'exhaustion')
  assert.ok(next.garden.day > g.day && next.garden.day < g.day + 7)
})

test('a recent matching loss is required and even a long trip cannot suppress losses beyond one week', () => {
  const g = structuredClone(after)
  const expired = structuredClone(g)
  expired.day += 2
  assert.deepEqual(shortageOptions(expired), [])
  const legacy = structuredClone(g)
  delete legacy.resilient
  assert.deepEqual(shortageOptions(legacy), [])
  const bed = g.beds[0]
  const id = pauseBefore(g, [])!.plantingId
  bed.plants = bed.plants!.filter((p) => p.id === id)
  bed.plants[0].delay = SHORTAGE_WINDOW
  bed.potassium!.reserve = 0
  bed.phosphorus!.reserve = 0
  const next = advanceGarden(g, 30, [], idForDay, [bedId])
  assert.equal(SHORTAGE_WINDOW, 7)
  assert.ok(next.garden.day >= g.day + SHORTAGE_WINDOW)
  assert.equal(next.reason?.cause, 'exhaustion')
  assert.equal(next.reason?.plantingId, id)
})
