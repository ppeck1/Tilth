import 'fake-indexeddb/auto'
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import {
  applyCommand,
  advanceGarden,
  createGarden,
  defaultStops,
  equipment,
  hasMeter,
  inShed,
  observe,
  validateGarden,
  type GameAction,
  type Garden,
  type Item,
  type Installation,
} from '../src/core/index.ts'
import { encodeGarden, decodeGarden, createSlot, readSlot } from '../src/storage/index.ts'
import { visibleJournal, visibleStage } from '../src/ui/observations.ts'

const act = (g: Garden, c: GameAction, id = 'step-' + g.revision) => applyCommand(g, { ...c, id })
const day = (g: Garden) => act(g, { type: 'endDay' })
const bedId = 'plot'
function home() {
  const g = createGarden({
    worldId: 'hardware',
    name: 'Soil studies',
    soil: 'loam',
    layout: 'plots',
    region: 'orlando',
    seasonal: true,
    seedbeds: true,
    living: true,
  })
  return act(
    act(g, { type: 'build', kind: 'native', x: 0, y: 0, rotated: false }, bedId),
    { type: 'build', kind: 'native', x: 4, y: 0, rotated: false },
    'other',
  )
}
const order = (g: Garden, item: Item) => act(g, { type: 'purchase', item })
const visit = (g: Garden) => advanceGarden(g, 7, defaultStops, (d) => 'advance-' + d)
const mount = (g: Garden, item: Installation, install: boolean, plot = bedId) =>
  act(g, { type: 'equip', item, install, bedId: plot })

test('meter follows the garden, requires paid delivery and never double charges a retry', async () => {
  const g = home()
  const routine = { type: 'routine', bedId, routine: { mode: 'threshold', below: 4 } } as const
  const paid = act(g, { type: 'purchase', item: 'meter' }, 'meter-first')
  assert.equal(paid.coins, 250 - equipment.meter.price)
  assert.equal(hasMeter(paid), false)
  assert.equal(act(paid, { type: 'purchase', item: 'meter' }, 'meter-first'), paid)
  assert.throws(() => order(paid, 'meter'), /tomorrow/)
  assert.throws(() => act(paid, routine), /meter/)
  const refunded = act(paid, { type: 'refund', orderId: 'meter-first' })
  assert.equal(refunded.coins, 250)
  assert.throws(() => act(refunded, { type: 'refund', orderId: 'meter-first' }))
  const { garden, reason } = visit(order(refunded, 'meter'))
  assert.equal(reason?.kind, 'delivery')
  assert.equal(garden.day, 2)
  assert.equal(hasMeter(garden), true)
  assert.throws(() => order(garden, 'meter'), /shed/)
  assert.throws(() => act(garden, { type: 'refund', orderId: garden.purchases![1].id }))
  assert.equal(garden.journal.filter((e) => e.type === 'delivery').length, 1)
  const both = act(act(garden, routine), { ...routine, bedId: 'other' })
  assert.equal(both.beds[1].routine?.mode, 'threshold')
  assert.deepEqual(await decodeGarden(await encodeGarden(both)), both)
})

test('a sealed report captures one plot before amendments, arrives once, and retains its own date', async () => {
  let g = day(order(order(order(home(), 'kit'), 'kit'), 'castings'))
  g = act(g, { type: 'sample', bedId })
  assert.equal(inShed(g, 'kit'), 1)
  assert.throws(() => act(g, { type: 'sample', bedId }), /report/)
  const sample = g.samples![0]
  assert.equal(sample.nutrition.available, 120)
  assert.equal(sample.day, 2)
  assert.equal(sample.dueDay, 4)
  assert.notEqual(sample.nutrition, g.beds[0].nutrition)
  g = act(g, { type: 'castings', bedId })
  assert.equal(inShed(g, 'castings'), 0)
  assert.throws(() => act(g, { type: 'castings', bedId }))
  g = act(g, { type: 'soil', bedId, care: 'compost' })
  g = act(g, { type: 'water', bedId })
  assert.equal(g.beds[0].nutrition!.available, 126)
  assert.equal(g.beds[1].nutrition!.available, 120)
  g = day(g)
  assert.equal(g.journal.filter((e) => e.type === 'report').length, 0)
  const report = visit(g)
  assert.equal(report.reason?.bedId, bedId)
  assert.equal(report.garden.day, 4)
  assert.equal(report.garden.journal.filter((e) => e.type === 'report').length, 1)
  assert.equal(report.garden.samples![0].nutrition.available, 120)
  assert.equal(report.garden.beds[0].nutrition!.available, 132)
  const again = act(report.garden, { type: 'sample', bedId })
  assert.deepEqual(
    again.samples!.map((s) => s.nutrition.available),
    [120, 132],
  )
  assert.equal(inShed(again, 'kit'), 0)
  assert.equal(day(day(again)).journal.filter((e) => e.type === 'report').length, 2)
  const slot = await createSlot(again)
  assert.deepEqual((await readSlot(slot.id)).garden, again)
  const forged = structuredClone(again)
  forged.samples![0].nutrition.available = 1234
  assert.throws(() => validateGarden(forged), /history/)
})

