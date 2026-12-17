import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import 'fake-indexeddb/auto'
import { upgradeCopy } from '../src/ui/gardenCopy.ts'
import { applyCommand, createGarden, type GameAction, type Garden } from '../src/core/index.ts'
import {
  ConflictError,
  MAX_SAVE_BYTES,
  commitSlot,
  createSlot,
  decodeGarden,
  encodeGarden,
  listSlots,
  readSlot,
} from '../src/storage/index.ts'

const fresh = () => createGarden({ worldId: 'world-1', region: 'columbus', name: 'Mira’s garden' })
const tomorrow = (state: Garden) => applyCommand(state, { id: 'sleep-' + state.day, type: 'endDay' })
const order = (state: Garden) =>
  applyCommand(state, {
    id: 'first-order',
    type: 'order',
    productId: 'cherry-belle-seed',
    quantity: 1,
  })

test('the archived v1 garden still opens with a prepaid packet and two deferred starts', async () => {
  const file = new URL('./fixtures/first-morning-v1.json', import.meta.url)
  const garden = await decodeGarden(readFileSync(file, 'utf8'))
  assert.equal(garden.coins, 98)
  assert.equal(garden.beds[0].rotated, true)
  assert.equal(garden.lots.length, 0)
  const delivered = tomorrow(tomorrow(garden))
  assert.equal(delivered.coins, 98)
  assert.deepEqual(
    delivered.lots.map((lot) => lot.remaining),
    [12, 2],
  )
})

test('private export restores one delivery in a fresh slot and replays 30 matching days', async () => {
  const morning = order(
    applyCommand(fresh(), {
      type: 'build',
      id: 'first-bed',
      kind: 'raised',
      x: 0,
      y: 0,
      rotated: false,
    }),
  )
  const home = await createSlot(morning)
  const text = await encodeGarden(home.garden)
  assert.ok(!text.includes(home.id))
  const count = (await listSlots()).length
  const preview = await decodeGarden(text)
  assert.deepEqual(preview, morning)
  assert.equal((await listSlots()).length, count)

  const copy = await createSlot(preview)
  assert.notEqual(home.id, copy.id)
  const advanced = await commitSlot(copy, tomorrow(copy.garden))
  assert.equal(advanced.garden.coins, 126)
  assert.equal(advanced.garden.day, 2)
  assert.equal(advanced.garden.lots.length, 1)
  assert.equal(advanced.garden.orders[0]!.status, 'delivered')
  assert.deepEqual((await readSlot(home.id)).garden, morning)
  let a = tomorrow(home.garden)
  let b = advanced.garden
  for (let day = 2; day <= 30; day++) {
    a = tomorrow(a)
    b = tomorrow(b)
  }
  assert.deepEqual(a, b)
  assert.equal(b.journal.filter((entry) => entry.type === 'delivery').length, 1)
})

test('checksums survive reordered keys, and damaged or incompatible files fail safely', async () => {
  const file = JSON.parse(await encodeGarden(fresh()))
  const reversed = Object.fromEntries(Object.entries(file).reverse())
  reversed.garden = Object.fromEntries(Object.entries(file.garden).reverse())
  assert.deepEqual(await decodeGarden(JSON.stringify(reversed, null, 2)), fresh())
  await assert.rejects(decodeGarden('{'), /intact/)
  await assert.rejects(decodeGarden(JSON.stringify({ ...file, schema: 999 })), /Unsupported/)
  await assert.rejects(decodeGarden(JSON.stringify({ ...file, format: 'other' })), /Tilth/)
  await assert.rejects(decodeGarden(JSON.stringify({ ...file, catalogHash: 'unknown' })), /catalog/)
  file.garden.name = 'Changed'
  await assert.rejects(decodeGarden(JSON.stringify(file)), /checksum/)
  // A freshly computed checksum cannot make an invalid state playable.
  await assert.rejects(decodeGarden(await encodeGarden({ ...fresh(), coins: -1 })))
  await assert.rejects(decodeGarden('é'.repeat(MAX_SAVE_BYTES / 2 + 1)), /32 MiB/)
  await assert.rejects(decodeGarden('['.repeat(200) + ']'.repeat(200)), /file/)
  await assert.rejects(decodeGarden('{"a":' + '['.repeat(200) + ']'.repeat(200) + '}'), /complex/)
})

