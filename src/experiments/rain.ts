// Standalone reproduction of Build Plan v3 §08. These observations never
// supply weather or growth parameters to the playable garden.
export type RainInches = number | 'T'

export const JULY_2024 = {
  KCMH: [
    0,
    0,
    0.7,
    'T',
    'T',
    0,
    0,
    0,
    'T',
    0.04,
    0,
    0,
    0.13,
    0.1,
    0.17,
    'T',
    0.41,
    0,
    0,
    0,
    0,
    0.11,
    0.04,
    0,
    0,
    0,
    0,
    0,
    0.02,
    0.11,
    'T',
  ],
  KMCO: [
    0,
    0,
    0,
    0.17,
    0,
    0,
    0,
    1.85,
    0.03,
    0,
    0.03,
    0,
    0.02,
    0.28,
    0.4,
    0.12,
    0,
    0,
    0,
    0,
    0,
    0,
    'T',
    'T',
    0.07,
    'T',
    0.26,
    1.35,
    0.11,
    0.1,
    0,
  ],
} as const

const BED_M2 = 3
const ROOF_M2 = 10
const CAPTURE = 0.8
const BED_LIMIT_MM = 20
const DEMAND_MM = 3.5

export function simulateJuly(
  observations: readonly RainInches[],
  barrelCapacityL: number,
  timing: 'reported' | 'even' = 'reported',
) {
  if (observations.length !== 31) throw new Error('July requires 31 daily observations.')
  if (!Number.isFinite(barrelCapacityL) || barrelCapacityL < 0)
    throw new Error('Invalid barrel capacity.')
  const depths = Array.from(observations, (rain, index) => {
    if (rain === 'T') return 0
    if (!Number.isFinite(rain) || rain < 0) throw new Error(`Invalid rainfall for July ${index + 1}.`)
    return rain * 25.4
  })
  const totalRainMm = depths.reduce((sum, mm) => sum + mm, 0)
  let bedMm = BED_LIMIT_MM * 0.7
  let storedL = 0
  const days = depths.map((observedMm, index) => {
    const rainMm = timing === 'even' ? totalRainMm / depths.length : observedMm
    const drainageMm = Math.max(0, bedMm + rainMm - BED_LIMIT_MM)
    bedMm = Math.min(BED_LIMIT_MM, bedMm + rainMm)
    const capturedL = rainMm * ROOF_M2 * CAPTURE
    const spilledL = Math.max(0, storedL + capturedL - barrelCapacityL)
    storedL = Math.min(barrelCapacityL, storedL + capturedL)

    // End-of-day draw. The exercise can use today's storm to meet today's
    // demand. One mm over one square metre is one litre.
    const drawnL = Math.min(storedL, BED_M2 * Math.max(0, DEMAND_MM - bedMm))
    storedL -= drawnL
    bedMm += drawnL / BED_M2
    const usedMm = Math.min(DEMAND_MM, bedMm)
    bedMm -= usedMm
    return {
      day: index + 1,
      observation: observations[index],
      rainMm,
      drainageMm,
      bedMm,
      capturedL,
      spilledL,
      storedL,
      drawnL,
      usedMm,
      unmetMm: DEMAND_MM - usedMm,
    }
  })
  return {
    timing,
    totalRainMm,
    days,
    shortDays: days.filter((day) => day.unmetMm > 1e-6).length,
    totalUnmetMm: days.reduce((sum, day) => sum + day.unmetMm, 0),
  }
}
