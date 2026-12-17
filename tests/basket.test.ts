import { test } from 'node:test'
import assert from 'node:assert/strict'
import { foodPicks, offers, practiceGarden, createDemo } from '../src/core/index.ts'
import { act, days, bedId, mature } from './flowering.ts'
import { encodeGarden, decodeGarden } from '../src/storage/codec.ts'

test('house and farm stand agree across distinct same-day picks, sales, aging and restore', async () => {
  const g = practiceGarden()
  assert.equal(g.beds[3].plants?.[0].stage, 'ready')
  assert.deepEqual(
    g.trays?.map((p) => g.day - p.started),
    [53, 21, 9, 0],
  )
  const second = act(g, { type: 'harvest', bedId: 'roots', plantingId: 'roots-72' })
  const items = foodPicks(second)
  assert.equal(items.length, 2)
  assert.deepEqual(
    items.map((p) => p.stockId),
    offers(second)
      .filter((r) => r.source === 'harvest')
      .map((r) => r.stockId),
  )
  const sold = act(second, { type: 'sell', source: 'harvest', stockId: items[1].stockId, quantity: 1 })
  assert.deepEqual(
    foodPicks(sold).map((p) => p.sold),
    [false, true],
  )
  const last = days(sold, 6)
  assert.ok(foodPicks(last)[0].marketable)
  const old = await decodeGarden(await encodeGarden(days(last, 1)))
  const stored = foodPicks(old).filter((p) => !p.sold)
  assert.deepEqual(
    stored.map((p) => p.stockId),
    [items[0].stockId],
  )
  assert.ok(!stored[0].marketable)
  assert.ok(!offers(old).some((p) => p.source === 'harvest'))
})

test('a Roma pick used for seed is never credited as food', () => {
  const g = days(
    act(act(mature(1, true, true), { type: 'flowers' }), {
      type: 'routine',
      bedId,
      routine: { mode: 'assisted' },
    }),
    3,
  )
  const pick = { bedId, plantingId: 'crop0' }
  assert.equal(foodPicks(act(g, { type: 'harvest', ...pick }))[0].unit, 'pick')
  const seed = act(g, { type: 'saveSeed', ...pick })
  assert.deepEqual(foodPicks(seed), [])
  assert.deepEqual(foodPicks(days(seed, 6)), [])
})

test('classic garden harvests can be browsed without enabling the stand', () => {
  const g = act(createDemo(), { type: 'harvest', bedId: 'first' })
  const [pick] = foodPicks(g)
  assert.equal(pick.plot, 1)
  assert.ok(!pick.marketable && !pick.sold)
})
