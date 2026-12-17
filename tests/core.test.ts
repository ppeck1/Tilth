import assert from 'node:assert/strict'
import test from 'node:test'
import {
  applyCommand,
  availableStock,
  canClaimSeeds,
  canPlace,
  createDemo,
  createGarden,
  dateLabel,
  gardenYear,
  productFor,
  products,
  seasonLabel,
  validateGarden,
  type Command,
  type Garden,
} from '../src/core/index.ts'

const fresh = () => createGarden({ worldId: 'home', name: 'Back steps', region: 'columbus' })
const next = (state: Garden) => applyCommand(state, { id: `sleep-${state.day}`, type: 'endDay' })
const patch = { id: 'bed', type: 'build', x: 0, y: 0, rotated: false, kind: 'native' } as const
const purchase = { id: 'buy', type: 'order', productId: 'cherry-belle-seed', quantity: 1 } as const

test('a packet preview, empty morning and full year need no purchase or planting', () => {
  let home = fresh()
  assert.equal(seasonLabel(home.day), 'Spring 1')
  assert.equal(dateLabel(home.day), 'March 20')
  assert.equal(home.coins, 250)
  assert.equal(productFor(purchase.productId).price, 4)
  assert.deepEqual(home.journal, [])
  assert.deepEqual(home.beds, [])
  home = next(home)
  assert.equal(home.coins, 250)
  assert.equal(home.day, 2)
  while (home.day < 366) home = next(home)
  assert.equal(gardenYear(home.day), 2)
  assert.equal(seasonLabel(home.day), 'Spring 1')
  assert.equal(home.coins, 250 + 4 * 30)
  assert.deepEqual(home.orders, [])
  assert.deepEqual(validateGarden(home), home)
  assert.equal(dateLabel(712), 'February 29')
  assert.equal(gardenYear(712), 2)
  assert.equal(seasonLabel(732), 'Spring 1')
})

test('preview and rotation use the same bounds and collision checks as construction', () => {
  const home = fresh()
  const placed = applyCommand(home, { ...patch, kind: 'raised' })
  assert.equal(placed.coins, 130)
  assert.deepEqual(home, fresh())
  assert.equal(canPlace(placed, 3, 1, true), false)
  assert.equal(canPlace(placed, 4, 0, true), true)
  assert.equal(canPlace(placed, 10, 2, false), false)
  assert.equal(canPlace(placed, 10, 2, true), true)
  for (const [x, y] of [
    [0, 0],
    [1, -1],
    [10, 3],
    [5.5, 0],
    [NaN, 1],
  ]) {
    assert.throws(() => applyCommand(placed, { ...patch, id: 'second', x, y, rotated: true }))
  }
  const again = applyCommand(placed, { ...patch, id: 'second', x: 4, kind: 'raised' })
  assert.equal(again.coins, 10)
  assert.throws(() => applyCommand(again, { ...patch, id: 'third', x: 8, kind: 'raised' }))
  assert.equal(applyCommand(again, { ...patch, id: 'third', x: 8 }).coins, 10)
})

test('reservations debit once, refund once and cannot exceed stock or wallet', () => {
  const home = fresh()
  const stock = availableStock(home, purchase.productId)
  for (const quantity of [0, -1, 0.5, Infinity, NaN, stock + 1]) {
    assert.throws(() => applyCommand(home, { ...purchase, quantity }))
  }
  assert.throws(() => applyCommand(home, { ...purchase, dueDay: 3 }))
  const ordered = applyCommand(home, { ...purchase, quantity: stock })
  assert.equal(availableStock(ordered, purchase.productId), 0)
  assert.equal(ordered.coins, 250 - 4 * stock)
  assert.equal(applyCommand(ordered, purchase), ordered)
  assert.throws(() => applyCommand(ordered, { ...purchase, id: 'again' }))
  const cancel = { id: 'refund', type: 'cancel', orderId: purchase.id } as const
  const refunded = applyCommand(ordered, cancel)
  assert.equal(refunded.coins, 250)
  assert.equal(applyCommand(refunded, cancel), refunded)
  assert.equal(availableStock(refunded, purchase.productId), stock)
  assert.throws(() => applyCommand(refunded, { ...cancel, id: 'refund-2' }))
  assert.deepEqual(next(refunded).lots, [])
  assert.equal(ordered.orders[0].status, 'pending')
})

test('prepaid seed and scheduled live starts arrive on distinct mornings in distinct lots', () => {
  const home = applyCommand(applyCommand(fresh(), { ...patch, kind: 'raised' }), purchase)
  const paid = applyCommand(home, {
    id: 'tomatoes',
    type: 'order',
    productId: 'italian-roma-bush-start',
    quantity: 2,
    dueDay: 4,
  })
  assert.equal(paid.coins, 98)
  assert.equal(paid.lots.length, 0)
  const arrived = next(paid)
  assert.equal(arrived.lots.length, 1)
  assert.equal(arrived.lots[0].remaining, 12)
  assert.equal(arrived.orders[1].status, 'pending')
  assert.throws(() => applyCommand(arrived, { type: 'cancel', id: 'cancel', orderId: 'buy' }))
  assert.equal(applyCommand(arrived, { type: 'endDay', id: 'sleep-1' }), arrived)
  const delivered = next(next(arrived))
  assert.equal(delivered.coins, 98)
  assert.equal(delivered.lots[1].remaining, 2)
  assert.equal(delivered.lots[1].productId, 'italian-roma-bush-start')
  const planted = applyCommand(delivered, { type: 'plant', id: 'start', bedId: 'bed', lotId: 'tomatoes' })
  assert.equal(planted.beds[0].plant?.stage, 'growing')
  assert.equal(planted.lots[1].remaining, 1)
  assert.equal(planted.lots[0].remaining, 12)
  assert.deepEqual(validateGarden(planted), planted)
})

