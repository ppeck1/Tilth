import { allocateMinerals, limitation, type Minerals } from './plantNutrition.ts'
import { nitrogenDemand } from './development.ts'
import { releaseReserve } from './soilReserve.ts'
import type { Bed, Nutrition, Placed, ProductId } from './types.ts'
import { addOrganic, cyclingRate } from './soilLife.ts'

// Available N, P and K are independent game pools. The label uses fertilizer
// grades (N, P₂O₅, K₂O). A bag's effect below is a game setting, not a mass.
export const amendments = {
  balanced: [12, 5, 10],
  potash: [0, 0, 20],
  castings: [6, 2, 4],
  compost: [30, 10, 20],
} as const
export const highSupply = { n: 140, p: 40, k: 90 }

function pool(available: number): Nutrition {
  return { available, roots: 0, tops: 0, exported: 0, added: 0 }
}

// When adopting an older garden, start the P/K ledgers here. Do not
// manufacture past uptake, soil reports or nutrients in existing residues.
export function initializeMinerals(b: Bed) {
  b.phosphorus ??= pool(32)
  b.potassium ??= pool(56)
}

type Holding = 'heldN' | 'heldP' | 'heldK'
export function nutrientPools(b: Bed): [Nutrition, Holding][] {
  const pools: [Nutrition, Holding][] = [[b.nutrition!, 'heldN']]
  if (b.phosphorus && b.potassium) pools.push([b.phosphorus, 'heldP'], [b.potassium, 'heldK'])
  return pools
}

function supply(ledger: Nutrition, points: number) {
  ledger.added += points
  ledger.available += points
}

export function fertilize(b: Bed, item: 'balanced' | 'potash') {
  const [n, p, k] = amendments[item]
  supply(b.nutrition!, n)
  supply(b.phosphorus!, p)
  supply(b.potassium!, k)
}

// Nitrogen for this amendment is credited by the existing v0.6 action.
export function addCastings(b: Bed) {
  if (!b.phosphorus || !b.potassium) return
  addOrganic(b, 3)
  const [, p, k] = amendments.castings
  supply(b.phosphorus, p)
  supply(b.potassium, k)
}

export function addCompost(b: Bed) {
  addOrganic(b, 8)
  // One batch releases over ten full-rate moist nights in each pool.
  for (const [i, [ledger]] of nutrientPools(b).entries()) {
    const amount = amendments.compost[i]
    ledger.compost = amount
    ledger.added += amount
  }
}

export function soilRecovery(b: Bed, day: number) {
  return Math.max(0, (b.nutrition?.recoveryUntil ?? 0) - day)
}

// A game proxy for disturbed fungal habitat. Mixing residues briefly
// increases access, while the slower decomposer community recovers.
export function decompose(b: Bed, day: number, wet: boolean, temperature?: number) {
  const live = b.life && temperature !== undefined
  const rateFactor = live ? cyclingRate(b, wet, temperature) : 1
  if (b.seedbed && !wet) return
  const decomposition = (soilRecovery(b, day) ? 0.5 : 1) * rateFactor
  const rate = day - (b.nutrition!.tilledDay ?? -10) < 3 ? 2 * rateFactor : decomposition
  for (const [i, [ledger]] of nutrientPools(b).entries()) {
    if (wet && live) releaseReserve(ledger, i, decomposition, temperature)
    if (ledger.compost) {
      const released = Math.min((amendments.compost[i] / 10) * decomposition, ledger.compost)
      ledger.compost -= released
      ledger.available += released
    }
    for (const part of ['roots', 'tops'] as const) {
      const released = Math.min(rate, ledger[part])
      // Count residue once as it decomposes, using N as the biomass proxy.
      if (live && i === 0) addOrganic(b, released * (part === 'roots' ? 0.5 : 0.25))
      ledger[part] -= released
      ledger.available += released
    }
  }
}

export function exportTissue(b: Bed, plant: Placed, fruit: boolean) {
  for (const [ledger, key] of nutrientPools(b)) {
    const held = plant[key] ?? 0
    const removed = Math.min(held, fruit && key !== 'heldP' ? 2 : 1)
    plant[key] = held - removed
    ledger.exported += removed
  }
}

// Each listed day consumes one point on entering that developmental day.
// The second tomato pick continues ripening fruit already fed by the plant.
const roma = { p: [5, 21, 35, 49], k: [5, 21, 28, 35, 42, 49, 56, 61, 66, 73] }
const demand: Record<ProductId, { p: number[]; k: number[] }> = {
  'garden-zinnia-seed': { p: [14, 40, 50], k: [24, 32, 40, 50, 56] },
  'cherry-belle-seed': { p: [10], k: [14, 20] },
  'italian-roma-bush-start': roma,
  'italian-roma-bush-seed': {
    p: [14, ...roma.p.map((day) => day + 35)],
    k: [28, ...roma.k.map((day) => day + 35)],
  },
}

