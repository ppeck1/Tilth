import assert from 'node:assert/strict'
import test from 'node:test'
import 'fake-indexeddb/auto'
import { createGarden, foodPicks, validateGarden, type Garden } from '../src/core/index.ts'
import { nutrientPools } from '../src/core/nutrients.ts'
import {
  commitSlot,
  createSlot,
  decodeGarden,
  encodeGarden,
  readSlot,
  recoveryOptions,
} from '../src/storage/index.ts'
import { act, bedId, days } from './flowering.ts'

function home(resilient = false) {
  let g = createGarden({
    worldId: 'reserve-save',
    name: 'Root row',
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
    stewardship: true,
    ...(resilient ? { resilient: true as const } : {}),
  })
  g = act(g, { type: 'build', kind: 'native', x: 0, y: 0, rotated: false }, bedId)
  return act(g, { type: 'build', kind: 'raised', x: 4, y: 0, rotated: false }, 'raised')
}

// Reach genuine low supplies through planting. Keep a live crop, a picked
// root and a pending sample in the older garden when rules change.
function plantedHome(resilient = false) {
  let g = act(home(resilient), { type: 'routine', bedId, routine: { mode: 'assisted' } })
  g = act(g, { type: 'purchase', item: 'kit' })
  g = act(g, { type: 'purchase', item: 'kit' })
  g = act(g, { type: 'order', productId: 'cherry-belle-seed', quantity: 3 }, 'packet')
  g = days(g, 1)
  for (let i = 0; i < 36; i++) {
    g = act(g, {
      type: 'plant',
      bedId,
      lotId: 'packet',
      spot: { xIn: 6 + 10 * (i % 9), yIn: 6 + 12 * Math.floor(i / 9), depthIn: 0.5 },
    })
  }
  const ready = () => g.beds[0].plants!.find((p) => p.stage === 'ready')
  for (let n = 0; n < 60 && !ready(); n++) g = days(g, 1)
  assert.ok(ready())
  g = act(g, { type: 'harvest', bedId, plantingId: ready()!.id })
  assert.ok(g.beds[0].plants!.length)
  assert.ok(g.beds[0].potassium!.available < 14)
  return act(g, { type: 'sample', bedId, lab: true })
}
const upgrade = (g: Garden) => act(g, { type: 'resilient' }, 'upgrade')
const roundTrip = async (g: Garden) => decodeGarden(await encodeGarden(g))

function checkInitial(g: Garden) {
  for (const bed of g.beds)
    for (const [pool] of nutrientPools(bed)) {
      assert.ok(Number.isFinite(pool.initialReserve) && pool.initialReserve! > 0)
      assert.equal(pool.reserve, pool.initialReserve)
    }
}

test('a Living Garden copy keeps the active v0.18 crop, pending report and harvest history intact', async () => {
  const original = await createSlot(plantedHome())
  const before = structuredClone(original)
  const upgraded = upgrade(original.garden)
  assert.equal(upgraded.day, original.garden.day)
  assert.equal(upgraded.worldId, original.garden.worldId)
  assert.deepEqual(foodPicks(upgraded), foodPicks(original.garden))
  assert.deepEqual(upgraded.beds[0].plants, original.garden.beds[0].plants)
  const older = upgraded.beds[0].plants!.find((p) => p.shortfall)
  assert.ok(older)
  assert.equal(older.gaps, undefined)
  assert.deepEqual(upgraded.journal.slice(0, -1), original.garden.journal)
  checkInitial(upgraded)
  const copy = await createSlot(upgraded)
  assert.notEqual(copy.id, original.id)
  const grown = days(copy.garden, 12)
  const sample = act(grown, { type: 'sample', bedId })
  const current = days(sample, 5)
  assert.deepEqual(current.samples![0], before.garden.samples![0])
  assert.equal(current.samples![0].potassium!.reserve, undefined)
  assert.deepEqual(current.samples![1].potassium, grown.beds[0].potassium)
  assert.ok(current.beds[0].potassium!.reserve! < upgraded.beds[0].potassium!.reserve!)
  assert.deepEqual(await roundTrip(current), current)
  assert.deepEqual(await roundTrip(before.garden), before.garden)
  assert.deepEqual(await readSlot(original.id), before)
  assert.deepEqual(original, before)
  assert.strictEqual(upgrade(current), current)
  assert.throws(() => act(current, { type: 'resilient' }))
})

