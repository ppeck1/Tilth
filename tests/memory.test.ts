import test from 'node:test'
import assert from 'node:assert/strict'
import {
  applyCommand,
  createGarden,
  matchesSowing,
  observe,
  sowings,
  unloggedPlants,
  validateGarden,
  type GameAction,
  type Garden,
} from '../src/core/index.ts'
import { encodeGarden, decodeGarden } from '../src/storage/index.ts'

const act = (g: Garden, c: GameAction, id = 'a' + g.revision) => applyCommand(g, { ...c, id })
const day = (g: Garden) => act(g, { type: 'endDay' })
const bedId = 'plot'
const log = { type: 'logPlot', bedId } as const
function home(memory = true) {
  let g = createGarden({
    worldId: 'memory',
    name: 'First records',
    soil: 'loam',
    region: 'orlando',
    layout: 'plots',
    seasonal: true,
    living: true,
    seedbeds: true,
    ...(memory ? { memory: true as const } : {}),
  })
  g = act(g, { type: 'build', kind: 'native', x: 0, y: 0, rotated: false }, bedId)
  g = act(g, { type: 'build', kind: 'native', x: 4, y: 0, rotated: false }, 'second')
  return act(g, { type: 'claimSeeds' }, 'packet')
}
function sow(g: Garden, id: string, xIn: number, count = 1, plot = bedId, depthIn = 0.5) {
  return act(
    g,
    {
      type: 'plant',
      bedId: plot,
      count,
      lotId: 'packet',
      spot: { xIn, yIn: 20, depthIn },
      ...(g.memory ? { when: 'evening' as const } : {}),
    },
    id,
  )
}

test('one plot log covers every remaining plant in one action, even after an individual visit', async () => {
  let g = sow(sow(sow(home(), 'first', 12, 3), 'next', 32), 'other', 12, 1, 'second')
  g = act(g, { type: 'inspect', bedId, plantingId: 'first' })
  const previous = g
  g = act(g, log, 'sweep')
  assert.equal(g.day, previous.day)
  assert.equal(g.revision, previous.revision + 1)
  assert.deepEqual(g.beds, previous.beds)
  assert.deepEqual(unloggedPlants(g, g.beds[0]), [])
  assert.equal(unloggedPlants(g, g.beds[1]).length, 1)
  assert.equal(g.journal.filter((e) => e.commandId === 'sweep' && e.type === 'inspect').length, 3)
  assert.match(g.journal.at(-1)!.text, /Logged 3 plants/)
  assert.strictEqual(act(g, log, 'sweep'), g)
  assert.throws(() => act(g, log), /logged today/)
  assert.throws(() => act(g, { type: 'inspect', bedId, plantingId: 'next' }), /Already logged/)
  g = act(sow(g, 'added', 46), log)
  assert.match(g.journal.at(-1)!.text, /Logged 1 plant\./)
  g = day(g)
  assert.equal(unloggedPlants(g, g.beds[0]).length, 5)
  assert.deepEqual(await decodeGarden(await encodeGarden(act(g, log))), act(g, log))
})

test('today’s log records actual practice signs, including repeat visits and mixed crops', () => {
  let g = day(act(home(), { type: 'order', productId: 'italian-roma-bush-start', quantity: 1 }, 'roma'))
  g = sow(g, 'first', 12, 2)
  g = act(g, { type: 'plant', lotId: 'roma', bedId, spot: { xIn: 72, yIn: 24, depthIn: 1 } }, 'start')
  g = act(g, { type: 'routine', bedId, routine: { mode: 'assisted' } })
  g = act(g, log)
  for (let d = 0; d < 6; d++) g = day(g)
  const first = observe(g, g.beds[0])
  assert.equal(first.sign, 'clusters')
  g = act(g, log)
  const visits = g.journal.filter((e) => e.type === 'inspect' && e.day === g.day)
  assert.equal(visits.length, 3)
  assert.equal(visits[2].productId, 'italian-roma-bush-start')
  assert.ok(
    visits.every((e) => {
      const scene = observe(g, g.beds[0], e.plantingId)
      return e.text.includes(scene.text) && e.text.includes(scene.followUp)
    }),
  )
  assert.deepEqual(validateGarden(g), g)
})

test('a note can stand alone, even in an empty plot, and never scouts or changes care', async () => {
  const original = home()
  assert.throws(() => act(original, log), /Plant this plot/)
  assert.throws(() => act(original, { ...log, bedId: 'missing', note: 'Visit' }), /plot/)
  for (const note of ['', '   ', 'x'.repeat(241), 'line\nline', 0 as unknown as string]) {
    assert.throws(() => act(original, { ...log, note }), /plot note/)
  }
  const before = act(original, { ...log, note: 'I plan to mulch the border' })
  const g = act(sow(before, 'a', 12), { ...log, note: ' Shade < sun & wind. ' })
  assert.deepEqual(
    g.journal.filter((e) => e.type === 'inspect'),
    [],
  )
  assert.deepEqual(sowings(g)[0].notes, ['Shade < sun & wind.'])
  assert.equal(unloggedPlants(g, g.beds[0]).length, 1)
  assert.deepEqual(await decodeGarden(await encodeGarden(g)), g)
  const changed = structuredClone(g)
  changed.journal.at(-1)!.text = 'Replaced'
  assert.throws(() => validateGarden(changed), /history/)
})