function fullDemand(id: ProductId): Minerals {
  return [nitrogenDemand(id), demand[id].p.length, demand[id].k.length]
}
export const outstanding = (p: Placed) => (p.gaps ? limitation(p.gaps, fullDemand(p.productId)) : 0)

// Illustrative play settings. A first missed feeding shows in the leaves.
// Repeated shortages can affect fruit set and root size. Replenishing the
// soil lets the plant recover over successive suitable growth days.
export const deficiency = (plant: Placed) => (plant.stressDays ?? 0) >= 6
export const paleLeaves = (plant: Placed) => (plant.stressDays ?? 0) >= 3
export const poorGrowth = 'Leaves look pale and growth has slowed. Check water and request a soil test.'
export type SupplyState = 'short' | 'replete' | 'steady'

// Simulated loss thresholds, roughly two fifths of total scheduled uptake.
// One missed checkpoint can still produce a smaller crop. Repeated misses
// cannot fuel fruit or roots indefinitely on completely exhausted ground.
export const shortfallLimit: Record<ProductId, number> = {
  'cherry-belle-seed': 3,
  'garden-zinnia-seed': 6,
  'italian-roma-bush-start': 11,
  'italian-roma-bush-seed': 12,
}
export const rescueDays = 4

export function adjustNutrition(plant: Placed, supply: SupplyState, advanced: boolean) {
  const pale = paleLeaves(plant)
  if (supply === 'short') {
    plant.stressDays = (plant.stressDays ?? 0) + 1
    if (!advanced) plant.nutrientLag = (plant.nutrientLag ?? 0) + 1
  } else if (supply === 'replete' && advanced && plant.stressDays) {
    if (--plant.stressDays === 0) delete plant.stressDays
  }
  if (advanced) delete plant.nutrientLag
  if (pale !== paleLeaves(plant)) return pale ? 'New leaves look greener again.' : poorGrowth
  return ''
}

// A stalled plant never pays twice. Living seasons wait two suitable days
// for a short pool, then take only the available share of that day's needs.
// Previews use private balances and never mutate the plot or its plants.
export function mineralBudget(b: Bed, day: number, gradual = false, stewardship = false) {
  let n = b.nutrition!.available
  let p = b.phosphorus!.available
  let k = b.potassium!.available
  const stressed =
    b.lastFeedDay !== undefined &&
    day >= b.lastFeedDay &&
    day - b.lastFeedDay < 3 &&
    (n > highSupply.n || p > highSupply.p || k > highSupply.k)
  return (plant: Placed, nitrogen: number) => {
    if (stressed) return undefined
    const schedule = demand[plant.productId]
    const next = plant.progress + 1
    const phosphorus = Number(!plant.picks && schedule.p.includes(next))
    const potassium = Number(!plant.picks && schedule.k.includes(next))
    if (stewardship && b.nutrition!.initialReserve !== undefined && !plant.shortfall) {
      const result = allocateMinerals(
        plant,
        [n, p, k],
        [nitrogen, phosphorus, potassium],
        fullDemand(plant.productId),
      )
      n -= result.nitrogen
      p -= result.phosphorus
      k -= result.potassium
      return result
    }
    // A surviving v0.18 plant with untyped historic deficits finishes on
    // its original shortage accounting. New growth never guesses the mix.
    const short = n < nitrogen || p < phosphorus || k < potassium
    if (short && !gradual) return undefined
    const waiting = short && (plant.nutrientLag ?? 0) < 2
    const unmet =
      stewardship && short
        ? Math.max(0, nitrogen - n) + Math.max(0, phosphorus - p) + Math.max(0, potassium - k)
        : 0
    // Do not reserve points on a hold or a loss. Another plant can still
    // use them this morning. Only committed growth accrues a shortfall.
    const critical =
      unmet > 0 && !waiting && (plant.shortfall ?? 0) + unmet >= shortfallLimit[plant.productId] - 1e-8
    const delayed = waiting || critical
    const supply: SupplyState = short ? 'short' : n >= 1 && p >= 1 && k >= 1 ? 'replete' : 'steady'
    const taken = {
      nitrogen: delayed ? 0 : Math.min(n, nitrogen),
      phosphorus: delayed ? 0 : Math.min(p, phosphorus),
      potassium: delayed ? 0 : Math.min(k, potassium),
      supply,
      delayed,
      critical,
      shortfall: delayed ? 0 : unmet,
      balance: undefined,
    }
    n -= taken.nitrogen
    p -= taken.phosphorus
    k -= taken.potassium
    return taken
  }
}
