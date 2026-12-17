import type { Command, Garden, Item, Installation } from './types.ts'
import { dateLabel } from './calendar.ts'
import { addCastings } from './nutrients.ts'
import { irrigation } from './routines.ts'
import { productsForPlots, isSupply, useSupply } from './supplies.ts'
import type { RecordEvent } from './journal.ts'

// A second store with its own stock and receipts. The historic cultivar
// catalog fingerprint only covers seeds and starts.
export const LAB_FEE = 12
export const equipment = {
  meter: {
    name: 'Water meter',
    price: 20,
    description:
      'Carry it from plot to plot. Read both soil layers, recent waterings and set a moisture threshold.',
  },
  kit: {
    name: 'Soil test kit',
    price: 12,
    description:
      'Take one sample in Soil care. Get a dated report on texture and NPK two mornings later.',
  },
  sensor: {
    name: 'Soil sensor',
    price: 36,
    description: 'Install in one bed for live nutrient readings. Move it to another bed anytime.',
  },
  drip: {
    name: 'Drip line',
    price: 18,
    description:
      'Give one bed a smaller dose on each automatic watering. Set the routine in Watering plan.',
  },
  soaker: {
    name: 'Soaker hose',
    price: 24,
    description: 'Water gently along the soil on a schedule. A medium dose sheltered from midday heat.',
  },
  sprinkler: {
    name: 'Sprinkler',
    price: 16,
    description:
      'Give the entire plot a deep watering on a schedule. Heat can cost water and heavy soil may stay wet.',
  },
  rainBarrel: {
    name: 'Rain barrel',
    price: 28,
    description:
      'Adds 50 L of storage at the downspout on delivery. Rain fills it overnight. Choose barrel water when filling the can.',
  },
  castings: {
    name: 'Vermicompost',
    price: 9,
    description: 'One bag of worm castings for a quick top dressing. Use alongside mature compost.',
  },
  mesh: {
    name: 'Insect mesh',
    price: 14,
    description:
      'Keeps incoming aphids, lady beetles and pollinators out. Check for insects already on the plants.',
  },
  seedBag: {
    name: 'Seed-catching bag',
    price: 3,
    description:
      'Slip one mesh bag over a faded zinnia head to catch loose seeds as it dries. You can also collect dry heads without a bag.',
  },
  ...productsForPlots,
} as const satisfies Record<Item, { name: string; price: number; description: string }>
export const items = Object.keys(equipment) as Item[]
export const installations: Installation[] = ['sensor', 'drip', 'soaker', 'sprinkler', 'mesh']
export const inShed = (g: Garden, item: Item) => g.stock?.[item] ?? 0
export const hasMeter = (g: Garden) => !g.living || inShed(g, 'meter') > 0
export const pendingItem = (g: Garden, item: Item) =>
  g.purchases?.some((o) => o.item === item && o.status === 'pending') ?? false
export function purchaseIssue(g: Garden, item: Item) {
  if (!g.living || !Object.hasOwn(equipment, item)) return 'Choose an item in a home garden.'
  if (item === 'seedBag' && !g.flowers) return 'Open a garden with zinnias to buy seed bags.'
  if (!g.flowers && ['soaker', 'sprinkler', 'rainBarrel'].includes(item))
    return 'Open a current garden for this equipment.'
  if (isSupply(item) && !g.memory) return 'Open a Garden Memory copy for these supplies.'
  if (item === 'meter' && hasMeter(g)) return 'Already in the shed.'
  if (item === 'meter' && pendingItem(g, item)) return 'Arriving tomorrow.'
  if (equipment[item].price > g.coins) return 'You need more coins.'
  return ''
}
type Task = Extract<
  Command,
  { type: 'purchase' | 'refund' | 'equip' | 'sample' | 'castings' | 'applyProduct' }
