import assert from 'node:assert/strict'
import test from 'node:test'
import {
  createGarden,
  developmentalStage,
  findPlant,
  openHeads,
  seedbedTemperature,
  spacingFor,
  stageName,
  tonight,
  validateGarden,
  type Garden,
  type Region,
} from '../src/core/index.ts'
import { act, bedId, days } from './flowering.ts'

const productId = 'garden-zinnia-seed'
const lotId = 'packet'
const plantingId = 'zinnia'
const plant = (g: Garden) => findPlant(g.beds[0], plantingId)
function sow(region: Region, count = 1, wait = 1) {
  let g = createGarden({
    worldId: 'flowers',
    name: 'Petals',
    region,
    soil: 'loam',
    layout: 'plots',
    seedbeds: true,
    seasonal: true,
    living: true,
    memory: true,
    ecology: true,
    flowers: true,
  })
  g = act(g, { type: 'build', kind: 'native', x: 0, y: 0, rotated: false }, bedId)
  g = act(g, { type: 'order', productId, quantity: 1 }, lotId)
  g = days(g, wait)
  const spot = { xIn: 12, yIn: 12, depthIn: spacingFor(productId).depthIn }
  g = act(g, { type: 'plant', bedId, lotId, count, spot }, plantingId)
  return act(g, { type: 'routine', bedId, routine: { mode: 'assisted' } })
}

test('three direct-sown zinnias thin to one plant and bloom on the 60th suitable day', () => {
  let g = sow('orlando', 3)
  assert.equal(g.lots[0].remaining, 5)
  assert.equal(plant(g).depthIn, 0.25)
  assert.equal(spacingFor(productId).spacingIn, 12)
  assert.throws(() => act(g, { type: 'startTray', lotId }), /Roma seed/)
  const stages = new Map<number, string>()
  for (; g.day < 100 && plant(g).stage !== 'ready'; g = days(g, 1)) {
    const p = plant(g)
    stages.set(p.progress, developmentalStage(p))
    assert.equal(openHeads(p), 0)
    if (p.progress === 7 && g.beds[0].plants!.length > 1) {
      assert.equal(g.beds[0].plants!.length, 3)
      g = act(g, { type: 'thin', bedId, plantingId })
      assert.equal(g.beds[0].plants!.length, 1)
    }
  }
  assert.deepEqual(
    [...new Set(stages.values())],
    ['sown', 'germinated', 'sprout', 'true-leaves', 'vegetative', 'buds'],
  )
  assert.equal(stages.get(49), 'vegetative')
  assert.equal(stages.get(50), 'buds')
  const p = plant(g)
  assert.equal(p.progress, 60)
  assert.equal(p.readyDay, g.day)
  assert.equal(openHeads(p), 1)
  assert.equal(stageName(p), 'Flowering')
  assert.deepEqual([p.heldN, p.heldP, p.heldK], [6, 3, 5])
  assert.equal(p.quality, undefined)
  assert.equal(p.colony, undefined)
  assert.throws(() => act(g, { type: 'harvest', bedId, plantingId }), /zinnia head/)
  assert.deepEqual(validateGarden(g), g)
})

test('the first flowering receipt waits for an open head through both dry and soggy days', () => {
  // These two sowing dates place growth day 60 in different weather.
  for (const wait of [6, 10]) {
    let g = sow('orlando', 1, wait)
    while (g.day < 130 && plant(g).progress < 59) g = days(g, 1)
    g = act(g, { type: 'routine', bedId, routine: { mode: 'manual' } })
    const row = tonight(g, g.beds[0])[0]
    assert.ok(wait === 6 ? row.dry && row.received > 0 : row.soggy)
    g = days(g, 1)
    assert.equal(plant(g).progress, 59)
    assert.equal(plant(g).readyDay, undefined)
    assert.equal(openHeads(plant(g)), 0)
    g = act(g, { type: 'routine', bedId, routine: { mode: 'assisted' } })
    while (g.day < 150 && !plant(g).readyDay) g = days(g, 1)
    assert.equal(openHeads(plant(g)), 1)
    assert.equal(g.journal.find((e) => e.type === 'growth' && e.text.endsWith('Flowering.'))?.day, g.day)
  }
})

test('a cool seedbed delays emergence, dry roots pause heads and a freeze ends the plant', () => {
  let g = sow('columbus')
  assert.ok(seedbedTemperature(g, g.beds[0], 0.25) < 70)
  assert.match(tonight(g, g.beds[0])[0].reason, /Waiting for 70°F/)
  g = days(g, 30)
  assert.equal(plant(g).progress, 0)
  while (g.day < 190 && !plant(g).readyDay) g = days(g, 1)
  assert.equal(openHeads(plant(g)), 1)
  g = act(g, { type: 'routine', bedId, routine: { mode: 'manual' } })
  let paused = false
  while (g.day < 320 && g.beds[0].plants!.length) {
    const prior = plant(g)
    g = days(g, 1)
    const current = g.beds[0].plants![0]
    if (current?.stressed && openHeads(prior)) {
      assert.deepEqual(
        current.heads?.map((h) => h.days),
        prior.heads?.map((h) => h.days),
      )
      paused = true
    }
  }
  assert.equal(paused, true)
  assert.equal(g.beds[0].plants!.length, 0)
  assert.match(
    g.journal.find((e) => e.type === 'loss' && e.plantingId === plantingId)!.text,
    /Freeze loss/,
  )
  assert.deepEqual(validateGarden(g), g)
})
