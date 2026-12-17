import { availableProducts, productFor } from './catalog.ts'
import { dateLabel } from './calendar.ts'
import type { RecordEvent } from './journal.ts'
import type { Command, Garden, ProductId } from './types.ts'

// A delivered item leaves the nursery's reservation pool. Pending orders,
// including deferred starts, hold stock until delivery or cancellation.
export function availableStock(state: Garden, id: ProductId): number {
  const product = productFor(id)
  if (!availableProducts(state).includes(product)) return 0
  const reserved = state.orders.reduce(
    (count, order) =>
      order.productId === id && order.status === 'pending' ? count + order.quantity : count,
    0,
  )
  return product.stock - reserved
}

export function canClaimSeeds(state: Garden): boolean {
  return (
    !state.beds.some((bed) => bed.plant || bed.plants?.length) &&
    !state.lots.some((lot) => lot.remaining > 0)
  )
}

type ShopCommand = Extract<Command, { type: 'order' | 'cancel' | 'claimSeeds' }>

export function shop(state: Garden, command: ShopCommand, record: RecordEvent) {
  if (command.type === 'claimSeeds') {
    if (!canClaimSeeds(state))
      throw new Error('The community packet is for gardens out of plants and seed.')
    const product = productFor('cherry-belle-seed')
    state.lots.push({
      id: command.id,
      productId: product.id,
      source: 'community',
      receivedDay: state.day,
      remaining: product.units,
    })
    record('claimSeeds', 'Picked up a free Cherry Belle packet at the swap box.', {
      lotId: command.id,
      productId: product.id,
    })
    return
  }
  if (command.type === 'cancel') {
    const order = state.orders.find((item) => item.id === command.orderId)
    if (order?.status !== 'pending') throw new Error('Only pending orders can be cancelled.')
    order.status = 'cancelled'
    state.coins += order.cost
    record('cancel', `Cancelled ${productFor(order.productId).name} and recovered ${order.cost} coins.`, {
      productId: order.productId,
    })
    return
  }
  const { id, productId, quantity, dueDay = state.day + 1 } = command
  const product = productFor(productId)
  if (!availableProducts(state).includes(product))
    throw new Error('Open a new home or a copy to order zinnias.')
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > availableStock(state, productId)) {
    throw new Error('Choose a quantity within the available stock.')
  }
  if (
    !Number.isInteger(dueDay) ||
    dueDay <= state.day ||
    dueDay > state.day + (product.form === 'seed' ? 1 : 30)
  ) {
    throw new Error('Seed arrives tomorrow. Starts can arrive within the next 30 days.')
  }
  const cost = product.price * quantity
  if (state.coins < cost) throw new Error('You need more coins for that order.')
  state.coins -= cost
  state.orders.push({ id, productId, quantity, cost, orderedDay: state.day, dueDay, status: 'pending' })
  record(
    'order',
    `Ordered ${quantity} × ${product.name} ${product.form} for ${cost} coins. Due ${dateLabel(dueDay)}.`,
    {
      productId,
    },
  )
}

export function deliverOrders(state: Garden, record: RecordEvent) {
  for (const order of state.orders) {
    if (order.status !== 'pending' || order.dueDay !== state.day) continue
    const { id, productId, quantity } = order
    const product = productFor(productId)
    order.status = 'delivered'
    state.lots.push({
      id,
      productId,
      source: 'nursery',
      receivedDay: state.day,
      remaining: quantity * product.units,
    })
    record('delivery', `Received ${quantity} × ${product.name} ${product.form} from the nursery.`, {
      productId,
      lotId: id,
    })
  }
}
