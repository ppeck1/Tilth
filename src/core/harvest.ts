import { fillingFactor, potentialGrams } from './cropResponse.ts'
import type { Garden, Placed, JournalEntry } from './types.ts'
import { clusterCounts } from './trusses.ts'
import { isTomato } from './placement.ts'
import { stream } from './seasons.ts'
import { shortfallLimit, outstanding } from './nutrients.ts'

// A copy begins with a full harvest window even for fruit that ripened under older rules.
export const ageSince = (g: Garden, start: number) =>
  Math.max(0, g.day - Math.max(start, (g.biologyStart ?? 1) - 1))
export const ripeDays = (g: Garden, p: Placed) => ageSince(g, p.readyDay ?? p.plantedDay)
export const softAfter = 6
export const clusterLife = 10

type Harvest = Pick<JournalEntry, 'harvestQuality' | 'fruitCount' | 'harvestGrams' | 'usableGrams'>

// See the Field Guide references for scale. The size spread, trim fractions
// and shortfall response are game assumptions. Draw at the planting site so
// choosing a different command ID or picking day cannot reroll the size.
export function grade(g: Garden, p: Placed, plot = '', forSeed = false): Harvest {
  if (!g.longevity) return {}
  const tomato = isTomato(p)
  const crop: Harvest = tomato
    ? {
        fruitCount: clusterCounts(p)[p.picks],
        harvestQuality: ripeDays(g, p) >= softAfter ? 'soft' : 'prime',
      }
    : { harvestQuality: p.quality ?? 'prime' }
  if (!g.stewardship || forSeed) return crop
  const key = [
    g.worldId,
    'mass',
    plot,
    p.productId,
    p.plantedDay,
    p.xIn,
    p.yIn,
    p.seedIndex,
    p.picks,
  ].join('|')
  const size = p.quality?.includes('small') ? 0.6 : 1
  const nutrition = 1 - (0.5 * (p.shortfall ?? 0)) / shortfallLimit[p.productId]
  // Later uptake can recover a portion of unrealized growth. The peak
  // retains a smaller penalty even after every gap has been filled.
  const limited = g.resilient ? 1 - 0.55 * outstanding(p) - 0.2 * (p.peakLimitation ?? 0) : 1
  const growth = g.resilient ? fillingFactor(p) : 1
  let grams = 0
  for (let i = 0; i < (crop.fruitCount ?? 1); i++) {
    if (g.resilient) {
      grams += potentialGrams(key, i, tomato) * size * nutrition * limited * growth
      continue
    }
    const draw = stream(key + '|' + i)
    grams += (tomato ? 50 + 20 * draw : 8 + 6 * draw) * size * nutrition
  }
  const usable = crop.harvestQuality === 'soft' ? 0.5 : crop.harvestQuality?.includes('woody') ? 0.4 : 1
  crop.harvestGrams = g.resilient ? Math.max(1, Math.round(grams)) : Math.round(grams)
  crop.usableGrams = g.resilient
    ? Math.max(1, Math.round(crop.harvestGrams * usable))
    : Math.round(crop.harvestGrams * usable)
  return crop
}

export function weightLabel(e: Pick<Harvest, 'harvestGrams' | 'usableGrams'>) {
  return e.harvestGrams === undefined ? '' : e.harvestGrams + ' g picked · ' + e.usableGrams + ' g usable'
}

export const gramsPerCoin = { root: 4, tomato: 10 }

// Stand prices are game currency. The seven-day selling window is independent
// of the quality at picking and is never a food safety recommendation.
export function foodValue(e: JournalEntry, day: number) {
  const root = e.productId === 'cherry-belle-seed'
  if (e.usableGrams === 0) return 0
  if (!e.harvestQuality) return root ? 3 : 12
  const price =
    e.usableGrams !== undefined
      ? Math.round(e.usableGrams / (root ? gramsPerCoin.root : gramsPerCoin.tomato))
      : root
        ? e.harvestQuality === 'prime'
          ? 3
          : e.harvestQuality === 'small'
            ? 2
            : 1
        : (e.fruitCount ?? 1) * (e.harvestQuality === 'soft' ? 3 : 6)
  const age = day - e.day
  return age > 6 ? 0 : Math.max(1, Math.floor(price * (age >= 5 ? 0.5 : age >= 3 ? 0.75 : 1)))
}
export function harvestDescription(e: JournalEntry, day: number) {
  if (!e.harvestQuality) return ''
  return [
    e.fruitCount ? e.fruitCount + ' fruit' : '',
    e.harvestQuality,
    weightLabel(e),
    day - e.day > 6 ? '' : day - e.day >= 5 ? 'last days' : day - e.day >= 3 ? 'aging' : 'fresh',
  ]
    .filter(Boolean)
    .join(' · ')
}
