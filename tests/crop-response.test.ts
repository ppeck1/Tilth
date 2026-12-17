import assert from 'node:assert/strict'
import test from 'node:test'
import { createGarden, validateGarden } from '../src/core/index.ts'
import { initialPlant } from '../src/core/placement.ts'
import { buds, clusterCounts, flowerDay } from '../src/core/trusses.ts'
import { act, bedId, days } from './flowering.ts'

import { fillingFactor, potentialGrams, trackSizing } from '../src/core/cropResponse.ts'
import { grade } from '../src/core/harvest.ts'

function garden(worldId = 'july') {
  return createGarden({
    name: 'Crop trial',
    worldId,
    region: 'orlando',
    soil: 'loam',
    layout: 'plots',
    seedbeds: true,
    seasonal: true,
    living: true,
    memory: true,
    ecology: true,
    flowers: true,
    lifelike: true,
    longevity: true,
    stewardship: true,
    resilient: true,
  })
}
function plant(tomato: boolean) {
  return initialPlant(
    tomato ? 'italian-roma-bush-start' : 'cherry-belle-seed',
    'crop',
    'lot',
    1,
    { xIn: 12, yIn: 12, depthIn: tomato ? 1 : 0.5 },
    true,
  )
}
test('potential weights stay in their scenario intervals and center on the design targets', () => {
  for (const tomato of [false, true]) {
    const values = Array.from({ length: 3000 }, (_, i) => potentialGrams('site-' + i, 0, tomato))
    const mean = values.reduce((a, b) => a + b) / values.length
    assert.ok(Math.abs(mean - (tomato ? 120 : 15)) < (tomato ? 1 : 0.2), String(mean))
    assert.ok(Math.min(...values) >= (tomato ? 70 : 8))
    assert.ok(Math.max(...values) <= (tomato ? 170 : 22))
  }
})
test('only filling stress reduces size, with partial recovery from a nutrient gap and no reroll', () => {
  const g = garden()
  for (const tomato of [false, true]) {
    const p = plant(tomato)
    const weight = () => grade(g, p, 'plot').harvestGrams!
    const potential = weight()
    trackSizing(p, 95, true, false)
    assert.equal(fillingFactor(p), 1)
    p.progress = tomato ? 40 : 15
    for (let i = 0; i < 5; i++) trackSizing(p, 95, i % 2 === 0, i % 2 === 1)
    assert.equal(p.waterSetbacks, 5)
    assert.equal(p.hotFilling, 5)
    const stressed = weight()
    assert.ok(stressed < potential)
    p.peakLimitation = 0.45
    p.gaps = [1, 1, 1]
    const limited = weight()
    delete p.gaps
    const repaired = weight()
    assert.ok(limited < repaired && repaired < stressed, [limited, repaired, stressed].join('/'))
    g.day += 1
    assert.equal(weight(), repaired)
    assert.equal(grade(g, p, 'plot', true).harvestGrams, undefined)
  }
})
test('combined bloom heat does more harm than a single hot day or cool nights', () => {
  function set(lows: number[]) {
    let total = 0
    for (let i = 0; i < 180; i++) {
      const p = plant(true)
      p.trusses = buds('truss-' + i)
      lows.forEach((low, j) => flowerDay(p, true, 88, low, j === 6, true, true))
      total += clusterCounts(p).reduce((a, b) => a + b, 0)
    }
    return total
  }
  const intermittent = set([72, 65, 72, 65, 72, 65, 72])
  assert.ok(set(Array(7).fill(65)) > intermittent)
  assert.ok(intermittent > set([72, 72, 72, 72, 65, 65, 65]))
})
test('repeated summer heat slows color, gives one explanation and still allows a pick on replay', () => {
  let g = days(garden(), 80)
  g = act(g, { type: 'build', kind: 'native', x: 0, y: 0, rotated: false }, bedId)
  g = act(g, { type: 'order', productId: 'italian-roma-bush-start', quantity: 1 }, 'lot')
  g = act(
    days(g, 1),
    { type: 'plant', bedId, lotId: 'lot', spot: { xIn: 12, yIn: 12, depthIn: 1 } },
    'roma',
  )
  g = act(g, { type: 'routine', bedId, routine: { mode: 'assisted' } })

  for (let i = 0; i < 115 && g.beds[0].plants![0]?.stage !== 'ready'; i++) g = days(g, 1)
  const p = g.beds[0].plants![0]!
  assert.equal(p.stage, 'ready')
  assert.ok(p.colorPauses && p.colorPauses <= 14)
  assert.equal(g.journal.filter((e) => e.plantingId === 'roma' && e.text.includes('Red color')).length, 1)
  assert.deepEqual(validateGarden(g), g)
})
