import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  advanceGarden,
  pauseBefore,
  trayOutings,
  trayStatus,
  type Garden,
  type GameAction,
} from '../src/core/index.ts'
import { decodeGarden, encodeGarden } from '../src/storage/codec.ts'
import { trayGarden, step, until } from './hardeningFixture.ts'

const current = (g: Garden) => trayStatus(g, g.trays![0])
const outside = { type: 'harden', trayId: 'pot' } as const
const care = (g: Garden, care: Extract<GameAction, { type: 'trayCare' }>['care'], trayId = 'pot') =>
  step(g, { type: 'trayCare', trayId, care })
const assist = (g: Garden) => care(g, 'assistHardening')

test('outdoor hours and light change progress, preserve a recovery day and survive replay', async () => {
  const g = until(trayGarden(), 34)
  assert.equal(trayOutings(g), 10)
  assert.equal(current(g).wait, '')
  assert.equal(current(g).plan?.hours, 2)
  const snapshot = structuredClone(g)
  for (const hours of [0, 9, 1.5, '2', null, Number.NaN]) {
    assert.throws(() => step(g, { ...outside, hours: hours as number }), /whole hours/)
  }
  for (const light of ['lamp', 'toString', null, []]) {
    assert.throws(() => step(g, { ...outside, light: light as 'sun' }), /light level/)
  }
  const rushed = step(g, { ...outside, light: 'sun', hours: 2 })
  assert.equal(rushed.trays![0].outings, 0)
  assert.throws(() => step(rushed, outside), /Already out today/)
  assert.equal(current(until(rushed, 35)).wait, 'Rest indoors today')
  const recovered = until(assist(rushed), 37)
  assert.equal(recovered.trays![0].outings, 1)
  assert.equal(recovered.trays![0].recoverUntil, undefined)
  const tooLong = step(g, { ...outside, hours: 8 })
  assert.equal(tooLong.trays![0].recoverUntil, 36)
  const brief = step(g, { ...outside, hours: 1 })
  assert.match(brief.journal.at(-1)!.text, /Too little/)
  assert.equal(brief.trays![0].outings, 0)
  assert.equal(current(until(brief, 35)).wait, '')
  assert.deepEqual(g, snapshot)
  assert.deepEqual(await decodeGarden(await encodeGarden(recovered)), recovered)
})

test('trays pause for cold, rain, gusts, extreme heat and hand watering', () => {
  const start = trayGarden()
  assert.match(current(until(start, 31)).wait, /indoors/)
  assert.match(current(until(trayGarden('columbus'), 32)).wait, /cool/)
  assert.match(current(until(start, 32)).wait, /rain/)
  assert.match(current(until(start, 43)).wait, /gusts/)
  const g = until(start, 34)
  const hot = Array.from({ length: 365 }, (_, i) => current({ ...g, day: g.day + i })).find(
    (s) => s.plan!.high >= 96,
  )
  assert.match(hot!.wait, /hot/)
  const dry = until(care(until(start, 32), 'manual'), 34)
  const auto = assist(dry)
  assert.match(pauseBefore(auto, ['care'])!.label, /needs water/)
  assert.equal(until(auto, 35).trays![0].outings, 0)
  assert.equal(until(care(auto, 'water'), 35).trays![0].outings, 1)
  assert.equal(until(care(assist(g), 'manualHardening'), 35).trays![0].outings, 0)
  const manualFirst = step(assist(g), outside)
  assert.equal(until(manualFirst, 35).trays![0].outings, 1)
})

test('individual help skips unsuitable days, preserves reminders and resolves all ready cells', async () => {
  const g = assist(step(trayGarden(), { type: 'startTray', lotId: 'packet', cell: 2 }, 'two'))
  const paused = until(g, 34)
  assert.equal(paused.trays![0].outings, 0)
  assert.match(pauseBefore(paused, ['care'])!.label, /Cell 2/)
  const both = care(paused, 'assistHardening', 'two')
  assert.equal(pauseBefore(both, ['care']), undefined)
  const { garden, reason } = advanceGarden(both, 50, ['care'], (d) => 'day-' + d)
  assert.match(reason!.label, /Roma hardened off/)
  assert.equal(garden.day, 45)
  assert.equal(garden.trays!.length, 0)
  assert.deepEqual(
    garden.lots.slice(1).map((l) => l.id),
    ['pot', 'two'],
  )
  assert.ok(garden.lots.slice(1).every((l) => l.parentId === 'packet' && l.receivedDay === 44))
  assert.equal(garden.journal.filter((e) => e.type === 'harden' && e.automatic).length, 20)
  assert.deepEqual(await decodeGarden(await encodeGarden(garden)), garden)
})

test('manual and assisted hardening yield identical timing, lineage and transplant condition in both pilots', () => {
  for (const region of ['orlando', 'columbus'] as const) {
    let manual = trayGarden(region)
    const automatic = assist(manual)
    const seen = new Set()
    const days = []
    while (manual.trays?.length && manual.day < 80) {
      const status = current(manual)
      if (!status.wait) {
        seen.add(status.plan!.light)
        days.push(manual.day)
        manual = step(manual, { ...outside, hours: status.plan!.hours, light: status.plan!.light })
      }
      manual = step(manual, { type: 'endDay' })
    }
    const done = until(automatic, manual.day)
    assert.deepEqual([...seen], ['shade', 'morning', 'sun'])
    assert.equal(days.length, 10)
    assert.deepEqual(
      done.journal.filter((e) => e.type === 'harden').map((e) => e.day),
      days,
    )
    assert.deepEqual(manual.lots, done.lots)
    assert.equal(done.lots.at(-1)!.source, 'tray')
  }
})

test('earlier gardens retain three weekly visits and upgrading preserves their completed outing', async () => {
  const old = until(trayGarden('orlando', true), 34)
  assert.equal(trayOutings(old), 3)
  assert.throws(() => assist(old), /available/)
  assert.throws(() => step(old, { ...outside, hours: 2 }), /Living Garden/)
  const first = step(old, outside)
  assert.match(current(until(first, 35)).wait, /6 days/)
  const upgraded = step(first, { type: 'stewardship' })
  assert.equal(current(upgraded).wait, 'Already out today')
  assert.equal(upgraded.trays![0].outings, 1)
  assert.equal(current(until(upgraded, 35)).wait, '')
  assert.deepEqual(await decodeGarden(await encodeGarden(upgraded)), upgraded)
})