test('comparisons group siblings, track real neighbours, and stop at removal within a day', () => {
  let g = day(home())
  g = sow(sow(g, 'first', 12, 3), 'next', 18, 1, bedId, 1)
  g = act(g, { type: 'routine', bedId, routine: { mode: 'assisted' } })
  for (let d = 0; d < 7; d++) g = day(g)
  g = act(g, { type: 'thin', bedId, plantingId: 'first~2' })
  g = act(g, { ...log, note: 'Selected the center seedling' })
  g = act(g, { type: 'clear', bedId, plantingId: 'first~2', roots: 'cut', tops: 'leave' })
  g = act(g, { type: 'clear', bedId, plantingId: 'next', roots: 'cut', tops: 'leave' })
  g = sow(g, 'replacement', 12)
  g = act(g, { ...log, note: 'Trying again' })
  const snapshot = structuredClone(g)
  const [replacement, next, first] = sowings(g)
  assert.deepEqual(snapshot, g)
  assert.equal(first.closest, 6)
  assert.equal(next.closest, 6)
  assert.equal(next.spot!.depthIn, 1)
  assert.equal(first.members.length, 3)
  assert.equal(first.active.size, 0)
  assert.deepEqual([...first.outcomes], ['Thinned', 'Cleared'])
  assert.equal(first.planting.when, 'evening')
  assert.equal(first.end, g.day)
  assert.equal(first.season, 'Spring · Y1')
  assert.equal(first.events.filter((e) => e.milestone === 'emergence').length, 3)
  assert.ok(matchesSowing(first, 'spring Cherry thinned CENTer'))
  assert.ok(!matchesSowing(replacement, 'center'))
  assert.equal(replacement.closest, undefined)
  assert.deepEqual(replacement.notes, ['Trying again'])
  assert.ok(matchesSowing(replacement, 'Trying'))
  assert.equal(
    replacement.care.some((e) => e.type === 'water'),
    false,
  )
})

test('old sowings have no invented time or hidden germination events after conversion', () => {
  const old = sow(home(false), 'legacy', 20)
  assert.throws(() => act(old, log), /Memory/)
  let g = act(old, { type: 'memory' })
  g = act(g, { type: 'routine', bedId, routine: { mode: 'assisted' } })
  for (let i = 0; i < 3; i++) g = day(g)
  const [legacy] = sowings(g)
  assert.equal(legacy.planting.when, undefined)
  assert.equal(legacy.events.length, 0)
  g = sow(g, 'new', 32)
  const [recent, prior] = sowings(g)
  assert.equal(recent.planting.when, 'evening')
  assert.equal(prior.planting.when, undefined)
  assert.deepEqual(validateGarden(g), g)
})

test('a dry pod harvest ends the old radish row and its saved seed starts an independent record', () => {
  let g = sow(sow(day(home()), 'parent', 20), 'donor', 32)
  g = act(g, { type: 'routine', bedId, routine: { mode: 'assisted' } })
  for (let i = 0; i < 40 && !g.beds[0].plants!.every((p) => p.stage === 'ready'); i++) g = day(g)
  g = act(g, { type: 'reserveSeed', bedId, plantingId: 'parent' })
  g = act(g, { type: 'reserveSeed', bedId, plantingId: 'donor' })
  assert.equal(
    sowings(g).every((row) => row.outcomes.has('Growing for seed')),
    true,
  )
  for (let i = 0; i < 100 && g.beds[0].plants![0].seedStage !== 'dry-pods'; i++) g = day(g)
  g = act(g, { type: 'saveSeed', bedId, plantingId: 'parent' }, 'packet2')
  g = act(
    g,
    { type: 'plant', bedId, lotId: 'packet2', spot: { xIn: 20, yIn: 20, depthIn: 0.5 } },
    'seedling',
  )
  g = act(g, { ...log, note: 'Next generation' })
  const [child, donor, parent] = sowings(g)
  assert.ok(parent.outcomes.has('Seed saved'))
  assert.ok(parent.events.some((e) => e.type === 'seedStage'))
  assert.equal(parent.end, g.day)
  assert.equal(parent.active.size, 0)
  assert.deepEqual(parent.notes, [])
  assert.equal(donor.active.size, 1)
  assert.equal(child.closest, 12)
  assert.equal(child.source, 'saved')
  assert.deepEqual(child.notes, ['Next generation'])
  assert.ok(matchesSowing(parent, 'seed saved'))
  assert.deepEqual(validateGarden(g), g)
})

test('a fruit pick for seed leaves the tomato record open to later observations', () => {
  let g = day(act(home(), { type: 'order', productId: 'italian-roma-bush-start', quantity: 1 }, 'roma'))
  g = act(g, { type: 'plant', bedId, lotId: 'roma', spot: { xIn: 24, yIn: 24, depthIn: 1 } }, 'start')
  g = act(g, { type: 'routine', bedId, routine: { mode: 'assisted' } })
  for (let i = 0; i < 120 && g.beds[0].plants![0].stage !== 'ready'; i++) g = day(g)
  g = act(day(day(day(g))), { type: 'saveSeed', bedId, plantingId: 'start' })
  g = act(g, { ...log, note: 'Keep the plant' })
  const [parent] = sowings(g)
  assert.ok(parent.outcomes.has('Seed saved'))
  assert.ok(parent.outcomes.has('Harvested'))
  assert.equal(parent.end, undefined)
  assert.equal(parent.active.size, 1)
  assert.deepEqual(parent.notes, ['Keep the plant'])
  assert.deepEqual(validateGarden(g), g)
})