test('element-specific shortages survive a current save and cannot be rewritten on import', async () => {
  const g = plantedHome(true)
  const before = structuredClone(g)
  const archived = await createSlot(g)
  const next = days(archived.garden, 6)
  const resumed = await readSlot(archived.id)
  assert.deepEqual(days(resumed.garden, 6), next)
  assert.deepEqual(resumed.garden, before)
  assert.deepEqual(g, before)
  const forged = await roundTrip(g)
  const crop = forged.beds[0].plants!.find((p) => p.gaps)
  assert.ok(crop?.gaps)
  assert.ok(crop.peakLimitation! > 0)
  crop.gaps[2] += 0.5
  await assert.rejects(roundTrip(forged), /history/)
})

test('new and upgraded homes initialize reserves exactly once, including plots built later', async () => {
  const fresh = home(true)
  const converted = upgrade(home())
  assert.deepEqual(converted.beds, fresh.beds)
  for (const g of [fresh, converted]) {
    const expanded = act(g, { type: 'build', kind: 'native', x: 8, y: 0, rotated: false })
    checkInitial(expanded)
    const saved = await roundTrip(expanded)
    assert.deepEqual(days(saved, 7), days(expanded, 7))
    const forged = structuredClone(saved)
    const pool = forged.beds[0].phosphorus!
    pool.reserve! -= 0.5
    pool.available += 0.5
    // Even a conserved total and freshly computed checksum must not
    // legitimize an early release or a changed starting stock.
    await assert.rejects(roundTrip(forged), /history/)
    await assert.rejects(createSlot(forged), /history/)
    const missing = structuredClone(saved)
    delete missing.beds[1].potassium!.reserve
    delete missing.beds[1].potassium!.initialReserve
    assert.throws(() => validateGarden(missing), /history/)
  }
})

function notes(g: Garden, target: number) {
  while (g.revision < target) g = act(g, { type: 'logPlot', bedId, note: 'Plot record ' + g.revision })
  return g
}

test('compact checkpoints straddling conversion recover independently after corruption', async (t) => {
  const old = await createSlot(notes(home(), 511))
  const copy = await createSlot(old.garden)
  const changed = await commitSlot(copy, days(upgrade(copy.garden), 1))
  const saved = await commitSlot(changed, days(changed.garden, 1))
  const reopened = await readSlot(saved.id)
  assert.deepEqual(reopened.checkpoints, [changed.garden, old.garden])
  assert.equal(reopened.checkpoints[1].resilient, undefined)
  checkInitial(reopened.checkpoints[0])
  // Damage the stored head and only its most recent recovery snapshot.
  const put = IDBObjectStore.prototype.put
  t.mock.method(
    IDBObjectStore.prototype,
    'put',
    function (
      this: IDBObjectStore,
      raw: {
        garden: Garden
        checkpoints: { state: Garden }[]
      },
    ) {
      const damaged = structuredClone(raw)
      damaged.garden.beds[0].nutrition!.reserve!++
      damaged.checkpoints[0].state.beds[1].potassium!.initialReserve!++
      return put.call(this, damaged)
    },
    { times: 1 },
  )
  await commitSlot(reopened, days(reopened.garden, 1))
  await assert.rejects(readSlot(saved.id), /history/)
  // The two surviving mornings come from different rule sets. Opening the
  // older one in a new slot must leave both originals untouched.
  const candidates = await recoveryOptions(saved.id)
  assert.deepEqual(candidates, [changed.garden, old.garden])
  const recovered = await createSlot(upgrade(candidates[1]))
  assert.deepEqual(days(recovered.garden, 1), changed.garden)
  assert.deepEqual(await readSlot(old.id), old)
  await assert.rejects(readSlot(saved.id), /history/)
})

test('a paged backup replays partial release progress through the next transfer', async () => {
  let g = upgrade(plantedHome())
  for (let i = 0; i < 30 && !g.beds[0].potassium!.releaseTicks; i++) g = days(g, 1)
  assert.ok(g.beds[0].potassium!.releaseTicks)
  const before = notes(g, 5001)
  const text = await encodeGarden(before)
  const backup = JSON.parse(text)
  assert.equal(backup.journalMode, 'replay')
  assert.equal(backup.historyPages.length, 2)
  const restored = await decodeGarden(text)
  assert.deepEqual(restored, before)
  const next = days(restored, 12)
  assert.ok(next.beds[0].potassium!.reserve! < before.beds[0].potassium!.reserve!)
  assert.deepEqual(next, days(before, 12))
  const forged = structuredClone(restored)
  forged.beds[0].potassium!.releaseTicks!++
  await assert.rejects(roundTrip(forged), /history/)
})
