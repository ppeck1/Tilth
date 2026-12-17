import type { Placed } from './types.ts'
import { developmentalStage } from './development.ts'
import { isTomato, isRadish } from './placement.ts'
import { stream } from './seasons.ts'

// Air highs are proxies for fruit temperature. Slow color development by
// one day for each pair of hot ripening days, never suspend it indefinitely.
export function hotRipening(p: Placed, high: number) {
  return isTomato(p) && developmentalStage(p) === 'ripening' && high > 85
}
export function sizingDay(p: Placed) {
  const stage = developmentalStage(p)
  return isRadish(p) ? stage === 'enlargement' : isTomato(p) && stage === 'filling'
}
export function trackSizing(p: Placed, high: number, dry: boolean, pooled: boolean) {
  if (!sizingDay(p)) return
  if (dry || pooled) p.waterSetbacks = (p.waterSetbacks ?? 0) + 1
  if (high > (isRadish(p) ? 85 : 90)) p.hotFilling = (p.hotFilling ?? 0) + 1
}

// Draw once per site and organ. Other actions and a different day of
// picking cannot reroll the size. See Field Guide for comparison weights.
// The interval and its shape are game assumptions rather than a sample
// distribution from the two pilot regions.
export function potentialGrams(key: string, index: number, tomato: boolean) {
  const site = stream(key + '|plant')
  const organ = stream(key + '|' + index)
  const quantile = (site + organ) / 2
  return tomato ? 70 + 100 * quantile : 8 + 14 * quantile
}
export function fillingFactor(p: Placed) {
  const days = isRadish(p) ? 10 : 31
  return 1 - Math.min(0.4, (0.28 * (p.waterSetbacks ?? 0) + 0.16 * (p.hotFilling ?? 0)) / days)
}

export function weightCauses(p: Placed) {
  const reasons = [
    (p.peakLimitation || p.shortfall) && 'nutrient shortage',
    p.waterSetbacks && 'uneven moisture',
    p.hotFilling && 'heat during growth',
  ].filter(Boolean)
  return reasons.length ? ' Weight reduced by ' + reasons.join(' and ') + '.' : ''
}
