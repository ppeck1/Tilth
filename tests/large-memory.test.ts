import assert from 'node:assert/strict'
import test from 'node:test'
import { applyCommand, createGarden, type GameAction } from '../src/core/index.ts'
import { decodeGarden, encodeGarden } from '../src/storage/index.ts'

test('a full v9 plot journal replays at the action limit and rejects a mismatched event hash', async () => {
  let garden = createGarden({
    worldId: 'large',
    name: 'Daily observations',
    soil: 'loam',
    region: 'columbus',
    layout: 'plots',
    seedbeds: true,
    seasonal: true,
    living: true,
    memory: true,
    ecology: true,
    flowers: true,
  })
  function act(c: GameAction, id = 'a' + garden.revision) {
    garden = applyCommand(garden, { ...c, id })
  }
  const bedId = 'plot'
  act({ type: 'build', kind: 'native', x: 0, y: 0, rotated: false }, bedId)
  act({ type: 'order', productId: 'cherry-belle-seed', quantity: 2 }, 'lot')
  act({ type: 'endDay' })
  for (const yIn of [10, 34]) {
    for (let xIn = 5; xIn < 95; xIn += 10)
      act({ type: 'plant', lotId: 'lot', bedId, spot: { xIn, yIn, depthIn: 0.5 } })
  }
  act({ type: 'routine', bedId, routine: { mode: 'assisted' } })
  let full: typeof garden | undefined, beforeLimit: typeof garden | undefined
  while (garden.revision < 5_000) {
    act({ type: 'logPlot', bedId })
    if (garden.journal.length <= 30_000) full = garden
    if (garden.journal.length < 45_000) beforeLimit = garden
    if (garden.revision < 5_000) act({ type: 'endDay' })
  }
  assert.ok(full && full.journal.length > 29_900)
  const complete = await encodeGarden(full)
  assert.equal(JSON.parse(complete).garden.journal.length, full.journal.length)
  assert.deepEqual(await decodeGarden(complete), full)

  // Before the v7 cutoff, thousands of nested readings now require the
  // compact path so imports stay below the original structural limit.
  assert.ok(beforeLimit && beforeLimit.journal.length > 44_900)
  assert.ok(beforeLimit.journal.filter((e) => e.scout).length > 30_000)
  const dense = await encodeGarden(beforeLimit)
  assert.equal(JSON.parse(dense).journalMode, 'replay')
  assert.deepEqual(await decodeGarden(dense), beforeLimit)
  assert.equal(garden.commands.length, 5_000)
  assert.ok(garden.journal.length > 45_000)
  const text = await encodeGarden(garden)
  const file = JSON.parse(text)
  assert.equal(file.schema, 9)
  assert.equal(file.journalMode, 'replay')
  assert.equal(file.eventCursor, garden.journal.length)
  assert.match(file.journalHash, /^[a-f0-9]{64}$/)
  assert.ok(!Object.hasOwn(file.garden, 'journal'))
  const copy = await decodeGarden(text)
  assert.deepEqual(copy, garden)
  const continued = applyCommand(copy, { type: 'endDay', id: 'over' })
  assert.equal(continued.day, copy.day + 1)
  assert.deepEqual(await decodeGarden(await encodeGarden(continued)), continued)

  // Re-encode a corrupted observation, so the file checksum is valid but its
  // saved journal hash must disagree with the reconstructed command history.
  garden.journal[100].text = 'Wrong observation'
  const corrupt = await encodeGarden(garden)
  await assert.rejects(decodeGarden(corrupt), /journal could not be reconstructed/)
})