test('one sensor or drip line can move between plots and must leave the first plot before reuse', () => {
  for (const item of ['sensor', 'drip', 'mesh'] as const) {
    const ordered = order(home(), item)
    assert.throws(() => mount(ordered, item, true))
    const ready = day(ordered)
    const first = mount(ready, item, true)
    assert.equal(inShed(ready, item), 1)
    assert.equal(inShed(first, item), 0)
    assert.throws(() => mount(first, item, true, 'other'))
    assert.throws(() => mount(first, item, true))
    const second = mount(mount(first, item, false), item, true, 'other')
    assert.equal(second.beds[0][item], undefined)
    assert.equal(second.beds[1][item], true)
    assert.equal(hasMeter(second), false)
    assert.deepEqual(validateGarden(second), second)
  }
})

test('invalid and unaffordable items leave stock and money unchanged', () => {
  let g = home()
  for (let i = 0; i < 6; i++) g = order(g, 'sensor')
  assert.equal(g.coins, 34)
  assert.throws(() => order(g, 'sensor'), /coins/)
  assert.throws(() => order(g, 'constructor' as Item))
  assert.throws(() => mount(g, 'kit' as Installation, true))
  assert.throws(() => act(g, { type: 'sample', bedId: 'unknown' }))
  assert.throws(() => act(g, { type: 'castings', bedId }))
  assert.throws(() => act(g, { type: 'purchase', item: 'meter', price: 0 } as GameAction))
  assert.deepEqual(validateGarden(g), g)
})

test('mesh can exclude incoming practice insects without removing ones already present', () => {
  let g = day(order(act(home(), { type: 'claimSeeds' }, 'free'), 'mesh'))
  g = act(g, { type: 'plant', lotId: 'free', bedId, spot: { xIn: 20, yIn: 20, depthIn: 0.5 } }, 'sprout')
  g = act(g, { type: 'routine', bedId, routine: { mode: 'assisted' } })
  const covered = visit(mount(g, 'mesh', true)).garden
  const open = visit(g).garden
  assert.equal(observe(covered, covered.beds[0]).sign, 'clear')
  assert.equal(observe(open, open.beds[0]).sign, 'clusters')
  const late = mount(open, 'mesh', true)
  assert.equal(observe(late, late.beds[0]).sign, 'clusters')
  assert.match(observe(late, late.beds[0]).followUp, /already inside/)
  assert.deepEqual(validateGarden(covered), covered)
})

test('old saves keep their records while the new copy hides prior measurements and pauses threshold control', async () => {
  for (const version of [1, 2, 3, 4, 5]) {
    const file = await readFile(
      new URL('./fixtures/planted-v' + version + '.json', import.meta.url),
      'utf8',
    )
    const original = await decodeGarden(file)
    let g = original
    if (!g.layout) g = act(g, { type: 'expand', manual: !g.soil })
    if (!g.seedbeds) g = act(g, { type: 'adopt' })
    if (!g.seasonal) g = act(g, { type: 'season' })
    g = act(g, { type: 'living' })
    assert.equal(g.beds[0].living, true)
    assert.equal(g.beds[0].routine, undefined)
    if (version === 5) assert.equal(original.beds[0].routine?.mode, 'threshold')
    assert.equal(hasMeter(g), false)
    assert.throws(() => act(g, { type: 'living' }))
    assert.throws(() => validateGarden(g, 'v5'))
    assert.deepEqual(original, JSON.parse(file).garden)
    assert.deepEqual(await decodeGarden(await encodeGarden(day(g))), day(g))
    const text = visibleJournal(g, g.journal)
      .map((e) => e.text)
      .join(' ')
    assert.doesNotMatch(text, /\d+ mm|N points|Nitrogen|Germinated below/i)
  }
})

test('observable history keeps the sowing and emergence but hides buried germination and water quantities', () => {
  let g = day(act(home(), { type: 'claimSeeds' }, 'free'))
  g = act(g, { type: 'plant', lotId: 'free', bedId, spot: { xIn: 20, yIn: 20, depthIn: 0.5 } })
  g = act(g, { type: 'routine', bedId, routine: { mode: 'assisted' } })
  g = day(day(day(g)))
  assert.equal(g.beds[0].plants![0].establishment, 'germinated')
  assert.equal(visibleStage(g, g.beds[0].plants![0]), 'Waiting to emerge')
  g = visit(g).garden
  const text = visibleJournal(g, g.journal)
    .map((e) => e.text)
    .join(' ')
  assert.match(text, /Sowed/)
  assert.match(text, /Emerged/)
  assert.doesNotMatch(text, /\d+ mm|N points|Germinated below/)
})
