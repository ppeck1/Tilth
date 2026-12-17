import test from 'node:test'
import assert from 'node:assert/strict'
import { createGarden, applyCommand, validateGarden } from '../src/core/engine.ts'
import { practiceGarden } from '../src/core/demo.ts'
import { seasonMemory } from '../src/core/seasonMemory.ts'
import { scatter, settleSeeds, recruit } from '../src/core/volunteers.ts'
import { advanceColonies, shootReading, treatColonies, sighting } from '../src/core/ecology.ts'
import type { Garden, GameAction } from '../src/core/types.ts'

function act(g: Garden, command: GameAction) {
  return applyCommand(g, { ...command, id: 'step-' + g.revision })
}
function days(g: Garden, n: number) {
  for (let i = 0; i < n; i++) g = act(g, { type: 'endDay' })
  return g
}
function prepared(latest = true) {
  let g = createGarden({
    worldId: 'garden-test',
    name: 'Kitchen garden',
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
    ...(latest ? { stewardship: true as const } : {}),
  })
  g = applyCommand(g, { type: 'build', id: 'radishes', kind: 'native', x: 0, y: 0, rotated: false })
  g = act(g, { type: 'purchase', item: 'kit' })
  return days(g, 1)
}
const bedId = 'radishes'
test('basic and lab samples stay sealed while a plot changes, validated by replay', () => {
  const start = prepared()
  const basic = act(start, { type: 'sample', bedId })
  const lab = act(start, { type: 'sample', bedId, lab: true })
  assert.equal(lab.coins, basic.coins - 12)
  assert.equal(lab.samples![0].dueDay, start.day + 4)
  assert.equal(basic.samples![0].dueDay, start.day + 2)
  assert.throws(() => act(lab, { type: 'sample', bedId, lab: true }), /Wait/)
  assert.throws(() => act({ ...start, coins: 0 }, { type: 'sample', bedId, lab: true }), /coins/)
  assert.throws(() => act(prepared(false), { type: 'sample', bedId, lab: true }), /Living Garden/)
  const delivered = days(act(lab, { type: 'soil', care: 'compost', bedId }), 4)
  assert.equal(delivered.samples![0].nutrition.available, 120)
  assert.equal(delivered.journal.filter((e) => e.type === 'report').length, 1)
  assert.deepEqual(validateGarden(delivered), delivered)
  const legacy = days(act(prepared(false), { type: 'sample', bedId }), 2)
  const upgraded = act(legacy, { type: 'stewardship' })
  assert.deepEqual(legacy.samples, upgraded.samples)
  assert.deepEqual(validateGarden(upgraded), upgraded)
})

test('only self-sown plants can be kept, once, and the decision survives replay', () => {
  const garden = practiceGarden()
  const v = garden.beds[5].plants!.find((p) => p.volunteer)!
  const keep = { type: 'welcome', bedId: garden.beds[5].id, plantingId: v.id } as const
  const g = act(garden, keep)
  assert.deepEqual(validateGarden(g), g)
  assert.ok(!v.welcomed)
  assert.throws(() => act(g, keep), /volunteer/)
  assert.throws(() => act(g, { ...keep, bedId: 'row', plantingId: 'row-18' }), /volunteer/)
  assert.equal(seasonMemory(g, 1)[1].current.kept, 1)
  assert.equal(seasonMemory(g, 1)[1].current.volunteers, 1)
})

test('matched seeds wait through dormancy, die under pressure or emerge with a known parent', () => {
  const garden = practiceGarden(),
    b = garden.beds[4],
    p = b.plants![0]
  p.seedStage = 'dry-pods'
  scatter(garden, b, p, () => {})
  const seed = b.fallen![0]
  assert.ok(seed.wakes! >= garden.day)
  assert.ok(seed.xIn > 0 && seed.xIn < b.width * 24)
  assert.ok(seed.yIn > 0 && seed.yIn < b.height * 24)
  seed.wakes = garden.day + 10
  seed.nights = 0
  settleSeeds(garden, () => {})
  assert.equal(seed.nights, 0)
  seed.wakes = garden.day
  seed.nights = 6
  seed.roll = 0.7
  seed.xIn = p.xIn + 1
  seed.yIn = p.yIn
  const open = structuredClone(garden)
  open.beds[4].plants = []
  recruit(open, () => {})
  const newPlant = open.beds[4].plants![0]
  assert.ok(newPlant.volunteer)
  assert.equal(open.lots.find((l) => l.id === newPlant.lotId)!.parentId, p.id)
  recruit(garden, () => {})
  assert.equal(b.plants!.length, 1)
  assert.equal(b.fallen, undefined)
})

test('resident larvae feed without adults and a contact treatment removes only the target brood', () => {
  const g = practiceGarden(),
    b = g.beds[0]
  const [a, c] = b.plants!
  b.mesh = true
  for (const p of [a, c]) p.colony = { aphids: 8, beetles: 0, pressure: 0, broodDay: 4 }
  assert.match(sighting(shootReading(g, a)!), /larva/)
  treatColonies(b, 'soap', [a.id])
  assert.equal(shootReading(g, a)!.larvae, undefined)
  assert.equal(shootReading(g, c)!.larvae, 1)
  const other = structuredClone(g)
  delete other.beds[0].plants![1].colony!.broodDay
  advanceColonies(g)
  advanceColonies(other)
  assert.equal(other.beds[0].plants![1].colony!.aphids - c.colony!.aphids, 5)
  treatColonies(b, 'pyrethroid', [])
  assert.equal(shootReading(g, c)!.larvae, undefined)
})

test('season comparisons use equal elapsed days and exclude earlier unweighed picks', () => {
  const g = practiceGarden()
  const p = g.beds[4].plants![0]
  const later = act(g, { type: 'harvest', bedId: 'roots', plantingId: p.id })
  const harvest = later.journal.at(-1)!
  const y1 = seasonMemory(later, 1)[1].current
  assert.equal(y1.picked, harvest.harvestGrams)
  assert.ok(y1.usable > 0 && y1.usable <= y1.picked)
  assert.equal(y1.weighed, 1)
  later.day += 364
  assert.equal(seasonMemory(later, 2)[1].previous.weighed, 0)
  later.day += 2
  assert.equal(seasonMemory(later, 2)[1].previous.weighed, 1)
})