>
export function hardware(g: Garden, c: Task, record: RecordEvent) {
  if (!g.living) throw new Error('Open a home garden first.')
  if (c.type === 'purchase') {
    const { item, id } = c
    if (typeof item !== 'string' || !Object.hasOwn(equipment, item)) throw new Error('Unknown supply.')
    const issue = purchaseIssue(g, item)
    if (issue) throw new Error(issue)
    const { name, price: cost } = equipment[item]
    const dueDay = g.day + 1
    g.coins -= cost
    g.purchases!.push({ id, item, cost, day: g.day, dueDay, status: 'pending' })
    record('purchase', `Ordered ${name} for ${cost} coins. Due ${dateLabel(dueDay)}.`)
    return
  }
  if (c.type === 'refund') {
    const order = g.purchases!.find((o) => o.id === c.orderId)
    if (order?.status !== 'pending') throw new Error('Choose a pending order.')
    order.status = 'cancelled'
    g.coins += order.cost
    record('refund', `Cancelled ${equipment[order.item].name}. Refunded ${order.cost} coins.`)
    return
  }
  const { bedId } = c
  const i = g.beds.findIndex((b) => b.id === bedId)
  const b = g.beds[i]
  if (!b) throw new Error('Choose a plot.')
  const plot = `Plot ${i + 1} · `
  function take(item: Item) {
    const count = inShed(g, item)
    if (!count) throw new Error('Order this item from the hardware store first.')
    g.stock![item] = count - 1
  }
  if (c.type === 'equip') {
    const { item, install } = c
    if (!installations.includes(item) || typeof install !== 'boolean' || !!b[item] === install)
      throw new Error('Check the equipment on this plot.')
    if (install) {
      if (irrigation(b) && ['drip', 'soaker', 'sprinkler'].includes(item))
        throw new Error('Return the irrigation already in this plot to the shed first.')
      take(item)
      b[item] = true
      if (item === 'mesh') b.meshDay = g.day
    } else {
      delete b[item]
      if (item === 'mesh') delete b.meshDay
      g.stock![item] = inShed(g, item) + 1
    }
    record('equip', plot + equipment[item].name + (install ? ' installed.' : ' returned to the shed.'), {
      bedId,
    })
    return
  }
  const n = b.nutrition!
  if (c.type === 'applyProduct') {
    if (!g.memory || typeof c.item !== 'string' || !isSupply(c.item))
      throw new Error('Choose a garden supply.')
    take(c.item)
    const receipt = useSupply(g, b, c.item)
    record('applyProduct', plot + receipt, { bedId })
    return
  }
  if (c.type === 'sample') {
    if (g.samples!.some((s) => s.bedId === bedId && s.dueDay > g.day))
      throw new Error('Wait for this plot’s report.')
    if (c.lab !== undefined && (!g.stewardship || c.lab !== true))
      throw Error('Lab analysis requires a Living Garden.')
    if (c.lab && g.coins < LAB_FEE) throw Error('You need more coins for the lab fee.')
    take('kit')
    if (c.lab) g.coins -= LAB_FEE
    const dueDay = g.day + (c.lab ? 4 : 2)
    g.samples!.push({
      ...(g.stewardship ? (c.lab ? { lab: true as const } : { basic: true as const }) : {}),
      id: c.id,
      day: g.day,
      dueDay,
      bedId,
      soil: g.soil!,
      depthIn: 6,
      ...(b.life ? { life: { ...b.life } } : {}),
      nutrition: { ...n },
      ...(g.memory
        ? {
            phosphorus: { ...b.phosphorus! },
            potassium: { ...b.potassium! },
            heldP: b.plants!.reduce((sum, p) => sum + (p.heldP ?? 0), 0),
            heldK: b.plants!.reduce((sum, p) => sum + (p.heldK ?? 0), 0),
          }
        : {}),
      held: b.plants!.reduce((sum, p) => sum + p.heldN, 0),
      mulch: !!b.mulch,
    })
    record(
      'sample',
      plot +
        `Sent a ${c.lab ? `lab sample for ${LAB_FEE} coins` : 'soil sample'}. Report due ${dateLabel(dueDay)}.`,
      { bedId },
    )
    return
  }
  if (g.journal.some((e) => e.type === 'castings' && e.day === g.day && e.bedId === bedId))
    throw new Error('Already dressed this plot today.')
  take('castings')
  // Tuned availability in N points, not a claim about the nutrient content of worm castings.
  n.available += 6
  n.added += 6
  if (g.memory) addCastings(b)
  record('castings', plot + 'Top-dressed with vermicompost.', { bedId })
}
export function deliverEquipment(g: Garden, record: RecordEvent) {
  for (const order of g.purchases ?? []) {
    if (order.status !== 'pending' || order.dueDay !== g.day) continue
    order.status = 'delivered'
    g.stock![order.item] = inShed(g, order.item) + 1
    record(
      'delivery',
      order.item === 'rainBarrel'
        ? 'Rain barrel installed at the downspout.'
        : equipment[order.item].name + ' arrived in the shed.',
    )
  }
  for (const sample of g.samples ?? []) {
    if (sample.dueDay !== g.day) continue
    record(
      'report',
      `Plot ${g.beds.findIndex((b) => b.id === sample.bedId) + 1} · Soil report for ${dateLabel(sample.day)} is ready in Soil care and Phone → Plots.`,
      { bedId: sample.bedId },
    )
  }
}
