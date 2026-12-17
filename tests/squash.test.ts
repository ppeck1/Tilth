import test from 'node:test'
import assert from 'node:assert/strict'
import {
  advanceGarden,
  defaultStops,
  validateGarden,
  weather,
  visitors,
  type Garden,
} from '../src/core/index.ts'
import { act, days } from './flowering.ts'
import { bedId, trial, trialGarden } from './squash.ts'
import { gesture } from '../src/ui/stroke.ts'

const state = (g: Garden) => g.beds[0].squash
const skip = (g: Garden) => advanceGarden(g, 7, defaultStops, (day) => 'skip.' + day)

test('squash trial reserves an empty plot and ends without changes to inventory', () => {
  assert.throws(() => trial(trialGarden(false), 'start'))
  const before = act(trialGarden(), { type: 'claimSeeds' }, 'seeds')
  const plant = {
    type: 'plant',
    bedId,
    lotId: 'seeds',
    spot: { xIn: 12, yIn: 12, depthIn: 0.5 },
  } as const
  assert.throws(() => trial(act(before, plant), 'start'), /empty plot/)
  const bud = trial(before, 'start')
  assert.equal(state(before), undefined)
  assert.throws(() => trial(bud, 'start'), /empty plot/)
  assert.throws(() => trial(bud, 'brush'), /open flowers/)
  assert.throws(() => trial(bud, 'cut'), /tender/)
  assert.throws(() => act(bud, { type: 'soil', bedId, care: 'till' }), /trial/)
  assert.throws(() => act(bud, plant), /trial/)
  const bloom = skip(bud)
  assert.equal(bloom.reason?.kind, 'bloom')
  assert.equal(bloom.garden.day, bud.day + 1)
  const brushed = trial(bloom.garden, 'brush')
  assert.throws(() => trial(brushed, 'brush'), /open flowers/)
  assert.equal(state(bloom.garden)?.pollen, undefined)
  const ready = skip(brushed)
  assert.equal(ready.reason?.kind, 'harvest')
  assert.equal(ready.garden.day, brushed.day + 3)
  assert.equal(state(days(ready.garden, 2))?.stage, 'ready')
  assert.equal(state(days(ready.garden, 3))?.loss, 'overgrown')
  assert.equal(state(ready.garden)?.pollen, 'brush')
  const picked = trial(ready.garden, 'cut')
  assert.throws(() => trial(picked, 'cut'), /tender/)
  const after = trial(picked, 'finish')
  assert.equal(state(after), undefined)
  assert.equal(after.coins, before.coins)
  assert.deepEqual(after.lots, before.lots)
  assert.deepEqual(validateGarden(after), after)
  assert.doesNotThrow(() => act(after, plant))
})

test('bees share weather and mesh rules with the yard. Rain can cost a bloom but a brush can rescue it', () => {
  const g = trialGarden()
  const open = days(trial(g, 'start'), 1)
  assert.ok(visitors(open).bees)
  assert.equal(state(days(open, 1))?.pollen, 'bees')
  const rainyDay = Array.from({ length: 100 }, (_, i) => i + 2).find((day) => weather(g, day).rain >= 10)!
  assert.ok(rainyDay)
  const rainy = days(trial(days(g, rainyDay - 2), 'start'), 1)
  assert.equal(visitors(rainy).bees, 0)
  assert.equal(skip(rainy).garden.day, rainy.day)
  assert.equal(skip(rainy).reason?.kind, 'loss')
  assert.equal(state(days(rainy, 1))?.loss, 'missed')
  const set = days(trial(rainy, 'brush'), 1)
  assert.equal(state(set)?.stage, 'set')
  assert.equal(state(set)?.pollen, 'brush')
  assert.equal(state(days(set, 7))?.loss, 'overgrown')
  assert.deepEqual(validateGarden(set), set)
  const purchased = act(g, { type: 'purchase', item: 'mesh' })
  const netted = act(days(trial(purchased, 'start'), 1), {
    type: 'equip',
    bedId,
    item: 'mesh',
    install: true,
  })
  assert.equal(visitors(netted).bees, 0)
  assert.throws(() => trial(netted, 'brush'), /mesh/)
  assert.equal(state(days(netted, 1))?.loss, 'missed')
})
test('brush must start at the anther and release on the stigma', () => {
  const from = { id: 'anther', x: 20, y: 30, r: 8 },
    to = { id: 'stigma', x: 120, y: 30, r: 8 }
  const right = gesture('brush', [from, to], from)
  right.move(from)
  assert.equal(right.hits.size, 0)
  right.move(to)
  assert.ok(right.hits.has(to.id))
  right.move({ x: 150, y: 30 })
  assert.equal(right.hits.size, 0)
  const wrong = gesture('brush', [from, to], to)
  wrong.move(from)
  assert.equal(wrong.hits.size, 0)
})
