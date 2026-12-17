import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createGarden, type Bed, type Garden } from '../src/core/index.ts'
import { decompose, nutrientPools } from '../src/core/nutrients.ts'
import { decodeGarden, encodeGarden } from '../src/storage/codec.ts'
import { act, days, bedId, mature } from './flowering.ts'

function plot(current = true) {
  let g = createGarden({
    name: 'Soil life',
    worldId: 'soil-life',
    region: 'orlando',
    soil: 'loam',
    layout: 'plots',
    seedbeds: true,
    seasonal: true,
    living: true,
    memory: true,
    ecology: true,
    flowers: true,
    ...(current ? { lifelike: true } : {}),
  })
  g = act(g, { type: 'build', kind: 'native', x: 0, y: 0, rotated: false }, bedId)
  return g
}
const soil = (g: Garden, care: 'till' | 'compost' | 'mulch') => act(g, { type: 'soil', bedId, care })
const life = (g: Garden) => g.beds[0].life!

// Include all destinations for each mineral. Amendments must not be
// counted again when the organic index moves.
function balances(b: Bed) {
  return nutrientPools(b).map(
    ([pool, key]) =>
      pool.available +
      pool.tops +
      pool.roots +
      pool.exported +
      (pool.compost ?? 0) -
      pool.added +
      b.plants!.reduce((sum, p) => sum + (p[key] ?? 0), 0),
  )
}

test('only new seasons initialize soil life, never retroactively in an old sample', async () => {
  let g = plot(false)
  assert.equal(life(g), undefined)
  for (let i = 0; i < 2; i++) g = act(g, { type: 'purchase', item: 'kit' })
  g = act(days(g, 1), { type: 'sample', bedId })
  const current = act(g, { type: 'lifelike' })
  assert.deepEqual(life(current), life(plot()))
  assert.equal(current.samples![0].life, undefined)
  const next = act(days(current, 2), { type: 'sample', bedId })
  assert.deepEqual(next.samples![1].life, life(next))
  assert.notEqual(next.samples![1].life, life(next))
  const tilled = soil(next, 'till')
  assert.ok(life(tilled).activity < life(next).activity)
  const fed = soil(tilled, 'compost')
  assert.ok(life(fed).organic > life(next).organic)
  const mulched = days(soil(fed, 'mulch'), 30)
  assert.equal(mulched.beds[0].mulch, false)
  assert.ok(life(mulched).organic > life(fed).organic)
  assert.deepEqual(mulched.samples![1].life, life(next))
  assert.deepEqual(balances(mulched.beds[0]), balances(g.beds[0]))
  assert.deepEqual(await decodeGarden(await encodeGarden(mulched)), mulched)
})

test('cold, low activity and pH slow cycling while poor aeration and drought pause release', () => {
  const g = soil(plot(), 'compost')
  const b = g.beds[0]
  function trial(temperature = 70, ph = 6.6, activity = 60, moist = true, saturated = false) {
    const copy = structuredClone(b)
    copy.life = { ...b.life!, ph, activity }
    if (saturated) copy.wetDays = 3
    decompose(copy, g.day, moist, temperature)
    assert.deepEqual(balances(copy), balances(b))
    return { amount: copy.nutrition!.available - b.nutrition!.available, activity: copy.life.activity }
  }
  assert.equal(trial().amount, 3)
  for (const result of [trial(45), trial(70, 5.4), trial(70, 8), trial(70, 6.5, 12)])
    assert.equal(result.amount, 1.5)
  for (const saturated of [false, true]) {
    const result = trial(70, 6.6, 60, false, saturated)
    assert.equal(result.amount, 0)
    assert.ok(result.activity < 60)
  }
})

test('growing roots support activity and retained residues feed soil as they break down', () => {
  const g = act(act(mature(1, false, true), { type: 'flowers' }), { type: 'lifelike' })
  const clear = { type: 'clear' as const, bedId, plantingId: 'crop0' }
  const exported = act(g, { ...clear, roots: 'pull', tops: 'remove' })
  const retained = act(g, { ...clear, roots: 'cut', tops: 'leave' })
  function cycle(plot: Garden) {
    const b = structuredClone(plot.beds[0])
    b.life!.activity = 10
    for (let i = 0; i < 4; i++) decompose(b, plot.day + i, true, 72)
    assert.deepEqual(balances(b), balances(g.beds[0]))
    return b.life!
  }
  const empty = cycle(exported)
  assert.ok(cycle(g).activity > empty.activity)
  assert.ok(cycle(retained).organic > empty.organic)
})
