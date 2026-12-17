import { stream } from './seasons.ts'
import { weather } from './weather.ts'
import type { Garden, Tray } from './types.ts'

// UNH Extension, Growing Vegetables: Tomatoes, "Hardening Off" and UMD
// Extension, Planting Vegetable Transplants. Both describe gradual exposure.
// This ten-step schedule, weather cutoffs, local wind draw and recovery time
// are game assumptions. A day's high is only a proxy for a daytime outing.
const HOURS = [2, 3, 3, 4, 5, 5, 6, 6, 7, 8] as const
export const HARDENING_DAYS = HOURS.length
export const OUTDOOR_LIGHT = {
  shade: 'Sheltered shade',
  morning: 'Morning sun',
  sun: 'Longer sun',
} as const
export type OutdoorLight = keyof typeof OUTDOOR_LIGHT
const lightLevels = Object.keys(OUTDOOR_LIGHT) as OutdoorLight[]

export function exposurePlan(g: Garden, tray: Tray) {
  const { high, rain } = weather(g, g.day)
  const local = stream([g.worldId, g.region, 'tray-wind', g.day].join('|'))
  const wind = local < 0.12 ? 'Gusty' : local < 0.48 ? 'Breezy' : 'Calm'
  const pause =
    high < 60
      ? 'Too cool to go out'
      : high >= 96
        ? 'Too hot to go out'
        : wind === 'Gusty'
          ? 'Strong gusts · Stay inside'
          : rain >= 25
            ? 'Heavy rain · Stay inside'
            : ''
  const light: OutdoorLight = tray.outings < 2 ? 'shade' : tray.outings < 6 ? 'morning' : 'sun'
  const shorten = high >= 87 || high < 65 || (wind === 'Breezy' && light !== 'shade')
  const hours = Math.max(2, HOURS[tray.outings] - Number(shorten))
  const minHours = Math.max(2, hours - 1)
  const maxHours = Math.min(8, hours + Number(!shorten))
  return { wind, high, rain, pause, hours, minHours, maxHours, light, shorten }
}

// Use one assessment for the live preview and the replayed command.
export function assessExposure(
  plan: ReturnType<typeof exposurePlan>,
  hours: number,
  light: OutdoorLight,
) {
  if (!Number.isInteger(hours) || hours < 1 || hours > 8 || !lightLevels.includes(light))
    throw Error('Choose an outdoor light level and one to eight whole hours.')
  if (hours > plan.maxHours || lightLevels.indexOf(light) > lightLevels.indexOf(plan.light)) return 'rest'
  if (hours < plan.minHours || light !== plan.light) return 'repeat'
  return 'progress'
}
