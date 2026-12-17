import assert from 'node:assert/strict'
import test from 'node:test'
import {
  applyCommand,
  createGarden,
  matchesSowing,
  observe,
  sowings,
  validateGarden,
  type GameAction,
  type Garden,
} from '../src/core/index.ts'

const act = (g: Garden, c: GameAction, id = 'action' + g.revision) => applyCommand(g, { ...c, id })
function until(g: Garden, day: number) {
  while (g.day < day) g = act(g, { type: 'endDay' })
  return g
}
const bedId = 'bed-a',
  second = 'bed-b'
const log = { type: 'logPlot', bedId } as const
const mesh = (install: boolean) => ({ type: 'equip', bedId, item: 'mesh', install }) as const
const sow = (g: Garden, id: string, plot = bedId, count = 1) =>
  act(
    g,
    { type: 'plant', bedId: plot, count, lotId: 'seeds', spot: { xIn: 12, yIn: 12, depthIn: 0.5 } },
    id,
  )
function start(ecology = true) {
  let g = createGarden({
    worldId: 'living-memory',
    name: 'Check before treating',
    region: 'orlando',
    soil: 'loam',
    layout: 'plots',
    seedbeds: true,
    seasonal: true,
    living: true,
    memory: true,
    ...(ecology ? { ecology: true as const } : {}),
  })
  g = act(g, { type: 'claimSeeds' }, 'seeds')
  for (const item of ['mesh', 'soap', 'pyrethroid'] as const) g = act(g, { type: 'purchase', item })
  for (const [i, id] of [bedId, second].entries()) {
    g = act(g, { type: 'build', kind: 'native', x: i * 4, y: 0, rotated: false }, id)
    g = act(g, { type: 'routine', bedId: id, routine: { mode: 'assisted' } })
  }
  return sow(sow(until(g, 2), 'shoot', bedId, 2), 'control', second)
}

test('living comparisons use only dated shoot checks and preserve the gaps between them', () => {
  let g = act(until(start(), 8), log)
  g = until(g, 13)
  const first = observe(g, g.beds[0], 'shoot').scout!
  assert.ok(first.aphids && first.beetles)
  const before = sowings(g)[1]
  assert.equal(matchesSowing(before, 'aphids'), false)
  assert.equal(matchesSowing(before, 'beetles'), false)
  g = act(g, { type: 'inspect', bedId, plantingId: 'shoot' })
  g = act(g, log)
  const [other, sown] = sowings(g)
  assert.ok(matchesSowing(sown, 'cherry aphids lady beetles'))
  assert.equal(other.scouting.size, 0)
  assert.equal(sown.scouting.size, 2)
  const readings = sown.scouting.get('shoot')!
  assert.deepEqual(
    readings.map((e) => e.day),
    [8, 13],
  )
  assert.deepEqual(readings[1], {
    day: 13,
    kind: 'check',
    reading: first,
    previous: g.journal.find((e) => e.scout && e.plantingId === 'shoot')!.scout,
    mesh: false,
  })
  assert.notDeepEqual(readings, sown.scouting.get('shoot~2'))
  assert.doesNotMatch(JSON.stringify(readings), /pressure|progress|nutrition/)
  assert.deepEqual(validateGarden(g), g)
})

for (const item of ['soap', 'pyrethroid'] as const)
  test(item + ' keeps pre-treatment counts, targets and the next observation in order', () => {
    let g = act(until(start(), 10), log)
    g = act(g, { ...log, bedId: second })
    const before = observe(g, g.beds[0], 'shoot').scout!
    assert.ok(before.aphids)
    assert.equal(observe(g, g.beds[0], 'shoot~2').scout!.aphids, 0)
    g = act(g, { type: 'applyProduct', bedId, item })
    assert.deepEqual(
      sowings(g)[1]
        .scouting.get('shoot')!
        .map((e) => e.kind),
      ['check', item],
    )
    g = act(until(g, 12), log)
    const [other, sown] = sowings(g)
    const [first, care, after] = sown.scouting.get('shoot')!
    assert.deepEqual(first, { day: 10, kind: 'check', reading: before, previous: undefined, mesh: false })
    assert.deepEqual(care, { day: 10, kind: item, targeted: true })
    assert.deepEqual(after, {
      day: 12,
      kind: 'check',
      reading: observe(g, g.beds[0], 'shoot').scout,
      previous: before,
      mesh: false,
    })
    const sibling = sown.scouting.get('shoot~2')!.filter((e) => e.kind !== 'check')
    assert.deepEqual(sibling, item === 'soap' ? [] : [{ kind: item, day: 10, targeted: false }])
    assert.equal(other.scouting.get('control')!.length, 1)
    assert.ok(matchesSowing(sown, item === 'soap' ? 'soap' : 'spray'))
    assert.deepEqual(validateGarden(g), g)
  })

test('mesh history follows a keeper. Neither thinned siblings nor a new planting inherit later care', () => {
  let g = act(start(), mesh(true))
  g = act(until(g, 10), log)
  g = act(g, { type: 'thin', bedId, plantingId: 'shoot~2' })
  g = act(g, mesh(false))
  g = act(until(g, 12), log)
  g = act(g, { type: 'clear', bedId, plantingId: 'shoot~2', roots: 'cut', tops: 'leave' })
  g = act(sow(g, 'next'), log)
  const [next, , prior] = sowings(g)
  const removed = prior.scouting.get('shoot')!
  assert.equal(removed.length, 1)
  assert.ok(removed[0].kind === 'check' && removed[0].mesh)
  const stayed = prior.scouting.get('shoot~2')!
  assert.deepEqual(stayed[1], { kind: 'mesh', day: 10, install: false })
  assert.ok(stayed[2].kind === 'check' && !stayed[2].mesh)
  assert.ok(matchesSowing(prior, 'mesh'))
  assert.equal(next.scouting.size, 0)
  assert.equal(matchesSowing(next, 'mesh'), false)
})

test('opening an earlier copy never invents insect counts for a practice sighting', () => {
  let g = act(until(start(false), 10), log)
  assert.equal(sowings(g)[1].scouting.size, 0)
  g = act(g, { type: 'ecology' })
  g = act(until(g, 11), log)
  const visits = sowings(g)[1].scouting.get('shoot')!
  assert.equal(visits.length, 1)
  assert.ok(visits[0].kind === 'check' && visits[0].day === 11 && !visits[0].previous)
  assert.deepEqual(validateGarden(g), g)
})
