import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  applyCommand,
  createGarden,
  developmentalStage,
  pauseBefore,
  trayStatus,
  type Garden,
  type GameAction,
} from '../src/core/index.ts'
import { decodeGarden, encodeGarden } from '../src/storage/codec.ts'
import { trayPortrait } from '../src/ui/trayPortrait.ts'

function firstDelivery(current = false) {
  const g = createGarden({
    name: 'Windowsill',
    worldId: 'windowsill',
    region: 'columbus',
    soil: 'loam',
    layout: 'plots',
    seedbeds: true,
    seasonal: true,
    ...(current
      ? ({ living: true, memory: true, ecology: true, flowers: true, lifelike: true } as const)
      : {}),
  })
  const ordered = applyCommand(g, {
    type: 'order',
    productId: 'italian-roma-bush-seed',
    quantity: 2,
    id: 'lot',
  })
  return applyCommand(ordered, { type: 'endDay', id: 'delivery' })
}

test('chosen cells survive replay alongside earlier first-empty tray receipts', async () => {
  const start = (g: Garden, cell?: number) =>
    applyCommand(g, {
      type: 'startTray',
      lotId: 'lot',
      id: 'sow-' + g.revision,
      ...(cell === undefined ? {} : { cell }),
    })
  let g = start(firstDelivery())
  const legacy = await decodeGarden(await encodeGarden(g))
  assert.deepEqual(legacy, g)
  g = start(legacy, 6)
  const prior = structuredClone(g)
  for (const cell of [0, -1, 1, 7, 1.5, 6, Number.NaN, '2', null]) {
    assert.throws(() => start(g, cell as number), /empty tray cell/)
  }
  assert.deepEqual(g, prior)
  g = start(g)
  assert.deepEqual(
    g.trays?.map((t) => t.cell),
    [1, 6, 2],
  )
  assert.equal(g.lots[0].remaining, 9)
  assert.deepEqual(await decodeGarden(await encodeGarden(g)), g)
  for (const cell of [5, 3, 4]) g = start(g, cell)
  assert.throws(() => start(g), /empty tray cell/)
})

test('tray portraits use Roma stages, assume protected growth and stay out of the crop ledger', () => {
  const g = applyCommand(firstDelivery(), { id: 'tray', type: 'startTray', lotId: 'lot', cell: 4 })
  const before = structuredClone(g)
  const stage = (age: number, accelerated = false) =>
    developmentalStage(
      trayPortrait({ ...g, day: g.day + age, seasonal: accelerated ? undefined : true }, g.trays![0]),
    )
  assert.deepEqual(
    [0, 4, 7, 14, 35, 500].map((i) => stage(i)),
    ['sown', 'germinated', 'sprout', 'true-leaves', 'vegetative', 'vegetative'],
  )
  assert.deepEqual(
    [0, 2, 3, 4].map((i) => stage(i, true)),
    ['sown', 'sprout', 'true-leaves', 'vegetative'],
  )
  assert.equal(
    developmentalStage(trayPortrait({ ...g, day: g.day + 6 }, { ...g.trays![0], dormant: true })),
    'sown',
  )
  assert.deepEqual(g, before)
})

const step = (g: Garden, a: GameAction, id = 'care-' + g.revision) => applyCommand(g, { ...a, id })
const care = (g: Garden, care: Extract<GameAction, { type: 'trayCare' }>['care']) =>
  step(g, { type: 'trayCare', trayId: 'pot', care })
const start = (current = true) =>
  step(firstDelivery(current), { type: 'startTray', lotId: 'lot', cell: 3 }, 'pot')
function nights(g: Garden, n: number) {
  for (let i = 0; i < n; i++) g = step(g, { type: 'endDay' })
  return g
}
const status = (g: Garden) => trayStatus(g, g.trays![0])

test('manual watering is local to one pot, warns before loss and safely replays', async () => {
  const legacy = start(false)
  assert.throws(() => care(legacy, 'manual'), /current garden/)
  const pair = step(start(), { type: 'startTray', lotId: 'lot', cell: 1 }, 'neighbor')
  assert.throws(() => care(pair, 'water'), /available/)
  const dry = nights(care(pair, 'manual'), 2)
  assert.equal(status(dry).dry, true)
  assert.match(pauseBefore(dry, ['care'])!.label, /Cell 3 needs water/)
  const rescue = nights(dry, 2)
  assert.equal(status(rescue).growth, 2)
  assert.equal(trayStatus(rescue, rescue.trays![1]).growth, 4)
  assert.equal(pauseBefore(rescue, [])?.kind, 'loss')
  assert.deepEqual(await decodeGarden(await encodeGarden(rescue)), rescue)
  const lost = nights(rescue, 1)
  assert.deepEqual(
    lost.trays?.map((t) => t.id),
    ['neighbor'],
  )
  assert.match(lost.journal.at(-1)!.text, /Cell 3.*dried out/)
  const soaked = care(care(rescue, 'water'), 'water')
  assert.equal(status(soaked).wet, true)
  assert.throws(() => care(soaked, 'water'), /available/)
  assert.equal(status(nights(soaked, 1)).growth, 2)
  const recovered = nights(care(care(soaked, 'drain'), 'assist'), 6)
  assert.equal(status(recovered).growth, 8)
  assert.equal(recovered.journal.filter((e) => e.text.includes('Cell 3 · Roma sprouted')).length, 1)
  assert.deepEqual(await decodeGarden(await encodeGarden(recovered)), recovered)
})

test('weak light stretches a start, potting up relieves circling roots and transplant carries stress', async () => {
  const fresh = start()
  assert.throws(() => care(fresh, 'repot'), /available/)
  const dim = nights(care(fresh, 'shade'), 12)
  assert.equal(status(dim).leggy, true)
  assert.equal(status(dim).growth, 10)
  const crowded = nights(care(dim, 'lamp'), 39)
  assert.equal(status(crowded).growth, 49)
  assert.equal(status(crowded).bound, true)
  const roomy = care(crowded, 'repot')
  assert.equal(status(roomy).bound, false)
  assert.throws(() => care(roomy, 'repot'), /available/)
  function harden(g: Garden) {
    for (let i = 0; i < 100 && g.trays?.length; i++)
      g = status(g).wait ? nights(g, 1) : step(g, { type: 'harden', trayId: 'pot' })
    assert.equal(g.trays!.length, 0)
    return g
  }
  const small = harden(crowded)
  assert.equal(small.lots.at(-1)?.trayStress, 4)
  const large = harden(roomy)
  assert.equal(large.lots.at(-1)?.trayStress, 2)
  const bed = step(large, { type: 'build', kind: 'native', x: 0, y: 0, rotated: false }, 'bed')
  const plot = step(bed, {
    type: 'plant',
    lotId: 'pot',
    bedId: 'bed',
    spot: { xIn: 24, yIn: 12, depthIn: 1 },
  })
  const placed = plot.beds[0].plants![0]
  assert.equal(placed.trayStress, 2)
  assert.ok(placed.delay >= 2)
  assert.deepEqual(await decodeGarden(await encodeGarden(plot)), plot)
})
