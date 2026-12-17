import test from 'node:test'
import assert from 'node:assert/strict'
import {
  advanceGarden,
  attentionLimit,
  createGarden,
  defaultStops,
  pauseBefore,
  spent,
  validateGarden,
  weather,
  type Garden,
  type StopKey,
} from '../src/core/index.ts'
import { journalText, plantUpdate } from '../src/ui/observations.ts'
import { deficiency, nutrientPools } from '../src/core/nutrients.ts'
import { act, bedId, days } from './flowering.ts'

const travel = (g: Garden, n = 90, stops: StopKey[] = defaultStops) =>
  advanceGarden(g, n, stops, (d) => 'day.' + d)
const crop = (g: Garden) => g.beds[0].plants![0]

function garden(worldId = 'audit', longevity = true, region: 'columbus' | 'orlando' = 'orlando') {
  const g = createGarden({
    worldId,
    name: 'Time checks',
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
    ...(longevity ? { longevity: true } : {}),
  })
  return act(act(g, { type: 'build', kind: 'native', x: 0, y: 0, rotated: false }, bedId), {
    type: 'routine',
    bedId,
    routine: { mode: 'assisted' },
  })
}

function radish(g: Garden, depthIn = 0.5) {
  const lotId = 'seeds1'
  return act(
    act(g, { type: 'claimSeeds' }, lotId),
    { type: 'plant', bedId, lotId, spot: { xIn: 5, yIn: 12, depthIn } },
    's0',
  )
}

test('failed seeds resolve overnight, report once and leave a fresh sowing opportunity', () => {
  for (const g of [radish(garden('audit7')), radish(garden(), 4)]) {
    const step = travel(g, 30, ['emergence'])
    assert.equal(step.reason?.kind, 'progress')
    assert.match(step.reason!.label, /failed to emerge/)
    assert.equal(crop(step.garden), undefined)
    assert.equal(travel(step.garden, 7).garden.day, step.garden.day + 7)
    const event = step.garden.journal.findLast((e) => e.type === 'loss')!
    const seen = journalText(step.garden, event)
    assert.match(seen, /failed to emerge/)
    assert.doesNotMatch(seen, /dud|germination|reserves|mm/)
    assert.deepEqual(validateGarden(step.garden), step.garden)
    assert.equal(travel(g, 30, []).garden.day, g.day + 30)
  }
})

test('a Roma bloom and a failed set are separate stops in the original no-fruit audit case', () => {
  let g = days(garden('unpollinated5', false), 238)
  g = days(act(g, { type: 'order', productId: 'italian-roma-bush-start', quantity: 1 }, 'roma'), 1)
  g = act(g, { type: 'plant', bedId, lotId: 'roma', spot: { xIn: 12, yIn: 12, depthIn: 1 } }, 't')
  const bloom = travel(g, 365, ['bloom', 'harvest'])
  assert.equal(bloom.reason?.kind, 'bloom')
  const finished = travel(bloom.garden, 365, ['bloom', 'harvest'])
  assert.match(finished.reason!.label, /without setting fruit/)
  assert.ok(spent(crop(finished.garden)))
  assert.equal(travel(finished.garden, 7).garden.day, finished.garden.day + 7)
  validateGarden(finished.garden)
})

test('a lone seed radish shows open flowers then a partner reminder, with no zero-day repeat', () => {
  const harvest = travel(radish(garden()), 60, ['harvest'])
  const reserved = act(harvest.garden, { type: 'reserveSeed', bedId, plantingId: 's0' })
  const bloom = travel(reserved, 90, ['bloom'])
  assert.match(bloom.reason!.label, /another flowering radish/)
  const pause = travel(bloom.garden, 90, ['harvest'])
  assert.equal(pause.garden.day, bloom.garden.day + 7)
  assert.match(pause.reason!.label, /another flowering radish/)
  assert.match(plantUpdate(pause.garden, crop(pause.garden)), /another flowering radish/)
  assert.ok(pause.garden.journal.some((e) => journalText(pause.garden, e).includes('No new pods')))
  assert.equal(travel(pause.garden, 3).garden.day, pause.garden.day + 3)
  validateGarden(pause.garden)
})

test('a squash freeze warns before damage and deliberate single nights remain possible', () => {
  const start = days(garden('audit', false, 'columbus'), 1)
  assert.ok(weather(start, start.day).low <= 32)
  const bud = act(start, { type: 'squash', bedId, step: 'start' })
  assert.match(pauseBefore(bud, [])!.label, /freeze.*squash/)
  assert.equal(travel(bud, 7, []).garden, bud)
  assert.equal(travel(bud, 1).garden.beds[0].squash?.loss, 'frost')
})

test('Until needed checks active plots monthly while the date picker can still travel farther', () => {
  const g = garden()
  assert.equal(attentionLimit(g), 365)
  assert.equal(attentionLimit(radish(g)), 30)
  assert.equal(travel(g, 365, []).garden.day, g.day + 365)
})

test('partial uptake respects remaining stocks, shows pale growth, then recovers with replenishment', () => {
  // Exclude aphids so they cannot reduce root quality before the shortage.
  const ordered = act(radish(garden()), { type: 'purchase', item: 'mesh' })
  const starting = act(days(ordered, 1), { type: 'equip', bedId, item: 'mesh', install: true })
  // Synthetic depleted pools isolate the allocation rule from how many
  // seasons it would take a player to draw down this much fertility.
  const b = starting.beds[0]
  b.phosphorus!.available = 0.25
  b.potassium!.available = 0
  const slow = travel(starting, 60, ['harvest'])
  assert.equal(slow.reason?.kind, 'progress')
  assert.match(slow.reason!.label, /pale/)
  const plant = crop(slow.garden)
  assert.equal(plant.progress, 10)
  assert.deepEqual([plant.heldN, plant.heldP, plant.heldK], [1, 0.25, 0])
  assert.equal(slow.garden.beds[0].phosphorus!.available, 0)
  assert.equal(plant.stressDays, 3)
  const observed = plantUpdate(slow.garden, plant)
  assert.match(observed, /soil test/)
  assert.doesNotMatch(observed, /\d|nitrogen|potassium|phosphorus/i)
  const log = slow.garden.journal.find((e) => e.type === 'progress')!
  assert.ok(journalText(slow.garden, log).includes(observed))
  const fed = act(slow.garden, { type: 'soil', bedId, care: 'compost' })
  const recovered = days(fed, 7)
  assert.equal(crop(recovered).stressDays, undefined)
  assert.ok(recovered.journal.some((e) => e.text.includes('greener again')))

  const continued = travel(slow.garden, 60, ['harvest'])
  assert.equal(continued.reason?.kind, 'harvest')
  assert.ok(deficiency(crop(continued.garden)))
  assert.match(crop(continued.garden).quality!, /small/)
  assert.ok(
    continued.garden.journal.some((e) => e.type === 'progress' && e.text.includes('root stayed small')),
  )
  const bed = continued.garden.beds[0]
  for (const [i, [pool, key]] of nutrientPools(bed).entries()) {
    const final = [pool.available, pool.exported, pool.roots, pool.tops, crop(continued.garden)[key] ?? 0]
    assert.ok(final.every((n) => n >= 0))
    assert.equal(
      final.reduce((a, b) => a + b, 0),
      [120, 0.25, 0][i],
    )
  }
})
