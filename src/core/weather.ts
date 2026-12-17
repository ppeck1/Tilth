import { packetFor } from './cultivars.ts'
import { allocation } from './resources.ts'
import { layerBalance, soilProfiles } from './hydrology.ts'
export { soilProfiles } from './hydrology.ts'
import { calendar } from './calendar.ts'
import { seasonRain, stream } from './seasons.ts'
import { groundCover, WEED_MM } from './weeds.ts'
import type { Garden, Bed, DayPart } from './types.ts'

// 1991–2020 airport normals. Monthly mean daily high/low in °F, total precip in inches.
// Only these monthly anchors are measured. The daily sequence is a repeatable game scenario.
const normals = {
  columbus: {
    url: 'https://www.ncei.noaa.gov/access/services/data/v1?dataset=normals-monthly-1991-2020&endDate=9996-12-31&format=pdf&startDate=0001-01-01&stations=USW00014821',
    highs: [37.1, 40.8, 51.1, 64.1, 74.1, 82.2, 85.4, 84.1, 77.8, 65.5, 52.3, 41.5],
    lows: [22, 24.2, 32, 42.2, 52.4, 61.6, 65.4, 63.9, 56.5, 44.8, 35, 27.4],
    precipitation: [3, 2.41, 3.62, 3.85, 3.99, 4.33, 4.67, 3.74, 3.14, 2.9, 2.79, 3.13],
  },
  orlando: {
    url: 'https://climatecenter.fsu.edu/index.php?catid=131&id=565&option=com_content&view=article',
    highs: [71.8, 74.9, 78.9, 83.6, 88.4, 90.8, 92, 91.6, 89.6, 84.7, 78.3, 73.8],
    lows: [49.5, 52.4, 55.8, 60.7, 66.3, 71.6, 73.2, 73.7, 72.4, 66.2, 58.2, 52.9],
    precipitation: [2.48, 2.04, 3.03, 2.58, 4.02, 8.05, 7.46, 7.69, 6.37, 3.46, 1.79, 2.48],
  },
}
export const climateSource = (garden: Pick<Garden, 'region'>) => normals[garden.region].url

export const HAND_WATER_MM = 6
export const GROWTH_MM = 3
export const FREEZING_F = 32

// Salt by region and purpose, never by actions taken, system clock or views.
export function sample(seed: number) {
  let n = Math.imul(seed ^ (seed >>> 16), 0x45d9f3b)
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}

// Overlapping four-day weather systems give warm and cool spells without
// imposing fixed start dates. Monthly means stay anchored to the station.
// The regional spreads and persistence are game settings, not observations.
function temperatures(g: Garden, day: number, normalHigh: number, normalLow: number) {
  const key = g.worldId + '|' + g.region + '|temperature|'
  const draw = (offset: number) => 2 * stream(key + (day - offset)) - 1
  const ohio = g.region === 'columbus'
  const spread = ohio ? 6.7 + (86 - normalHigh) / 9 : 3.2 + (92 - normalHigh) / 4.1
  const front = (draw(0) + 2 * draw(1) + 2 * draw(2) + draw(3)) / 2
  // Sharper cold fronts, especially in Florida. The weighted draws have
  // variance 5/6, so this skew leaves the expected temperature unchanged.
  const spell = spread * (front - (ohio ? 0.08 : 0.2) * (front ** 2 - 5 / 6))
  return {
    high: Math.round(normalHigh + spell + 8 * (stream(key + 'high|' + day) - 0.5)),
    low: Math.round(normalLow + spell + 6 * (stream(key + 'low|' + day) - 0.5)),
  }
}

