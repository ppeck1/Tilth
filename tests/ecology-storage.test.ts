import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import 'fake-indexeddb/auto'
import {
  applyCommand,
  availableStock,
  createDemo,
  validateGarden,
  type Garden,
} from '../src/core/index.ts'
import {
  commitSlot,
  createSlot,
  decodeGarden,
  encodeGarden,
  readSlot,
  type Slot,
} from '../src/storage/index.ts'
import { copyChanges, upgradeCopy } from '../src/ui/gardenCopy.ts'

const source = (v: number) =>
  readFileSync(new URL(`./fixtures/planted-v${v}.json`, import.meta.url), 'utf8')
const next = (g: Garden) => applyCommand(g, { id: 'next-' + g.day, type: 'endDay' })

test('v1–8 copies replay only missing upgrades and leave the original records intact', async () => {
  const steps = ['expand', 'adopt', 'season', 'living', 'memory', 'ecology', 'flowers']
  for (let v = 1; v <= 8; v++) {
    const old = await decodeGarden(source(v))
    const original = structuredClone(old)
    const copy = upgradeCopy(old)
    assert.deepEqual(old, original)
    assert.equal(copy.ecology, true)
    assert.equal(copy.flowers, true)
    assert.equal(copy.day, old.day)
    assert.equal(copy.worldId, old.worldId)
    assert.deepEqual(copy.journal.slice(0, old.journal.length), old.journal)
    assert.deepEqual(
      copy.commands.slice(old.commands.length).map((c) => c.type),
      steps.slice(Math.max(0, v - 2)),
    )
    if (v < 8) assert.match(copyChanges(old), /Aphids and lady beetles/)
    assert.match(copyChanges(old), /Garden Zinnia/)
    assert.equal(copyChanges(copy), '')
    assert.strictEqual(upgradeCopy(copy), copy)
    assert.throws(() => validateGarden(copy, 'v8'), /older/)
    assert.deepEqual(await decodeGarden(await encodeGarden(copy)), copy)
  }
  assert.equal(createDemo().ecology, undefined)
})

for (const version of [7, 8])
  test(`a v${version} slot and its checkpoints stay read-only when a new home is opened from one`, async (t) => {
    const checkpoint = await decodeGarden(source(version))
    const head = next(checkpoint)
    const add = IDBObjectStore.prototype.add
    t.mock.method(
      IDBObjectStore.prototype,
      'add',
      function (this: IDBObjectStore, slot: Slot) {
        return add.call(this, {
          ...slot,
          catalog: '1.0.0',
          simulation: version + '.0.0',
          checkpoints: [checkpoint],
        })
      },
      { times: 1 },
    )
    const original = await createSlot(head)
    assert.equal(original.simulation, version + '.0.0')
    await assert.rejects(commitSlot(original, next(head)), /older garden/)
    const copy = await createSlot(upgradeCopy(original.checkpoints[0]))
    assert.notEqual(copy.id, original.id)
    assert.equal(copy.simulation, '9.0.0')
    assert.equal(copy.garden.day, checkpoint.day)
    await commitSlot(copy, next(copy.garden))
    assert.deepEqual(await readSlot(original.id), original)
  })

test('a v8 garden retains its insects and only the new copy can order flowers', async () => {
  const old = await decodeGarden(source(8))
  const order = { id: 'packet', type: 'order', productId: 'garden-zinnia-seed', quantity: 1 } as const
  assert.equal(availableStock(old, order.productId), 0)
  assert.throws(() => applyCommand(old, order), /zinnias/)
  const copy = upgradeCopy(old)
  assert.ok(old.beds.some((b) => b.plants?.some((p) => p.colony)))
  assert.deepEqual(copy.beds, old.beds)
  const ordered = applyCommand(copy, order)
  assert.equal(availableStock(ordered, order.productId), availableStock(copy, order.productId) - 1)
  const backup = await encodeGarden(ordered)
  assert.deepEqual(await decodeGarden(backup), ordered)
  const current = JSON.parse(backup)
  const prior = JSON.parse(source(8))
  assert.equal(current.schema, 9)
  assert.equal(current.catalog, '2.0.0')
  assert.notEqual(current.catalogHash, prior.catalogHash)
  await assert.rejects(
    decodeGarden(JSON.stringify({ ...prior, catalogHash: current.catalogHash })),
    /nursery catalog/,
  )
  await assert.rejects(
    decodeGarden(JSON.stringify({ ...current, catalogHash: prior.catalogHash })),
    /nursery catalog/,
  )
})

test('v7 practice clusters remain history, active treatment carries over and new counts replay', async () => {
  const old = await decodeGarden(source(7))
  assert.doesNotMatch(copyChanges(old), /Phosphorus/)
  const copy = upgradeCopy(old)
  assert.match(copy.journal.find((e) => e.type === 'inspect')!.text, /Practice observation/)
  assert.ok(!copy.journal.some((e) => e.scout))
  assert.equal(copy.beds[0].plants![0].colony, undefined)
  assert.deepEqual(copy.beds, old.beds)
  assert.equal(copy.beds[0].treatment?.item, 'pyrethroid')
  const logged = applyCommand(next(copy), { id: 'revisit', type: 'logPlot', bedId: 'plot' })
  const entry = logged.journal.find((e) => e.scout)
  assert.ok(entry?.scout)
  assert.equal(entry.day, old.day + 1)
  assert.deepEqual(await decodeGarden(await encodeGarden(logged)), logged)
  entry.scout.aphids++
  await assert.rejects(decodeGarden(await encodeGarden(logged)), /history/)
})

// Small authentic histories using the optional replay-only journal format.
for (const version of [7, 8])
  test(`v${version} compact backups verify their journal and reject later features`, async () => {
    function hash(value: unknown) {
      const text = JSON.stringify(value, (_, v) =>
        !v || typeof v !== 'object' || Array.isArray(v)
          ? v
          : Object.fromEntries(
              Object.keys(v)
                .sort()
                .map((k) => [k, v[k]]),
            ),
      )
      return createHash('sha256').update(text).digest('hex')
    }
    const { garden, checksum, ...payload } = JSON.parse(source(version))
    assert.equal(typeof checksum, 'string')
    const { journal, ...state } = garden
    const backup = { ...payload, garden: state, journalMode: 'replay', journalHash: hash(journal) }
    const signed = () => JSON.stringify({ ...backup, checksum: hash(backup) })
    assert.deepEqual(await decodeGarden(signed()), garden)
    const future = version === 7 ? 'ecology' : 'flowers'
    state[future] = true
    await assert.rejects(decodeGarden(signed()), /older/)
    delete state[future]
    backup.journalHash = 'changed'
    await assert.rejects(decodeGarden(signed()), /journal could not be reconstructed/)
  })
