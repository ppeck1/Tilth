import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createGarden, forecast, weather, validateGarden, spent } from '../src/core/index.ts'
import { act, bedId, days } from './flowering.ts'
import { packetAge, seedLife } from '../src/core/seedLife.ts'
import { flowerDay, buds, clusterCounts } from '../src/core/trusses.ts'
import { initialPlant } from '../src/core/placement.ts'
import { shower } from '../src/art/rain.ts'

function garden(worldId = 'showers', classic = false, region: 'orlando' | 'columbus' = 'orlando') {
  return act(
    createGarden({
      name: 'Rain',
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
      ...(classic ? {} : { lifelike: true as const }),
    }),
    { type: 'build', kind: 'native', x: 0, y: 0, rotated: false },
    bedId,
  )
}
const rain = (g: ReturnType<typeof garden>) =>
  Array.from({ length: 365 }, (_, i) => weather(g, i + 1).rain)
test('a dry seed can wait for rain before germination in a new garden', () => {
  const g = act(garden('trials.1', false, 'columbus'), { type: 'claimSeeds' }, 'packet')
  const planted = act(g, {
    type: 'plant',
    bedId,
    lotId: 'packet',
    spot: { xIn: 8, yIn: 8, depthIn: 0.5 },
  })
  assert.deepEqual(rain(g).slice(0, 4), [0, 0, 0, 31])
  const waited = days(planted, 3)
  assert.equal(waited.beds[0].plants![0].establishment, 'waiting')
  assert.equal(waited.beds[0].plants![0].stressed, 0)
  assert.equal(days(planted, 21).beds[0].plants![0].establishment, 'established')
})
test('a nonviable seed in the shed never produces a selectable start', () => {
  let g = act(garden(), { type: 'order', productId: 'italian-roma-bush-seed', quantity: 1 }, 'packet')
  g = days(g, 1)
  const lot = g.lots[0]
  // A synthetic long-aged packet isolates the biological edge case.
  lot.agedDays = 2000
  g = act(g, { type: 'startTray', lotId: lot.id, cell: 1 })
  assert.ok(g.trays![0].dormant)
  g = days(g, 7)
  assert.equal(g.trays!.length, 0)
  assert.ok(g.journal.some((e) => e.type === 'loss' && e.unknownGermination))
})
test('rain has local fronts, dry spells, and downpours, forecast survives replay and waits', () => {
  const g = garden()
  const sequence = rain(g)
  assert.notDeepEqual(sequence, rain(garden('different')))
  assert.ok(sequence.filter((mm) => mm > 0).length > 45)
  assert.ok(sequence.some((n, i) => n > 0 && sequence[i + 1] > 0))
  assert.ok(Math.max(...sequence) > 25)
  for (let offset = 1; offset <= 60; offset++)
    assert.notDeepEqual(sequence.slice(0, 100), sequence.slice(offset, offset + 100))
  assert.notDeepEqual(sequence.slice(0, 90), sequence.slice(90, 180))
  const saved = days(g, 2)
  assert.deepEqual(forecast(saved).slice(0, 5), forecast(g).slice(2))
  assert.deepEqual(rain(validateGarden(JSON.parse(JSON.stringify(saved)))), sequence)
  const old = days(garden('old', true), 19)
  assert.deepEqual(rain(old), rain(garden('different', true)))
  const copy = act(old, { type: 'lifelike' })
  assert.deepEqual(rain(copy).slice(0, 20), rain(old).slice(0, 20))
  assert.notDeepEqual(rain(copy), rain(old))
  assert.deepEqual(validateGarden(copy), copy)
  assert.throws(() => act(copy, { type: 'lifelike' }))
})
test('streaks change tracks on each fall and stay fixed under reduced motion', () => {
  const draw = (t: number, still = false) => {
    const drops: number[][] = []
    const ctx = {
      canvas: { width: 600, height: 300 },
      save() {},
      restore() {},
      resetTransform() {},
      fillRect(...p: number[]) {
        drops.push(p)
      },
    } as unknown as CanvasRenderingContext2D
    shower(ctx, t, 12, still)
    return drops
  }
  assert.deepEqual(draw(10, true), draw(5000, true))
  assert.notDeepEqual(draw(10), draw(5000))
  assert.ok(new Set(draw(5000).map((x) => x[0])).size > 40)
})
test('cool storage slows future age without rejuvenating old seed', () => {
  const g = days(act(garden(), { type: 'claimSeeds' }, 'packet'), 30)
  const aged = g.lots[0]
  const cool = days(act(g, { type: 'storeSeeds', lotId: 'packet' }), 90)
  const warmer = act(cool, { type: 'storeSeeds', lotId: 'packet' })
  assert.equal(packetAge(aged, g.day), 30)
  assert.equal(packetAge(cool.lots[0], cool.day), 75)
  assert.equal(packetAge(warmer.lots[0], warmer.day + 1), 76)
  assert.deepEqual(validateGarden(warmer), warmer)
  assert.throws(() => act(warmer, { type: 'storeSeeds', lotId: 'missing' }))
  const viable = (day: number) =>
    Array.from({ length: 80 }, (_, i) => seedLife({ ...g, day }, aged, i)).filter((r) => r.viable).length
  assert.ok(viable(1) > viable(800))
})
test('one packet has independent seeds, fixed across sowing order and action identities', () => {
  const g = act(garden(), { type: 'claimSeeds' }, 'packet')
  const plant = { type: 'plant' as const, bedId, lotId: 'packet', spot: { xIn: 8, yIn: 8, depthIn: 0.5 } }
  const a = act(g, { ...plant, count: 3 }, 'a')
  const b = act(g, { ...plant, count: 3 }, 'b')
  const c = act(g, plant, 'c')
  const vigor = a.beds[0].plants!.map((p) => p.vigor)
  assert.equal(new Set(vigor).size, 3)
  assert.deepEqual(
    vigor,
    b.beds[0].plants!.map((p) => p.vigor),
  )
  assert.equal(vigor[0], c.beds[0].plants![0].vigor)
  assert.deepEqual(validateGarden(a), a)
  const deep = act(act(g, { ...plant, spot: { ...plant.spot, depthIn: 4 } }), {
    type: 'routine',
    bedId,
    routine: { mode: 'assisted' },
  })
  assert.ok(deep.beds[0].plants![0].exhausted)
  assert.equal(days(deep, 1).beds[0].plants!.length, 1)
  const lost = days(deep, 14)
  assert.equal(lost.beds[0].plants!.length, 0)
  assert.match(lost.journal.find((e) => e.type === 'loss')!.text, /reserves/)
})
test('a week of weather and pollination shapes Roma set, with self-set possible under mesh', () => {
  const trial = (visited: boolean, hot: boolean) => {
    const p = initialPlant(
      'italian-roma-bush-start',
      'roma',
      'packet',
      1,
      { xIn: 12, yIn: 12, depthIn: 1 },
      true,
    )
    p.trusses = buds('canopy')
    for (let i = 1; i <= 7; i++) flowerDay(p, visited, hot ? 104 : 80, 63, i === 7)
    return p
  }
  const count = (p: ReturnType<typeof trial>) => clusterCounts(p).reduce((s, n) => s + n, 0)
  const covered = trial(false, false)
  const exposed = trial(true, false)
  const hot = trial(false, true)
  assert.ok(count(covered) > 0)
  assert.ok(count(exposed) > count(covered))
  assert.equal(count(hot), 0)
  assert.equal(spent(hot), true)
  assert.equal(exposed.trusses!.visits, 7)
})
test('a variable Roma goes from order to flowers to a real pick, preserving earlier snapshots', () => {
  let g = act(garden(), { type: 'order', productId: 'italian-roma-bush-start', quantity: 1 }, 'start')
  g = act(
    days(g, 1),
    { type: 'plant', lotId: 'start', bedId, spot: { xIn: 12, yIn: 12, depthIn: 1 } },
    'tomato',
  )
  g = act(g, { type: 'routine', bedId, routine: { mode: 'assisted' } })
  const first = g
  for (let i = 0; i < 140 && g.beds[0].plants![0]?.stage !== 'ready'; i++) g = days(g, 1)
  const p = g.beds[0].plants![0]
  assert.equal(first.beds[0].plants![0].trusses!.days, 0)
  assert.ok(p.trusses!.days >= 7)
  assert.equal(p.stage, 'ready')
  assert.equal(spent(p), false)
  assert.deepEqual(validateGarden(g), g)
  const pruned = act(g, { type: 'snipShoots', bedId, plantingId: p.id, shoots: ['upper'], root: false })
  assert.ok(clusterCounts(pruned.beds[0].plants![0]).length <= 1)
  const picked = act(g, { type: 'harvest', bedId, plantingId: p.id })
  assert.match(picked.journal.at(-1)!.text, /fruit in this cluster/)
  assert.deepEqual(validateGarden(picked), picked)
})
