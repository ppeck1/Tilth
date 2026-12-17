import type { Garden } from './types.ts'

// Deterministic independent streams. The garden ID survives export/import.
// Digging, menus, frame rate and UUIDs generated for unrelated actions never
// alter a forecast. This is a game distribution, not historical storm data.
export function stream(text: string) {
  let n = 2166136261
  for (let i = 0; i < text.length; i++) n = Math.imul(n ^ text.charCodeAt(i), 16777619)
  n = Math.imul(n ^ (n >>> 16), 0x7feb352d)
  n = Math.imul(n ^ (n >>> 15), 0x846ca68b)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}

export function seasonRain(g: Pick<Garden, 'worldId' | 'region'>, day: number, dailyMean: number) {
  // Independent fronts have one to three wet days. Overlapping fronts
  // combine. Normalize the skewed intensity by expected wet-day weights.
  const origin = g.worldId + '|' + g.region + '|rain|'
  const frequency = Math.min(0.34, 0.13 + dailyMean * 0.022)
  const scale = dailyMean / (frequency * (1 + 0.38 * 0.65 + 0.12 * 0.35))
  let mm = 0
  for (let age = 0; age <= 2; age++) {
    const id = origin + (day - age)
    if (stream(id) >= frequency) continue
    const length = stream(id + '|duration')
    if ((age === 1 && length >= 0.38) || (age === 2 && length >= 0.12)) continue
    // A light shower is common, a brief downpour less so.
    const intensity = 0.08 + 3.68 * stream(id + '|depth|' + age) ** 3
    mm += scale * intensity * [1, 0.65, 0.35][age]
  }
  return Math.round(mm)
}
