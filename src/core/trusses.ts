import type { Placed } from './types.ts'
import { stream } from './seasons.ts'
import { deficiency } from './nutrients.ts'

// Two small flowering branches on a determinate Roma. The lower shoot
// contributes one flower to the early truss, the upper bears the later one.
// The visit bonus and weights are illustrative, not cultivar field data.
export type Trusses = {
  key: string
  upperBuds: number
  days: number
  visits: number
  harsh: number
  stress: number
  thermalPenalty?: number
  hotRun?: number
  coldRun?: number
  warmNights?: number
  coldNights?: number
  early?: number
  side?: number
  later?: number
}
export function buds(key: string): Trusses {
  return {
    key,
    upperBuds: 1 + Math.floor(stream(key + '|buds') * 3),
    days: 0,
    visits: 0,
    harsh: 0,
    stress: 0,
  }
}

export function clusterCounts(p: Placed) {
  const t = p.trusses
  if (!t) return [3, ...(p.upper ? [3] : [])]
  return [(t.early ?? 2) + (p.lower ? (t.side ?? 1) : 0), p.upper ? (t.later ?? t.upperBuds) : 0].filter(
    Boolean,
  )
}
export const maxPicks = (p: Placed) => (p.trusses ? clusterCounts(p).length : p.upper ? 2 : 1)

// Approximate blossom sensitivity, not a measured probability for Roma.
// A warm day followed by a cool night costs less than sustained heat.
// On migration, carry the old penalty for any days already in flower.
function bloomTemperature(t: Trusses, high: number, low: number, resilient = false) {
  t.thermalPenalty ??= 0.65 * t.harsh
  const cold = low < 55
  const warm = low > 70
  const hot = high > 90
  const combined = high > 85 && warm
  t.coldRun = cold ? (t.coldRun ?? 0) + 1 : 0
  t.hotRun = !cold && (resilient ? combined : hot || warm) ? (t.hotRun ?? 0) + 1 : 0
  if (!cold && !warm && !hot) return
  t.harsh++
  if (cold) {
    t.coldNights = (t.coldNights ?? 0) + 1
    t.thermalPenalty += t.coldRun >= 4 ? 0.95 : 0.35
    return
  }
  if (warm) t.warmNights = (t.warmNights ?? 0) + 1
  if (resilient) {
    // A single hot afternoon with a cool night differs from a run of
    // hot days AND warm nights during bloom. Weights are illustrative.
    t.thermalPenalty +=
      (hot ? 0.12 : 0) +
      (warm ? 0.14 : 0) +
      (high > 95 || low > 75 ? 0.25 : 0) +
      (combined ? 0.08 : 0) +
      (t.hotRun >= 3 ? 0.28 : 0)
    return
  }
  t.thermalPenalty +=
    (hot ? 0.15 : 0) + (warm ? 0.18 : 0) + (high > 95 || low > 75 ? 0.3 : 0) + (t.hotRun >= 3 ? 0.24 : 0)
}

export function flowerDay(
  p: Placed,
  visited: boolean,
  high: number,
  low: number,
  settle: boolean,
  longevity = false,
  resilient = false,
) {
  const t = p.trusses!
  t.days++
  if (visited) t.visits++
  if (longevity) bloomTemperature(t, high, low, resilient)
  else if (high > 95 || low > 75 || low < 55) t.harsh++
  if (p.stressed || p.wetStress || (longevity && deficiency(p))) t.stress++
  if (!settle) return
  const thermal = t.thermalPenalty ?? 0.65 * t.harsh
  const chance = Math.max(0, 0.72 + (0.16 * t.visits - thermal - 0.4 * t.stress) / t.days)
  const success = (i: number) => Number(stream(t.key + '|flower|' + i) < chance)
  t.early = success(0) + success(1)
  t.side = p.lower ? success(2) : 0
  t.later = p.upper
    ? Array.from({ length: t.upperBuds }, (_, i) => success(i + 3)).reduce((sum, n) => sum + n, 0)
    : 0
  return fruitNote(p)
}

export function fruitNote(p: Placed) {
  const t = p.trusses
  if (!t?.days) return ''
  const counts = clusterCounts(p)
  const n = counts.reduce((s, k) => s + k, 0)
  const summary =
    t.early === undefined
      ? n + ' flowers'
      : n === 0
        ? 'No fruit left to ripen'
        : n + ' fruit set · ' + counts.length + (counts.length === 1 ? ' cluster' : ' clusters')
  return (
    summary +
    ' · ' +
    t.visits +
    ' of ' +
    t.days +
    ' bloom days with bee visits.' +
    (t.harsh ? ' Temperature stress on ' + t.harsh + ' bloom days.' : '') +
    (t.warmNights ? ' Nights above 70°F · ' + t.warmNights + '.' : '') +
    (t.coldNights ? ' Nights below 55°F · ' + t.coldNights + '.' : '') +
    (t.stress ? ' Root stress on ' + t.stress + ' bloom days.' : '') +
    (p.colorPauses
      ? ' Hot ripening days delayed color by ' +
        p.colorPauses +
        (p.colorPauses === 1 ? ' day.' : ' days.')
      : '')
  )
}
