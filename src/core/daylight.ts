import type { DayPart, Garden } from './types.ts'

export const dayParts: readonly DayPart[] = ['morning', 'midday', 'evening']
export const dayPartName = (when: DayPart) =>
  ({
    morning: 'Morning',
    midday: 'Midday',
    evening: 'Evening',
  })[when]

// Earlier gardens have no observations of time of day. Only new actions in
// a memory garden get a default. Never back-fill their pre-conversion history.
export function actionTime(g: Garden, when?: DayPart) {
  if (when !== undefined && (!g.memory || !dayParts.includes(when)))
    throw new Error('Choose morning, midday or evening in a Garden Memory garden.')
  return g.memory ? (when ?? 'morning') : undefined
}

// Illustrative tuning. A daily high stands in for exposure at midday.
// Water reaching the soil still has to pass through ordinary drainage,
// competition and evaporation. These modifiers do not predict field losses.
export const hotMidday = (high: number, when?: DayPart) => when === 'midday' && high >= 85

export function waterDelivery(
  amount: number,
  high: number,
  when: DayPart | undefined,
  mulch: boolean,
  drip: boolean,
) {
  if (drip || !hotMidday(high, when)) return amount
  const loss = (high >= 90 ? 2 : 1) * (mulch ? 0.5 : 1)
  return Math.max(0, amount - loss)
}