for (const rainFed of [false, true])
  test(`a dense ${rainFed ? 'rain-fed' : 'legacy'} garden at the command limit can still be exported and restored`, async () => {
    let garden = rainFed ? createGarden({ ...fresh(), soil: 'loam' }) : fresh()
    function act(action: GameAction) {
      if (garden.revision === 5_000) return
      const id = String(garden.revision).padStart(96, 'z')
      garden = applyCommand(garden, { ...action, id })
    }
    for (let y = 0; y < 6; y += 2) {
      for (let x = 0; x < 12; x += 4) act({ type: 'build', x, y, kind: 'native', rotated: false })
    }
    while (garden.revision < 5_000) {
      if (!garden.beds.some((b) => b.plant) && !garden.lots.some((l) => l.remaining))
        act({ type: 'claimSeeds' })
      for (const [index, bed] of garden.beds.entries()) {
        const lot = garden.lots.find((l) => l.remaining)
        if (!bed.plant && lot) act({ type: 'plant', bedId: bed.id, lotId: lot.id })
        if (bed.plant?.stage === 'ready') act({ type: 'harvest', bedId: bed.id })
        if (!rainFed && garden.beds[index].plant) act({ type: 'water', bedId: bed.id })
      }
      act({ type: 'endDay' })
    }
    assert.deepEqual(await decodeGarden(await encodeGarden(garden)), garden)
    const copy = upgradeCopy(garden)
    assert.equal(copy.commands.length, 5_000 + 7)
    assert.deepEqual(await decodeGarden(await encodeGarden(copy)), copy)
    const continued = applyCommand(copy, { type: 'endDay', id: 'over' })
    assert.equal(continued.day, copy.day + 1)
    assert.deepEqual(await decodeGarden(await encodeGarden(continued)), continued)
  })

test('two writers race and only one commits, with the previous revision intact', async () => {
  const slot = await createSlot(fresh())
  const stale = await readSlot(slot.id)
  const attempts = await Promise.allSettled([
    commitSlot(slot, order(slot.garden)),
    commitSlot(stale, tomorrow(stale.garden)),
  ])
  const winner = attempts.find((attempt) => attempt.status === 'fulfilled')
  const loser = attempts.find((attempt) => attempt.status === 'rejected')
  assert.ok(winner && loser)
  assert.ok(loser.reason instanceof ConflictError)
  const saved = await readSlot(slot.id)
  assert.deepEqual(saved, winner.value)
  assert.deepEqual(saved.checkpoints, [slot.garden])
  await assert.rejects(commitSlot(saved, { ...saved.garden, worldId: 'another' }), /new slot/)
  await assert.rejects(readSlot('missing'), /backup/)
  assert.deepEqual(await readSlot(slot.id), saved)
})

test('an interruption after put succeeds still leaves the last good save untouched', async (t) => {
  const slot = await createSlot(fresh())
  const original = IDBObjectStore.prototype.put
  t.mock.method(IDBObjectStore.prototype, 'put', function (this: IDBObjectStore, value: unknown) {
    const put = original.call(this, value)
    put.addEventListener('success', () => this.transaction.abort(), { once: true })
    return put
  })
  await assert.rejects(commitSlot(slot, order(slot.garden)), /interrupted/)
  assert.deepEqual(await readSlot(slot.id), slot)
})

test('daily checkpoints rotate while keeping one previous action, and restore independently', async () => {
  let slot = await createSlot(fresh())
  for (let i = 0; i < 5; i++) slot = await commitSlot(slot, tomorrow(slot.garden))
  assert.deepEqual(
    slot.checkpoints.map((g) => g.day),
    [5, 4, 3],
  )
  slot = await commitSlot(slot, order(slot.garden))
  slot = await commitSlot(slot, slot.garden)
  assert.deepEqual(
    slot.checkpoints.map((g) => g.day),
    [6, 5, 4, 3],
  )
  const restored = await createSlot(slot.checkpoints[0]!)
  assert.equal(restored.garden.coins, 250)
  assert.equal((await readSlot(slot.id)).garden.coins, 246)
})
