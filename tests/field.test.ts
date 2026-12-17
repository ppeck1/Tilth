import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import 'fake-indexeddb/auto'
import {
  applyCommand,
  balance,
  createDemo,
  createGarden,
  forecast,
  groundCover,
  observe,
  soilProfiles,
  validateGarden,
  waterHistory,
  weather,
  topics,
  type GameAction,
  type Garden,
  type Soil,
} from '../src/core/index.ts'
import { commitSlot, createSlot, decodeGarden, encodeGarden, readSlot } from '../src/storage/index.ts'

const play = (g: Garden, a: GameAction) => applyCommand(g, { ...a, id: 'act-' + g.revision })
const next = (g: Garden) => play(g, { type: 'endDay' })
function fresh(soil: Soil = 'loam', region: Garden['region'] = 'columbus') {
  const g = createGarden({ name: 'Field test', region, soil, worldId: 'field' })
  return play(g, { type: 'build', x: 0, y: 0, kind: 'native', rotated: false })
}

test('seven-day scenarios match the weather experienced, independent of views and decisions', () => {
  for (const region of ['columbus', 'orlando'] as const) {
    let g = fresh('loam', region)
    const frozen = structuredClone(g)
    const week = forecast(g)
    assert.equal(week.length, 7)
    assert.deepEqual(g, frozen)
    assert.deepEqual(week, forecast(play(g, { type: 'claimSeeds' })))
    for (const day of week) {
      assert.deepEqual(day, weather(g, g.day))
      assert.ok(day.high >= day.low && day.rain >= 0)
      const b = g.beds[0]
      const expected = balance(g, b)
      assert.equal(expected.available + expected.overflow, b.moisture! + day.rain)
      assert.equal(expected.left + expected.used + expected.weeds, expected.available)
      assert.equal(waterHistory(g, b).at(-1)?.rain, 0)
      g = next(g)
      assert.equal(g.beds[0].moisture, expected.left)
      assert.equal(waterHistory(g, g.beds[0]).at(-2)?.rain, day.rain)
    }
    assert.equal(waterHistory(g, g.beds[0]).length, 7)
    assert.deepEqual(validateGarden(g), g)
  }
  assert.notDeepEqual(forecast(fresh()), forecast(fresh('loam', 'orlando')))
  assert.throws(() => fresh('peat' as Soil), /soil/)
})
test('water meter separates plot history, partial days, retained water, heat and drainage', () => {
  const retained = []
  for (const soil of ['sand', 'loam', 'clay'] as const) {
    const p = soilProfiles[soil]
    assert.equal(p.sand + p.clay + p.silt, 100)
    let g = fresh(soil)
    g = play(g, { type: 'water', bedId: g.beds[0].id })
    assert.equal(g.beds[0].moisture, Math.min(6, p.capacity))
    assert.equal(waterHistory(g, g.beds[0])[0].hand, true)
    assert.throws(() => play(g, { type: 'water', bedId: g.beds[0].id }), /already/)
    g = next(g)
    retained.push(g.beds[0].moisture)
    g = play(g, { type: 'build', x: 4, y: 0, kind: 'native', rotated: false })
    assert.deepEqual(waterHistory(g, g.beds[1]), [{ day: 2, hand: false, rain: 0 }])
    assert.equal(waterHistory(g, g.beds[0]).length, 2)
  }
  assert.deepEqual(retained, [2, 13, 8])
  const hot = fresh('loam', 'orlando')
  const bed = { ...hot.beds[0], moisture: 10 }
  assert.equal(balance(hot, bed, 120).used, 5)
  assert.equal(balance(fresh(), bed).used, 3)
})
test('a cold night pauses the tomato separately from water, then a mild night resumes it', () => {
  const g = createDemo()
  assert.equal(g.beds[1].plant?.progress, 0)
  assert.ok(g.beds[1].moisture! >= 3)
  assert.match(g.journal.at(-1)!.text, /25°F/)
  const morning = next(g)
  assert.equal(morning.beds[1].plant?.progress, 1)
  assert.equal(g.beds[0].plant?.stage, 'ready')
})
test('a volunteer mat carries over to a new crop and only competes for available water', () => {
  const old = next(createDemo())
  assert.equal(groundCover(old.beds[0]), 'mat')
  let g = play(old, { type: 'harvest', bedId: 'first' })
  g = play(g, { type: 'plant', bedId: 'first', lotId: 'featured' })
  assert.equal(groundCover(g.beds[0]), 'mat')
  const pulled = play(g, { type: 'weed', bedId: 'first' })
  assert.equal(groundCover(pulled.beds[0]), 'bare')
  assert.equal(groundCover(g.beds[0]), 'mat')
  assert.throws(() => play(pulled, { type: 'weed', bedId: 'first' }), /No visible/)
  const withMat = balance(g, { ...g.beds[0], moisture: 3 })
  const withoutMat = balance(pulled, { ...pulled.beds[0], moisture: 3 })
  assert.equal(withMat.grows, false)
  assert.equal(withoutMat.grows, true)
  assert.equal(withMat.weeds, 1)
  assert.equal(withMat.left, 0)
  assert.equal(balance(g, { ...g.beds[0], moisture: 0 }).weeds, 0)
  assert.equal(next(pulled).beds[0].moisture!, next(g).beds[0].moisture! + 1)
  assert.deepEqual(validateGarden(pulled), pulled)
})
test('lens notes and canned replies stay attached to this planting and save, without advancing time', async () => {
  let g = createDemo()
  const before = structuredClone(g)
  assert.equal(observe(g, g.beds[0]).sign, 'clusters')
  assert.equal(observe(g, g.beds[1]).sign, 'spots')
  assert.ok(observe(g, g.beds[1]).ground)
  assert.deepEqual(before, g)
  const observeFirst = { type: 'inspect', bedId: 'first', plantingId: 'plant-first' } as const
  g = play(g, observeFirst)
  assert.equal(observe(g, g.beds[0]).logged, true)
  assert.throws(() => play(g, observeFirst), /already/i)
  assert.throws(() => play(g, { ...observeFirst, plantingId: 'plant-second' }), /no longer/)
  assert.throws(() => play(g, { type: 'message', topic: 'made-up' } as unknown as GameAction), /listed/)
  const ask = { type: 'message', topic: topics[0].id } as const
  g = play(g, ask)
  assert.throws(() => play(g, ask), /already/)
  assert.deepEqual(g.beds, before.beds)
  assert.equal(g.day, before.day)
  assert.equal(g.coins, before.coins)
  const slot = await createSlot(g)
  const loaded = await decodeGarden(await encodeGarden((await readSlot(slot.id)).garden))
  assert.deepEqual(loaded, g)
  const replanted = play(play(loaded, { type: 'harvest', bedId: 'first' }), {
    type: 'plant',
    bedId: 'first',
    lotId: 'featured',
  })
  assert.throws(() => play(replanted, observeFirst), /no longer/)
  assert.equal(observe(replanted, replanted.beds[0]).sign, 'seed')
  assert.equal(observe(replanted, replanted.beds[0]).logged, false)
  assert.deepEqual(validateGarden(replanted), replanted)
  const tampered = structuredClone(loaded)
  tampered.beds[0].moisture!++
  assert.throws(() => validateGarden(tampered), /history/)
})
for (const version of [1, 3])
  test(`planted v${version} downloads, slots and checkpoints retain their original rules and identity`, async () => {
    const raw = readFileSync(new URL(`./fixtures/planted-v${version}.json`, import.meta.url), 'utf8')
    const original = await decodeGarden(raw)
    if (version === 1) {
      assert.equal(original.soil, undefined)
      assert.equal(next(original).beds[1].plant?.progress, original.beds[1].plant?.progress)
    } else {
      assert.ok(original.beds[0].plants?.length)
      assert.equal(original.seedbeds, undefined)
    }
    const slot = await createSlot(original)
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open('tilth', 1)
      open.onsuccess = () => resolve(open.result)
      open.onerror = () => reject(open.error)
    })
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('slots', 'readwrite')
      tx.objectStore('slots').put({
        ...slot,
        catalog: '1.0.0',
        simulation: version + '.0.0',
        checkpoints: [original],
      })
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    })
    db.close()
    const old = await readSlot(slot.id)
    await assert.rejects(commitSlot(old, next(original)), /new slot/)
    const candidate =
      version === 3
        ? applyCommand(old.checkpoints[0], { type: 'adopt', id: 'converted' })
        : old.checkpoints[0]
    const copy = await createSlot(candidate)
    assert.notEqual(copy.id, old.id)
    await commitSlot(copy, next(candidate))
    assert.deepEqual(await readSlot(slot.id), old)
    assert.deepEqual(await decodeGarden(await encodeGarden(original)), original)
    assert.throws(() => validateGarden(createDemo(), true), /older save/)
  })
