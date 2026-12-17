import assert from 'node:assert/strict'
import test from 'node:test'
import { JULY_2024, simulateJuly, type RainInches } from '../src/experiments/rain.ts'

function near(value: number, target: number) {
  assert.ok(Math.abs(value - target) < 1e-6, `Expected ${target}, got ${value}`)
}

test('the July exercise reproduces both station totals and six shortfall counts', () => {
  for (const [station, inches, expected] of [
    ['KCMH', 1.83, [21, 2, 0]],
    ['KMCO', 4.79, [9, 2, 0]],
  ] as const) {
    const results = [0, 50, 100].map((capacity) => simulateJuly(JULY_2024[station], capacity))
    assert.deepEqual(
      results.map((run) => run.shortDays),
      expected,
    )
    near(results[0].totalRainMm, inches * 25.4)
  }
})

test('spreading rain evenly hides the Orlando deficit and changes the Columbus ranking', () => {
  const columbus = simulateJuly(JULY_2024.KCMH, 0)
  const even = simulateJuly(JULY_2024.KCMH, 0, 'even')
  assert.equal(even.shortDays, 25)
  assert.equal(columbus.totalUnmetMm.toFixed(1), '52.8')
  assert.equal(even.totalUnmetMm.toFixed(1), '48.0')
  assert.equal(simulateJuly(JULY_2024.KMCO, 0, 'even').shortDays, 0)
})

test('daily bed and barrel balances close independently, including spill and bypass', () => {
  for (const station of Object.values(JULY_2024)) {
    for (const capacity of [0, 50, 100]) {
      for (const timing of ['reported', 'even'] as const) {
        let bed = 14
        let tank = 0
        for (const day of simulateJuly(station, capacity, timing).days) {
          near(bed + day.rainMm + day.drawnL / 3, day.bedMm + day.drainageMm + day.usedMm)
          near(tank + day.rainMm * 10 * 0.8, day.storedL + day.spilledL + day.drawnL)
          near(day.usedMm + day.unmetMm, 3.5)
          assert.ok(day.bedMm >= 0 && day.bedMm <= 20)
          assert.ok(day.storedL >= 0 && day.storedL <= capacity)
          if (capacity === 0) assert.equal(day.drawnL, 0)
          bed = day.bedMm
          tank = day.storedL
        }
      }
    }
  }
})

test('traces retain identity, missing data fails and one inch supplies 25.4 litres per square metre', () => {
  const { days } = simulateJuly(JULY_2024.KMCO, 0)
  assert.deepEqual(
    days.filter((d) => d.observation === 'T').map((d) => d.day),
    [23, 24, 26],
  )
  assert.equal(days[22].rainMm, 0)
  near(days[7].rainMm, 1.85 * 25.4)
  const inches = Array<RainInches>(31).fill(1)
  near(simulateJuly(inches, 0).days[0].rainMm, 25.4)
  assert.throws(() => simulateJuly(inches.slice(1), 0))
  assert.throws(() => simulateJuly(inches, -1))
  for (const invalid of [NaN, Infinity, -1, null, undefined]) {
    inches[0] = invalid as number
    assert.throws(() => simulateJuly(inches, 0), /July 1/)
  }
})