test('zero coins allow a patch and a free packet, with no extra refill', () => {
  let home = applyCommand(fresh(), { ...patch, kind: 'raised' })
  home = applyCommand(home, { ...patch, kind: 'raised', x: 4, id: 'bed2' })
  home = applyCommand(home, purchase)
  home = applyCommand(home, { ...purchase, productId: 'italian-roma-bush-seed', id: 'roma' })
  assert.equal(home.coins, 0)
  assert.throws(() => applyCommand(home, { ...purchase, id: 'debt' }))
  assert.ok(canClaimSeeds(home))
  home = applyCommand(home, { ...patch, x: 8, id: 'free' })
  home = applyCommand(home, { id: 'gift', type: 'claimSeeds' })
  assert.equal(home.coins, 0)
  assert.equal(home.lots[0].source, 'community')
  assert.ok(!canClaimSeeds(home))
  assert.throws(() => applyCommand(home, { id: 'gift2', type: 'claimSeeds' }))
})

test('a watered seed sprouts, ripens, and leaves its history and remaining seed for the next sowing', () => {
  const home = applyCommand(applyCommand(fresh(), patch), { id: 'lot', type: 'claimSeeds' })
  const sow = { type: 'plant', id: 'first', bedId: 'bed', lotId: 'lot' } as const
  let garden = next(applyCommand(home, sow))
  assert.equal(garden.beds[0].plant?.stage, 'sown')
  assert.equal(garden.lots[0].remaining, 11)
  assert.throws(() => applyCommand(garden, { ...sow, id: 'crowded' }))
  const pick = { type: 'harvest', id: 'pick', bedId: 'bed' } as const
  assert.throws(() => applyCommand(garden, pick))
  for (const stage of ['sprout', 'growing', 'ready']) {
    garden = applyCommand(garden, { id: 'water-' + garden.day, type: 'water', bedId: 'bed' })
    assert.throws(() => applyCommand(garden, { id: 'extra', type: 'water', bedId: 'bed' }))
    garden = next(garden)
    assert.equal(garden.beds[0].watered, false)
    assert.equal(garden.beds[0].plant?.stage, stage)
  }
  const harvested = applyCommand(garden, pick)
  assert.equal(harvested.beds[0].plant, null)
  assert.equal(applyCommand(harvested, pick), harvested)
  assert.throws(() => applyCommand(harvested, { ...pick, id: 'twice' }))
  const again = applyCommand(harvested, { ...sow, id: 'second' })
  assert.equal(again.lots[0].remaining, 10)
  assert.equal(again.journal.find((event) => event.type === 'harvest')?.plantingId, 'first')
  assert.equal(again.beds[0].plant?.id, 'second')
  assert.deepEqual(validateGarden(again), again)
})

test('a sample uses the requested product and never refers to home state', () => {
  const home = applyCommand(fresh(), purchase)
  const before = structuredClone(home)
  for (const product of products) {
    if (product.cultivar === 'garden-zinnia') {
      assert.throws(() => createDemo(product.id), /accelerated demo/)
      continue
    }
    const demo = createDemo(product.id)
    assert.equal(demo.beds[0].plant?.productId, product.id)
    assert.equal(demo.beds[0].plant?.stage, 'ready')
    assert.deepEqual(validateGarden(demo), demo)
    assert.deepEqual(next(demo), next(createDemo(product.id)))
  }
  assert.deepEqual(home, before)
})

test('validation rebuilds from known commands and rejects invented facts and extra fields', () => {
  const demo = createDemo()
  const corruptions: ((garden: Garden) => void)[] = [
    (g) => g.coins++,
    (g) => g.beds[0].x++,
    (g) => (g.orders[0].status = 'pending'),
    (g) => g.lots[0].remaining++,
    (g) => (g.journal[0].text = 'Injected'),
    (g) => g.commands.push(g.commands[0]),
    (g) => Object.assign(g.commands[0], { arbitrary: true }),
    (g) => (g.commands[0] = { id: 'malformed', type: 'toString' } as unknown as Command),
    (g) => (g.commands[0] = { ...purchase, dueDay: Infinity }),
    (g) => Object.assign(g, { extra: true }),
  ]
  for (const corrupt of corruptions) {
    const copy = structuredClone(demo)
    corrupt(copy)
    assert.throws(() => validateGarden(copy))
  }
  assert.deepEqual(validateGarden(Object.fromEntries(Object.entries(demo).reverse())), demo)
})
