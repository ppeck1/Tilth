import assert from 'node:assert/strict'
import test from 'node:test'
import { createGarden, forecast, validateGarden, weather, type Region } from '../src/core/index.ts'
import { initialPlant } from '../src/core/placement.ts'
import { buds, clusterCounts, flowerDay } from '../src/core/trusses.ts'
import { act, bedId, days } from './flowering.ts'

function garden(worldId: string, region: Region, original = false) {
  return createGarden({
    name: 'Thermal spells',
    worldId,
    region,
    soil: 'loam',
    layout: 'plots',
    seedbeds: true,
    seasonal: true,
    living: true,
    memory: true,
    ecology: true,
    flowers: true,
    lifelike: true,
    ...(original ? {} : { longevity: true as const }),
  })
}

test('regional weather varies by world, preserves rain and starts after an upgrade', () => {
  for (const region of ['columbus', 'orlando'] as const) {
    const old = days(garden('yard', region, true), 30)
    const next = act(old, { type: 'longevity' })
    const fresh = garden('yard', region)
    for (let day = 1; day <= 365; day++) {
      assert.deepEqual(weather(next, day), weather(day <= old.day ? old : fresh, day))
      assert.equal(weather(fresh, day).rain, weather(old, day).rain)
    }
    const highs = (world: typeof fresh) => forecast(world).map((f) => f.high)
    assert.notDeepEqual(highs(fresh), highs(garden('other', region)))
    const saved = days(next, 3)
    assert.deepEqual(forecast(saved).slice(0, 4), forecast(next).slice(3))
    assert.deepEqual(validateGarden(saved), saved)
  }
})

test('the two pilot distributions stay near station normals over thirty independent years', () => {
  // Broad drift checks against 1991–2020 airport normals, not forecast accuracy.
  for (const region of ['columbus', 'orlando'] as const) {
    let highs = 0,
      lows = 0,
      hot = 0,
      frozen = 0
    for (let i = 0; i < 30; i++) {
      const g = garden('bench-' + i, region)
      for (let day = 1; day <= 365; day++) {
        const { high, low } = weather(g, day)
        assert.ok(high > low)
        highs += high
        lows += low
        hot += Number(high >= 90)
        frozen += Number(low <= 32)
      }
    }
    const ohio = region === 'columbus'
    assert.ok(Math.abs(highs / (30 * 365) - (ohio ? 63 : 83.2)) < 1)
    assert.ok(Math.abs(lows / (30 * 365) - (ohio ? 43.9 : 62.7)) < 1)
    assert.ok(Math.abs(hot / 30 - (ohio ? 20.7 : 110)) < (ohio ? 5 : 12))
    assert.ok(Math.abs(frozen / 30 - (ohio ? 103.2 : 1.6)) < (ohio ? 10 : 1.5))
  }
})

test('sustained warm and cold nights reduce Roma set more than isolated events', () => {
  // Every scenario gets the same plants and bee visits.
  function fruit(lows: number[], high = 83, deficient = false) {
    let count = 0
    for (let i = 0; i < 100; i++) {
      const p = initialPlant(
        'italian-roma-bush-start',
        'roma',
        'start',
        1,
        { xIn: 12, yIn: 12, depthIn: 1 },
        true,
      )
      p.trusses = buds('flower-' + i)
      if (deficient) p.stressDays = 6
      lows.forEach((low, day) => flowerDay(p, true, high, low, day === lows.length - 1, true))
      count += clusterCounts(p).reduce((sum, n) => sum + n, 0)
    }
    return count
  }
  const ideal = Array(7).fill(64)
  for (const temp of [73, 50]) {
    const isolated = fruit([temp, 64, temp, 64, temp, 64, temp])
    const sustained = fruit([temp, temp, temp, temp, 64, 64, 64])
    assert.ok(fruit(ideal) > isolated)
    assert.ok(isolated > sustained)
  }
  assert.ok(fruit(ideal, 83, true) < fruit(ideal))
  assert.ok(fruit(ideal, 94) < fruit(ideal))
  assert.ok(fruit(Array(7).fill(77), 94) < fruit(ideal, 94))
})

test('a June transplant records the actual July bloom nights and replays them', () => {
  let g = days(garden('july', 'orlando'), 80)
  g = act(g, { type: 'build', kind: 'native', x: 0, y: 0, rotated: false }, bedId)
  g = act(g, { type: 'order', productId: 'italian-roma-bush-start', quantity: 1 }, 'lot')
  g = act(
    days(g, 1),
    { type: 'plant', bedId, lotId: 'lot', spot: { xIn: 12, yIn: 12, depthIn: 1 } },
    'roma',
  )
  g = act(g, { type: 'routine', bedId, routine: { mode: 'assisted' } })
  const mature = days(g, 50)
  const t = mature.beds[0].plants![0].trusses!
  const note = mature.journal.find((e) => e.plantingId === 'roma' && e.text.includes('bloom days'))!
  const nights = Array.from({ length: t.days }, (_, i) => weather(mature, note.day - i - 1).low)
  assert.ok(t.warmNights)
  assert.equal(t.warmNights, nights.filter((low) => low > 70).length)
  assert.match(note.text, /Nights above 70°F/)
  assert.equal(g.beds[0].plants![0].trusses!.days, 0)
  assert.deepEqual(validateGarden(mature), mature)
})
