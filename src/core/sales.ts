import { foodValue, harvestDescription, ageSince } from './harvest.ts'
import type { Command, Garden, ProductId } from './types.ts'
import { productFor } from './catalog.ts'
import { dateLabel } from './calendar.ts'
import type { RecordEvent } from './journal.ts'
export { gramsPerCoin, weightLabel } from './harvest.ts'

type Sale = Extract<Command, { type: 'sell' }>
export interface Offer {
  stockId: string
  source: Sale['source']
  productId: ProductId
  name: string
  detail: string
  unit: string
  price: number
  count: number
}

// A sale changes ownership. The stand's age limit only affects the offer.
// A fruit consumed by saveSeed has a harvest event but no food pick command.
export function foodPicks(g: Garden) {
  const sales = new Set<string>()
  const picks = new Set<string>()
  for (const c of g.commands) {
    if (c.type === 'sell' && c.source === 'harvest') sales.add(c.stockId)
    if (c.type === 'harvest') picks.add(c.id)
  }
  const food = []
  for (const e of g.journal) {
    if (e.type !== 'harvest' || !e.productId || !picks.has(e.commandId)) continue
    const radish = e.productId === 'cherry-belle-seed'
    const sold = sales.has(e.commandId)
    const sellBy = e.day + 6
    const price = foodValue(e, g.day)
    food.push({
      entry: e,
      price,
      description: harvestDescription(e, g.day),
      sold,
      sellBy,
      marketable: !!g.flowers && !sold && g.day <= sellBy && price > 0,
      plot: 1 + g.beds.findIndex((b) => b.id === e.bedId),
      stockId: e.commandId,
      productId: e.productId,
      name: radish ? 'Cherry Belle radish' : 'Roma tomatoes',
      unit: radish ? 'root' : 'pick',
    })
  }
  return food
}
export type FoodPick = ReturnType<typeof foodPicks>[number]

export function offers(g: Garden): Offer[] {
  if (!g.flowers) return []
  const rows: Offer[] = []
  for (const {
    marketable,
    plot,
    entry,
    price,
    description,
    sellBy,
    stockId,
    productId,
    name,
    unit,
  } of foodPicks(g)) {
    if (!marketable) continue
    rows.push({
      source: 'harvest',
      stockId,
      productId,
      name,
      detail: `${description ? description + ' · ' : ''}Plot ${plot} · Picked ${dateLabel(entry.day)} · Sell by ${dateLabel(sellBy)}`,
      unit,
      price,
      count: 1,
    })
  }
  for (const l of g.lots) {
    if (
      l.remaining < 1 ||
      l.drying ||
      l.receivedDay > g.day ||
      !['saved', 'cutting', 'tray'].includes(l.source)
    )
      continue
    const seed = l.source === 'saved'
    rows.push({
      source: 'lot',
      stockId: l.id,
      productId: l.productId,
      name: productFor(l.productId).name + (seed ? ' seed' : ' start'),
      detail:
        (l.label ?? (seed ? 'Saved seed' : l.source === 'tray' ? 'Hardened off' : 'Rooted sucker')) +
        ' · ' +
        dateLabel(l.receivedDay),
      unit: seed ? 'seed' : 'start',
      price: seed ? 1 : g.longevity && ageSince(g, l.receivedDay) >= 14 ? 5 : 9,
      count: l.remaining,
    })
  }
  return rows
}

export function sell(g: Garden, c: Sale, record: RecordEvent) {
  const row = offers(g).find((r) => r.source === c.source && r.stockId === c.stockId)
  if (!row || !Number.isInteger(c.quantity) || c.quantity < 1 || c.quantity > row.count)
    throw Error('Choose a quantity from your available harvest, saved seeds or homegrown starts.')
  if (c.source === 'lot') g.lots.find((l) => l.id === c.stockId)!.remaining -= c.quantity
  const coins = c.quantity * row.price
  g.coins += coins
  record('sell', `Sold ${c.quantity} × ${row.name} for ${coins} ${coins === 1 ? 'coin' : 'coins'}.`, {
    productId: row.productId,
    ...(row.source === 'lot' ? { lotId: row.stockId } : {}),
  })
}
