import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createGarden, tonight, type Bed, type Garden, type Soil } from '../src/core/index.ts'
import { initializeReserves } from '../src/core/soilReserve.ts'
import { decompose, nutrientPools, outstanding, mineralBudget } from '../src/core/nutrients.ts'
import { applyBalance, allocateMinerals, type Minerals } from '../src/core/plantNutrition.ts'
import { act, days, bedId } from './flowering.ts'

function garden(soil: Soil = 'loam', kind: 'native' | 'raised' = 'native') {
  let g = createGarden({
    name: 'Soil resilience',
    worldId: 'reserve-trial',
    region: 'orlando',
    soil,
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
  g = act(g, { type: 'build', kind, x: 0, y: 0, rotated: false }, bedId)
  g = act(g, { type: 'claimSeeds' }, 'packet')
  g = act(g, { type: 'routine', bedId, routine: { mode: 'assisted' } })
  g = act(g, { type: 'purchase', item: 'balanced' })
  return act(
    g,
    { type: 'plant', bedId, lotId: 'packet', spot: { xIn: 20, yIn: 12, depthIn: 0.5 } },
    'root',
  )
}
const first = (g: Garden) => g.beds[0].plants![0]
const balances = (b: Bed) =>
  nutrientPools(b).map(
    ([r, k]) =>
      r.available +
      r.reserve! +
      r.roots +
      r.tops +
      r.exported +
      (r.compost ?? 0) +
      b.plants!.reduce((s, p) => s + (p[k] ?? 0), 0) -
      r.added,
  )
function depleted(b: Bed, available: Minerals = [0, 0, 0]) {
  for (const [i, [ledger]] of nutrientPools(b).entries()) {
    ledger.exported += ledger.available - available[i]
    ledger.available = available[i]
  }
}
test('finite reserves respond to texture, cold, aeration and disturbance without adding material', () => {
  const g = garden(),
    b = g.beds[0]
  const initial = balances(b)
  assert.ok(garden('clay').beds[0].potassium!.reserve! > garden('sand').beds[0].potassium!.reserve!)
  assert.ok(garden('loam', 'raised').beds[0].nutrition!.initialReserve! > 0)
  depleted(b)
  for (let day = 1; day <= 50; day++) decompose(b, day, day % 2 === 0, day % 2 === 0 ? 30 : 75)
  for (const [r] of nutrientPools(b)) assert.equal(r.available, 0)
  b.life!.activity = 80
  b.life!.ph = 6.7
  const tilled = structuredClone(b)
  tilled.nutrition!.recoveryUntil = 70
  for (let day = 51; day <= 60; day++) for (const plot of [b, tilled]) decompose(plot, day, true, 70)
  assert.ok(b.nutrition!.available > tilled.nutrition!.available)
  assert.equal(b.potassium!.available, tilled.potassium!.available)
  assert.deepEqual(balances(b), initial)
  for (let day = 61; day <= 1300; day++) decompose(b, day, true, 70)
  for (const [r] of nutrientPools(b)) {
    assert.equal(r.reserve, 0)
    assert.equal(r.available, r.initialReserve)
    assert.equal(r.added, 0)
  }
  initializeReserves(g, b)
  assert.deepEqual(balances(b), initial)
  assert.equal(b.potassium!.reserve, 0)
})
test('a reserve is not an annual bonus and remains separate from residues and compost', () => {
  let g = garden()
  const initial = balances(g.beds[0])
  g = act(g, { type: 'soil', care: 'compost', bedId })
  for (let i = 0; i < 380; i++) {
    g = days(g, 1)
    assert.deepEqual(balances(g.beds[0]), initial)
  }
  for (const [r] of nutrientPools(g.beds[0])) assert.equal(r.reserve, r.initialReserve)
})
test('fractional uptake is charged exactly and older gaps can be paid only once', () => {
  const b = garden().beds[0],
    p = b.plants![0]
  p.progress = 9
  p.nutrientLag = 2
  depleted(b, [1, 0.25, 12])
  const before = structuredClone(b)
  const partial = mineralBudget(b, 1, true, true)(p, 1)!
  assert.deepEqual(b, before)
  assert.equal(partial.phosphorus, 0.25)
  assert.equal(partial.nitrogen, 1)
  applyBalance(p, partial.balance!)
  assert.deepEqual(p.gaps, [0, 0.75, 0])
  const old = outstanding(p)
  p.progress++
  b.phosphorus!.available = 1
  const available = mineralBudget(b, 2, true, true)
  const a = available(p, 0)!
  applyBalance(p, a.balance!)
  assert.ok(outstanding(p) < old)
  assert.equal(a.phosphorus, 0.5)
  const c = available(p, 0)!
  applyBalance(p, c.balance!)
  assert.equal(c.phosphorus, 0.25)
  assert.equal(outstanding(p), 0)
  assert.equal(available(p, 0)!.phosphorus, 0)
  assert.equal(p.peakLimitation, old)
})
test('tiny P or K traces do not switch an entire depleted row from loss to success', () => {
  const p = first(garden())
  p.vigor = 0.42
  p.nutrientLag = 2
  p.gaps = [0, 1, 1]
  for (const available of [
    [1, 0, 0],
    [1, 0.001, 0],
    [1, 0, 0.001],
  ] as Minerals[]) {
    const budget = allocateMinerals(p, available, [1, 0, 1], [3, 1, 2])
    assert.ok(budget.critical)
    assert.equal(budget.balance, undefined)
    assert.equal(budget.nitrogen + budget.phosphorus + budget.potassium, 0)
  }
  assert.ok(!allocateMinerals(p, [1, 1, 2], [1, 0, 1], [3, 1, 2]).critical)
})
test('nightly previews cannot release reserves, remove supply or fill gaps in advance', () => {
  let g = garden()
  const initial = balances(g.beds[0])
  depleted(g.beds[0])
  // This long-worked bed has already used the slower stock too.
  for (const [r] of nutrientPools(g.beds[0])) {
    r.exported += r.reserve!
    r.reserve = 0
  }
  for (let i = 0; i < 60 && !first(g)?.exhaustionDays; i++) {
    const copy = structuredClone(g)
    tonight(g, g.beds[0])
    tonight(g, g.beds[0])
    assert.deepEqual(copy, g)
    g = days(g, 1)
    assert.deepEqual(balances(g.beds[0]), initial)
  }
  assert.equal(first(g)?.exhaustionDays, 1)
  const lost = days(g, 14)
  assert.ok(lost.journal.some((e) => e.fieldLoss === 'exhaustion'))
  const amended = days(act(g, { type: 'applyProduct', bedId, item: 'balanced' }), 4)
  assert.ok(first(amended))
  assert.ok(!first(amended).exhaustionDays)
  assert.ok(outstanding(first(amended)) < outstanding(first(g)))
  assert.deepEqual(balances(lost.beds[0]), initial)
  assert.deepEqual(balances(amended.beds[0]), initial)
})
