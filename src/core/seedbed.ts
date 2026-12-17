import type { Bed, Garden, Placed, ProductId } from './types.ts'
import { isTomato, isRadish, isZinnia, spent } from './placement.ts'
import { weather } from './weather.ts'
import { developmentalStage, settingFruit } from './development.ts'

// Direct-sow game gates use packet guidance rounded to whole degrees.
export const seedbedMinimum = (id: ProductId) =>
  id === 'garden-zinnia-seed' ? 70 : id === 'cherry-belle-seed' ? 41 : 60

// Smoothed daily air means. Depth, finer soil and cover buffer the changes.
// This supplies a playable estimate, never an actual soil thermometer reading.
export function seedbedTemperature(g: Garden, b: Bed, depthIn: number, day = g.day) {
  const span =
    2 +
    Number(depthIn >= 1) +
    Number(b.mulch === true) +
    (g.soil === 'sand' ? 0 : g.soil === 'clay' ? 2 : 1)
  let total = 0
  const days = Math.min(day, span)
  for (let j = 0; j < days; j++) {
    const { high, low } = weather(g, day - j)
    total += (high + low) / 2
  }
  return Math.round(total / days)
}

export function temperatureEffect(g: Garden, b: Bed, p: Placed, day: number, low: number, high: number) {
  if (p.stage === 'sown') {
    const temp = seedbedTemperature(g, b, p.depthIn, day)
    const min = seedbedMinimum(p.productId)
    if (temp < min) return `Cool seedbed · Estimated ${temp}°F. Waiting for ${min}°F.`
  } else if (isZinnia(p)) {
    if (low <= 32) return `Freeze · ${low}°F is lethal to exposed zinnias in Tilth.`
    if (low < 45) return `Chilling · ${low}°F paused zinnias.`
  } else if (isTomato(p) && !spent(p)) {
    if (low <= 32) return `Freeze · ${low}°F is lethal to exposed tomatoes in Tilth.`
    if (p.stage !== 'ready' && low < 45) return `Chilling · ${low}°F paused tomatoes.`
    if (
      !p.trusses &&
      p.stage === 'growing' &&
      (p.seasonal
        ? settingFruit(p)
        : p.progress === (p.productId === 'italian-roma-bush-seed' ? 4 : 2)) &&
      (high > 95 || low > 75 || low < 55)
    )
      return `Fruit set paused · ${low}–${high}°F outside the game’s flowering range.`
  } else if (p.seasonal && !isTomato(p) && p.stage !== 'ready' && high < 40) {
    return `Cold spell · A high of ${high}°F paused root growth.`
  }
  return ''
}

export const heatLimit = (p: Placed) => (p.seasonal ? 5 : 2)
export function rootQuality(p: Placed, day: number, high: number, crowded: boolean) {
  if (!isRadish(p) || p.stage === 'sown') return
  // Seasonal roots have a longer thinning window. Heat before enlargement
  // does not count toward the quality of a root that has not formed yet.
  if (p.seasonal && p.stage !== 'ready' && developmentalStage(p) !== 'enlargement') return
  if (high >= 85) p.heatDays = (p.heatDays ?? 0) + 1
  // Crowding during enlargement leaves a mark even if thinned later.
  const small = !!p.quality?.includes('small') || (p.stage === 'growing' && crowded)
  const woody =
    !!p.quality?.includes('woody') ||
    (p.heatDays ?? 0) >= heatLimit(p) ||
    (p.readyDay !== undefined && day - p.readyDay >= (p.seasonal ? 6 : 2))
  p.quality = small ? (woody ? 'small and woody' : 'small') : woody ? 'woody' : undefined
  if (!p.quality) delete p.quality
}
