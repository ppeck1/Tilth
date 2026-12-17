import type { Bed, Garden, Nutrition } from './types.ts'

// A bounded, slower pool for the starting soil. These scenario stocks are
// separate from available points, compost and residues. No annual top-up.
// The type of fill is unknown, so raised beds use the selected soil too.
export function initializeReserves(g: Garden, b: Bed) {
  const organic = b.life!.organic
  const stores = [
    Math.round(organic * 0.45),
    Math.round(organic * 0.15),
    g.soil === 'sand' ? 6 : g.soil === 'clay' ? 16 : 12,
  ]
  for (const [i, ledger] of [b.nutrition!, b.phosphorus!, b.potassium!].entries()) {
    if (ledger.initialReserve !== undefined) continue
    ledger.initialReserve = stores[i]
    ledger.reserve = stores[i]
  }
}

// N mineralization and P cycling share the once-per-night soil activity
// calculation. K exchange responds to moisture independently of microbes.
// Accumulate partial days, then transfer a half point. This also keeps a
// genuine period of exhaustion observable between discharges.
const lowMark = [30, 8, 14]
const interval = [6, 10, 5]
export function releaseReserve(ledger: Nutrition, index: number, rate: number, temperature: number) {
  if (!ledger.reserve || ledger.available >= lowMark[index] || temperature <= 32) return
  const suitable = index === 2 ? 1 : rate
  const progress = (ledger.releaseTicks ?? 0) + suitable
  if (progress < interval[index]) {
    ledger.releaseTicks = progress
    return
  }
  const released = Math.min(0.5, ledger.reserve, lowMark[index] - ledger.available)
  ledger.available += released
  ledger.reserve -= released
  delete ledger.releaseTicks
}
