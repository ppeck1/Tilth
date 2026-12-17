import type { Bed, Garden, SoilLife } from './types.ts'
import { stream } from './seasons.ts'

// Scenario values, not local soil survey data. pH stays fixed for this
// version. Organic inputs and aerobic activity are separate 0–100 game
// indices. Neither is a lab concentration or an extra source of N, P or K.
export function initializeSoilLife(g: Garden, b: Bed) {
  const key = [g.worldId, g.region, 'soil', b.x, b.y, b.kind].join('|')
  const ph = (54 + Math.floor(27 * stream(key + '|ph'))) / 10
  const organic =
    (g.soil === 'sand' ? 24 : g.soil === 'clay' ? 40 : 36) + Math.floor(12 * stream(key + '|organic'))
  const recovering = (b.nutrition?.recoveryUntil ?? 0) > g.day
  b.life = { ph, organic, activity: organic + (recovering ? -16 : 12) }
}

export function addOrganic(b: Bed, amount: number) {
  if (b.life) b.life.organic = Math.min(100, b.life.organic + amount)
}

export function disturb(b: Bed) {
  if (!b.life) return
  b.life.activity = Math.max(0, b.life.activity - 30)
  b.life.organic = Math.max(0, b.life.organic - 1)
}

export const slowPH = (life: SoilLife) => life.ph < 5.8 || life.ph > 7.7
export const lowActivity = (life: SoilLife) => life.activity < 35

// A smoothed game response to temperature, aeration, water and carbon
// inputs. Living roots can support recovery. Persistent saturation limits
// the aerobic pathway even if the bed has plenty of organic material.
export function cyclingRate(b: Bed, moist: boolean, temperature: number) {
  const life = b.life!
  const roots = b.plants?.some((p) => p.stage !== 'sown')
  const cold = temperature < 50
  const food = life.organic + 14 + (roots ? 16 : 0) + (b.mulch ? 5 : 0)
  const target = Math.max(
    0,
    Math.min(
      100,
      Math.round(food) - (slowPH(life) ? 16 : 0) - (cold ? 25 : 0) - (moist ? 0 : b.wetDays ? 60 : 36),
    ),
  )
  const change = Math.max(-4, Math.min(roots ? 4 : 2, target - life.activity))
  life.activity += change
  if (moist && !cold && !roots && !b.mulch) life.organic = Math.max(0, life.organic - 1 / 16)
  return cold || slowPH(life) || lowActivity(life) ? 0.5 : 1
}
