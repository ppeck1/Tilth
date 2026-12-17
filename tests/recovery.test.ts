import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import 'fake-indexeddb/auto'
import { applyCommand, createGarden, type Garden } from '../src/core/index.ts'
import {
  commitSlot,
  createSlot,
  decodeGarden,
  encodeGarden,
  listSlots,
  slotEntries,
  readSlot,
  recoveryOptions,
  type Slot,
} from '../src/storage/index.ts'

const seed = () =>
  createGarden({
    worldId: 'recover',
    name: 'Window box',
    soil: 'loam',
    region: 'orlando',
    layout: 'plots',
    seedbeds: true,
    seasonal: true,
    living: true,
    memory: true,
    ecology: true,
    flowers: true,
    lifelike: true,
  })
const sleep = (g: Garden) => applyCommand(g, { type: 'endDay', id: 'sleep-' + g.day })

function alter(id: string, mutate: (value: Slot) => void) {
  return new Promise<void>((resolve, reject) => {
    const db = indexedDB.open('tilth', 1)
    db.onsuccess = () => {
      const tx = db.result.transaction('slots', 'readwrite')
      const store = tx.objectStore('slots')
      const entry = store.get(id)
      entry.onsuccess = () => {
        mutate(entry.result)
        store.put(entry.result)
      }
      tx.onabort = () => reject(tx.error)
      tx.oncomplete = () => {
        db.result.close()
        resolve()
      }
    }
  })
}

test('v1–8 full saves can include the current action and an earlier checkpoint together', async () => {
  for (let version = 1; version <= 8; version++) {
    const fixture = new URL(`./fixtures/planted-v${version}.json`, import.meta.url)
    const previous = await decodeGarden(readFileSync(fixture, 'utf8'))
    const current = sleep(previous)
    const slot = await createSlot(current)
    await alter(slot.id, (raw) => {
      Object.assign(raw, {
        simulation: version + '.0.0',
        catalog: '1.0.0',
        checkpoints: [current, previous],
      })
    })
    const opened = await readSlot(slot.id)
    assert.deepEqual(opened.checkpoints, [current, previous])
    await assert.rejects(commitSlot(opened, sleep(current)), /older garden/)
    await alter(slot.id, (raw) => {
      raw.checkpoints[0].coins++
    })
    await assert.rejects(readSlot(slot.id), /does not match/)
    assert.deepEqual(await recoveryOptions(slot.id), [current, previous])
  }
})

test('an unreadable garden stays isolated while verified checkpoints can be exported and forked', async () => {
  const healthy = await createSlot(seed())
  const home = await createSlot(seed())
  const second = await commitSlot(home, sleep(home.garden))
  const third = await commitSlot(second, sleep(second.garden))
  await alter(third.id, (raw) => {
    Reflect.deleteProperty(raw, 'garden')
  })
  assert.equal((await slotEntries()).find((s) => s.id === third.id)?.slot, undefined)
  assert.deepEqual(
    (await listSlots()).find((s) => s.id === healthy.id),
    healthy,
  )
  await assert.rejects(readSlot(third.id))
  const options = await recoveryOptions(third.id)
  assert.deepEqual(options, [second.garden, home.garden])
  const backup = await encodeGarden(options[0])
  const fork = await createSlot(await decodeGarden(backup))
  assert.deepEqual(fork.garden, second.garden)
  assert.notEqual(fork.id, third.id)
  await assert.rejects(readSlot(third.id))
  assert.deepEqual(await readSlot(healthy.id), healthy)
})

test('an invalid checkpoint cannot be opened and does not cost the latest healthy day', async () => {
  const first = await createSlot(seed())
  const second = await commitSlot(first, sleep(first.garden))
  await alter(second.id, (raw) => {
    raw.checkpoints[0].coins++
  })
  await assert.rejects(readSlot(second.id), /does not match/)
  assert.deepEqual(await recoveryOptions(second.id), [second.garden])
  await alter(second.id, (raw) => {
    raw.garden.coins++
  })
  assert.deepEqual(await recoveryOptions(second.id), [])
  const count = (await listSlots()).length
  await assert.rejects(createSlot({ ...seed(), coins: -1 }))
  assert.equal((await listSlots()).length, count)
})

test('long slot recovery uses only verified history before the damaged command', async () => {
  let g = seed()
  while (g.revision < 512) g = sleep(g)
  const first = await createSlot(g)
  const second = await commitSlot(first, sleep(g))
  const third = await commitSlot(second, sleep(second.garden))
  await alter(third.id, (raw) => {
    raw.garden.commands.pop()
  })
  await assert.rejects(readSlot(third.id), /history/)
  assert.deepEqual(await recoveryOptions(third.id), [second.garden, first.garden])
  await alter(third.id, (raw) => {
    raw.garden.commands.pop()
  })
  assert.deepEqual(await recoveryOptions(third.id), [first.garden])
  await alter(third.id, (raw) => {
    raw.garden.commands[1] = raw.garden.commands[0]
  })
  assert.deepEqual(await recoveryOptions(third.id), [])
})
