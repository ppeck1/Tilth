import { packetFor } from './cultivars.ts'
import type { Garden, JournalEntry, ProductId, Lot } from './types.ts'

type Outcome = 'success' | 'loss' | 'pending' | 'removed' | 'unknown' | 'thinned'
function count(values: Iterable<Outcome>) {
  const totals = { success: 0, loss: 0, pending: 0, removed: 0, unknown: 0, thinned: 0 }
  for (const status of values) totals[status]++
  return { ...totals, completed: totals.success + totals.loss }
}

// An established start can later be pulled. A seed can emerge but never
// establish. Credit each milestone independently when it actually occurs.
export function resultsFor(g: Garden, id: ProductId, origin?: Lot['source']) {
  const seed = packetFor(id).form === 'seed'
  const stages: NonNullable<JournalEntry['milestone']>[] = seed
    ? ['germination', 'emergence', 'establishment']
    : ['establishment']
  const placed = new Set(g.commands.filter((c) => c.type === 'plant' && c.spot).map((c) => c.id))
  const lots = new Set(g.lots.filter((l) => !origin || l.source === origin).map((l) => l.id))
  const summary = stages.map((stage) => {
    const states = new Map<string, Outcome>()
    for (const e of g.journal) {
      const key = e.plantingId
      if (!key || e.productId !== id || !e.lotId || !lots.has(e.lotId)) continue
      if (e.type === 'plant' && placed.has(e.commandId)) states.set(key, 'pending')
      if (states.get(key) !== 'pending') continue
      if (e.milestone === stage) states.set(key, 'success')
      if (e.type === 'loss')
        states.set(key, stage === 'germination' && e.unknownGermination ? 'unknown' : 'loss')
      if (e.type === 'thin') states.set(key, 'thinned')
      if (e.type === 'clear') states.set(key, 'removed')
    }
    const label =
      stage === 'germination'
        ? 'Germinated'
        : stage === 'emergence'
          ? 'Emerged'
          : seed
            ? 'Seedlings established'
            : 'Transplants established'
    return { label, ...count(states.values()) }
  })
  if (g.seedbeds && !seed) {
    // A morning loss belongs to the night just finished. Voluntary clearing
    // on the seventh morning happens after that night's survival check.
    const followUp = new Map<string, Outcome>()
    const due = new Map<string, number>()
    for (const e of g.journal) {
      const key = e.plantingId
      if (!key || e.productId !== id || !e.lotId || !lots.has(e.lotId)) continue
      if (e.type === 'plant' && placed.has(e.commandId)) {
        due.set(key, e.day + 7)
        followUp.set(key, 'pending')
      }
      const day = due.get(key)
      if (!day) continue
      if (e.type === 'loss' && e.day <= day) followUp.set(key, 'loss')
      if (e.type === 'clear' && e.day < day) followUp.set(key, 'removed')
    }
    for (const [id, day] of due)
      if (day <= g.day && followUp.get(id) === 'pending') followUp.set(id, 'success')
    summary.push({ label: 'Alive after 7 nights', ...count(followUp.values()) })
  }
  if (
    packetFor(id).cultivar === 'italian-roma-bush' &&
    (!g.seedbeds || !seed) &&
    (!origin || origin === 'cutting') &&
    g.cuttings?.length
  ) {
    summary.push({
      label: 'Tomato cuttings rooted',
      ...count(
        g.cuttings.map((c) =>
          c.status === 'rooted' ? 'success' : c.status === 'lost' ? 'loss' : 'pending',
        ),
      ),
    })
  }
  return summary
}
