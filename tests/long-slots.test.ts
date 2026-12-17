import assert from 'node:assert/strict'
import test from 'node:test'
import 'fake-indexeddb/auto'
import { advanceGarden, applyCommand, createGarden, type Garden } from '../src/core/index.ts'
import { commitSlot, ConflictError, createSlot, listSlots, readSlot } from '../src/storage/index.ts'

function notebook(size = 5_001) {
  let garden = createGarden({
    worldId: 'long-slot',
    name: 'Our long-running garden',
    soil: 'loam',
    region: 'columbus',
    layout: 'plots',
    seedbeds: true,
    seasonal: true,
    living: true,
    memory: true,
    ecology: true,
    flowers: true,
    lifelike: true,
  })
  garden = applyCommand(garden, {
    id: 'bed',
    type: 'build',
    kind: 'native',
    x: 0,
    y: 0,
    rotated: false,
  })
  while (garden.revision < size) garden = note(garden)
  return garden
}

const note = (g: Garden) =>
  applyCommand(g, {
    id: 'log-' + g.revision,
    type: 'logPlot',
    bedId: 'bed',
    note: 'Observation number ' + g.revision,
  })

test('long garden saves share one history and recover complete independent mornings', async (t) => {
  const origin = notebook()
  const first = await createSlot(origin)
  assert.deepEqual(first.garden, origin)
  const trip = advanceGarden(first.garden, 5, [], (day) => 'sleep-' + day)
  const saved = await commitSlot(first, trip.garden, trip.recent)
  const next = await commitSlot(saved, note(saved.garden))
  const restored = await readSlot(first.id)
  assert.deepEqual(restored.garden, next.garden)
  assert.deepEqual(restored.checkpoints, [trip.garden, ...trip.recent, origin])
  const listed = (await listSlots()).find((slot) => slot.id === first.id)
  assert.deepEqual(listed, restored)
  const copy = await createSlot(restored.checkpoints.at(-1)!)
  assert.deepEqual(copy.garden, origin)
  await commitSlot(copy, note(copy.garden))
  await assert.rejects(commitSlot(first, note(origin)), ConflictError)
  assert.deepEqual(await readSlot(first.id), restored)

  const put = IDBObjectStore.prototype.put
  t.mock.method(IDBObjectStore.prototype, 'put', function (this: IDBObjectStore, value: unknown) {
    const encoded = JSON.stringify(value)
    assert.equal(encoded.split('Observation number 5000').length, 2)
    assert.ok(!encoded.includes('"journal":'))
    const write = put.call(this, value)
    write.addEventListener('success', () => this.transaction.abort(), { once: true })
    return write
  })
  await assert.rejects(commitSlot(restored, note(restored.garden)), /interrupted/)
  assert.deepEqual(await readSlot(first.id), restored)
})

test('compact slots verify both the head and the recovery cursors when opened', async (t) => {
  const original = notebook(511)
  const first = await createSlot(original)
  const other = await createSlot(original)
  const put = IDBObjectStore.prototype.put
  t.mock.method(
    IDBObjectStore.prototype,
    'put',
    function (
      this: IDBObjectStore,
      value: { id: string; garden: { coins: number }; checkpoints: { eventCursor: number }[] },
    ) {
      const altered = structuredClone(value)
      if (value.id === first.id) altered.garden.coins++
      else altered.checkpoints[0].eventCursor++
      return put.call(this, altered)
    },
  )
  await commitSlot(first, note(first.garden))
  await commitSlot(other, note(other.garden))
  // One damaged slot should never prevent the player from listing the rest.
  const broken = (await listSlots()).find((slot) => slot.id === first.id)!
  assert.equal(broken.garden.name, original.name)
  assert.throws(() => broken.garden.journal, /does not match/)
  await assert.rejects(readSlot(first.id), /does not match/)
  await assert.rejects(readSlot(other.id), /checkpoint/)
})
