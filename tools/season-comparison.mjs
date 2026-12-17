// Controlled garden comparisons, never observed emergence or yield data.
// Shared IDs give each pair identical plants and storms until the intervention.
import assert from 'node:assert/strict'
import { createGarden, weather, spent, canPrune, validateGarden } from '../src/core/index.ts'
import { clusterCounts } from '../src/core/trusses.ts'
import { act, days, bedId } from '../tests/flowering.ts'

function start(region, worldId) {
  const g = createGarden({
    name: 'Season check',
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
  })
  return act(g, { type: 'build', x: 0, y: 0, rotated: false, kind: 'native' }, bedId)
}
function sow(g, depthIn, assisted = true) {
  g = act(g, { type: 'claimSeeds' }, 'packet')
  for (let i = 0; i < 4; i++)
    g = act(g, {
      type: 'plant',
      bedId,
      lotId: 'packet',
      count: 3,
      spot: { xIn: 6 + i * 6, yIn: 12, depthIn },
    })
  if (assisted) g = act(g, { type: 'routine', bedId, routine: { mode: 'assisted' } })
  g = days(g, 21)
  return g.journal.filter((e) => e.milestone === 'emergence').length
}
function tomato(base, cut) {
  let g = act(base, { type: 'order', productId: 'italian-roma-bush-start', quantity: 1 }, 'start')
  g = act(
    days(g, 1),
    { type: 'plant', bedId, lotId: 'start', spot: { xIn: 12, yIn: 12, depthIn: 1 } },
    'roma',
  )
  g = act(g, { type: 'routine', bedId, routine: { mode: 'assisted' } })
  let total = 0
  for (let i = 0; i < 145; i++) {
    const p = g.beds[0].plants[0]
    if (!p || spent(p)) break
    if (cut && p.upper && canPrune(p))
      g = act(g, { type: 'snipShoots', bedId, plantingId: p.id, shoots: ['upper'], root: false })
    if (p.stage === 'ready') {
      total += clusterCounts(p)[p.picks]
      g = act(g, { type: 'harvest', bedId, plantingId: p.id })
    }
    g = days(g, 1)
  }
  validateGarden(g)
  return total
}
for (const region of ['columbus', 'orlando']) {
  const rain = [],
    n = 16
  let standard = 0,
    unattended = 0,
    deep = 0,
    uncut = 0,
    pruned = 0
  for (let i = 0; i < n; i++) {
    const g = start(region, 'trials.' + i)
    rain.push(Array.from({ length: 365 }, (_, j) => weather(g, j + 1).rain).reduce((s, v) => s + v, 0))
    unattended += sow(g, 0.5, false)
    standard += sow(g, 0.5)
    deep += sow(g, 2)
    const spring = region === 'columbus' ? days(g, 60) : g
    uncut += tomato(spring, false)
    pruned += tomato(spring, true)
  }
  assert.equal(new Set(rain).size > 1, true)
  assert.ok(standard > deep)
  assert.ok(uncut >= pruned)
  console.log({
    region,
    n,
    annualRainMm: [Math.min(...rain), Math.max(...rain)],
    seedsPerArm: n * 12,
    standard,
    unattended,
    deep,
    uncut,
    pruned,
  })
}