export function weather(g: Garden, day: number) {
  const series = normals[g.region]
  const date = calendar(day)
  const month = date.getUTCMonth()
  const days = new Date(Date.UTC(date.getUTCFullYear(), month + 1, 0)).getUTCDate()
  const t = (date.getUTCDate() - 0.5) / days - 0.5
  const adjacent = (month + (t < 0 ? 11 : 1)) % 12
  const blend = (values: number[]) => values[month] + Math.abs(t) * (values[adjacent] - values[month])
  const key = (g.region === 'columbus' ? 1900 : 87000) + day
  const deviation = (sample(Math.floor(key / 3)) * 2 - 1) * (g.region === 'columbus' ? 9 : 5)
  const { high, low } =
    g.longevity && day >= g.biologyStart!
      ? temperatures(g, day, blend(series.highs), blend(series.lows))
      : {
          high: Math.round(blend(series.highs) + deviation + (sample(key + 30000) - 0.5) * 8),
          low: Math.round(blend(series.lows) + deviation + (sample(key + 40000) - 0.5) * 6),
        }
  // About ten events per month with a mean depth near one tenth the monthly normal.
  const rain =
    g.lifelike && day >= g.seasonStart!
      ? seasonRain(g, day, (series.precipitation[month] * 25.4) / days)
      : sample(key) < 1 / 3
        ? Math.round(series.precipitation[month] * 2.54 * (0.25 + 1.5 * sample(key + 60000)))
        : 0
  return { day, high, low, rain }
}
export function forecast(g: Garden) {
  return Array.from({ length: 7 }, (_, index) => weather(g, g.day + index))
}
export function waterHistory(g: Garden, bed: Bed) {
  const hand = new Set<number>()
  const automatic = new Set<number>()
  const totals = new Map<
    number,
    { count: number; applied: number; times: DayPart[]; delivered: number }
  >()
  let first = Math.max(1, g.day - 6, bed.fieldDay ?? 1)
  for (const e of g.journal) {
    if (e.bedId !== bed.id) continue
    if (e.type === 'build') first = Math.max(first, e.day)
    if (e.type === 'water' && e.day >= first) {
      ;(e.automatic ? automatic : hand).add(e.day)
      if (g.living) {
        const entry = totals.get(e.day) ?? { count: 0, applied: 0, times: [] as DayPart[], delivered: 0 }
        entry.count++
        entry.applied += e.applied ?? HAND_WATER_MM
        if (e.when && e.delivered !== undefined) {
          entry.times.push(e.when)
          entry.delivered += e.delivered
        }
        totals.set(e.day, entry)
      }
    }
  }
  return Array.from({ length: g.day - first + 1 }, (_, i) => {
    const day = first + i
    const total = totals.get(day)
    return {
      day,
      hand: hand.has(day),
      ...(g.living ? { count: total?.count ?? 0, applied: total?.applied ?? 0 } : {}),
      ...(total && total.times.length === total.count
        ? { times: total.times, delivered: total.delivered }
        : {}),
      ...(g.seasonal ? { automatic: automatic.has(day) } : {}),
      rain: g.soil && day < g.day ? weather(g, day).rain : 0,
    }
  })
}

export function balance(g: Garden, bed: Bed, day = g.day) {
  const { high, low, rain } = weather(g, day)
  if (g.living && bed.living) {
    const plan = layerBalance(g, bed, rain, high, day)
    return { ...plan, rain, high, low, cold: false, grows: plan.available - plan.weeds >= GROWTH_MM }
  }
  const legacy = { drainage: 0, surfaceAvailable: 0, surfaceLeft: 0, rootLeft: 0, soggy: false }
  if (!g.soil)
    return {
      ...legacy,
      grows: bed.watered,
      available: 0,
      rain: 0,
      used: 0,
      left: 0,
      high,
      low,
      cold: false,
      weeds: 0,
      overflow: 0,
      shares: [],
    }
  const available = Math.min(soilProfiles[g.soil].capacity, (bed.moisture ?? 0) + rain)
  const overflow = (bed.moisture ?? 0) + rain - available
  const weeds = groundCover(bed) === 'mat' ? Math.min(WEED_MM, available) : 0
  const plan = bed.plants ? allocation(bed, available - weeds, high) : undefined
  const used = plan?.used ?? Math.min(available - weeds, high >= 85 ? 5 : 3)
  // A reversible playtest pause, never a prediction of establishment or damage.
  const cold =
    !!bed.plant && packetFor(bed.plant.productId).cultivar === 'italian-roma-bush' && low <= FREEZING_F
  return {
    ...legacy,
    grows: !cold && available - weeds >= GROWTH_MM,
    available,
    rain,
    used,
    left: plan ? Math.max(0, available - weeds - used) : available - used - weeds,
    high,
    low,
    cold,
    weeds,
    overflow,
    shares: plan?.shares ?? [],
  }
}
