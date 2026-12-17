import { nextStage } from './development.ts'
import type { Garden, Lot, Placed } from './types.ts'
import { packetFor } from './cultivars.ts'
import type { RecordEvent } from './journal.ts'
import { stream } from './seasons.ts'

// Storage slows future deterioration only. No estimate of the actual
// collection date of a shop packet, or of real germination percentages.
export function packetAge(lot: Lot, day: number) {
  return (lot.agedDays ?? 0) + Math.max(0, day - (lot.movedDay ?? lot.receivedDay)) * (lot.cool ? 0.5 : 1)
}
export function storeSeeds(g: Garden, lotId: string, record: RecordEvent) {
  const lot = g.lots.find((l) => l.id === lotId)
  if (!g.lifelike || !lot?.remaining || lot.drying || packetFor(lot.productId).form !== 'seed')
    throw Error('Choose a dry packet from the drawer.')
  lot.agedDays = packetAge(lot, g.day)
  lot.movedDay = g.day
  lot.cool = !lot.cool
  record(
    'storeSeeds',
    packetFor(lot.productId).name +
      (lot.cool ? ' · Sealed in cool, dry storage.' : ' · Back on the shed shelf.'),
    { lotId, productId: lot.productId },
  )
}

// Resolve a packet in descending seed order, including when several go into
// one hole. No action UUID or menu action can reroll the same seed.
export function seedLife(g: Garden, lot: Lot, serial: number) {
  const key = g.worldId + '|' + lot.id + '|' + serial
  const age = packetAge(lot, g.day)
  const reserve = 0.32 + 0.68 * stream(key + '|reserve') - age / 1800
  const viable = reserve > 0 && stream(key + '|age') > Math.min(0.95, 0.035 + (age / 1250) ** 1.6)
  return { viable, reserve, lag: reserve < 0.42 ? 2 : reserve < 0.6 ? 1 : 0 }
}

export function sowTraits(g: Garden, lot: Lot, serial: number, p: Placed, ref: number) {
  const { viable, reserve, lag } = seedLife(g, lot, serial)
  const path = p.depthIn / ref
  p.vigor = viable ? reserve : 0
  p.delay += lag
  if (path > 1 && (path - 1) * 0.165 > reserve) p.exhausted = true
}

export function seedFailure(p: Placed, suitable: boolean) {
  if (!suitable || p.stage !== 'sown' || p.vigor === undefined) return ''
  const next = nextStage(p)
  if (!p.vigor && next === 'germinated')
    return 'No germination in the game’s moist seedbed. Even a fresh packet can have a dud.'
  if (p.exhausted && next === 'sprout' && !p.delay)
    return 'The seedling ran out of reserves below the surface. Try the packet depth.'
  return ''
}
