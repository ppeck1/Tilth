import type { Placed } from './types.ts'

// A week without progress merits a check. A player who chooses to wait
// gets another check every four weeks, never on the same morning twice.
export const checkDue = (p: Placed) => !!p.stillDays && (p.stillDays - 7) % 28 === 0

export function growthHint(p: Placed) {
  if ((p.stillDays ?? 0) < 7) return ''
  if (p.seedStage === 'bloom')
    return 'No new pods. Check for another flowering radish, open access for bees and mild, dry weather.'
  if (p.seedStage) return 'Seed development has slowed. Check soil moisture and the forecast.'
  if (p.stage === 'sown')
    return 'No shoots yet. Check the sowing depth, moisture and planting season before resowing.'
  if (p.stressed || p.wetStress)
    return 'Growth has stalled. Check soil moisture and the watering routine.'
  return 'Growth has stalled. Check the weather, crowding and soil. A soil test can help.'
}

export function trackGrowth(p: Placed, advanced: boolean) {
  if (!advanced) {
    p.stillDays = (p.stillDays ?? 0) + 1
    return checkDue(p) ? growthHint(p) : ''
  }
  const resumed = (p.stillDays ?? 0) >= 7 && !p.seedStage && p.stage !== 'sown'
  delete p.stillDays
  return resumed ? 'New growth is visible again.' : ''
}
