import { allocation, waterIndex } from './resources.ts'
export { waterIndex } from './resources.ts'
import { hotMidday } from './daylight.ts'
import { groundCover, WEED_MM } from './weeds.ts'
import type { Garden, Bed, WaterCell } from './types.ts'

// Game profiles in mm of water per unit area. Capacity means the amount
// held after free drainage. Excess can temporarily pool above this level.
export const soilProfiles = {
  sand: { name: 'Sand', sand: 90, silt: 5, clay: 5, capacity: 5 },
  loam: { name: 'Loam', sand: 40, silt: 40, clay: 20, capacity: 16 },
  clay: { name: 'Clay', sand: 20, silt: 25, clay: 55, capacity: 11 },
} as const
const layers = {
  sand: { surface: 3, drain: 14, rise: 0.5 },
  loam: { surface: 5, drain: 9, rise: 2 },
  clay: { surface: 4, drain: 3, rise: 1.5 },
} as const
export const MAX_WATERINGS = 3
const MAX_PONDING = 12
const SOGGY_EXCESS = 3
export const WET_LOSS_DAYS = 5

function applications(b: Bed) {
  return b.waterings ?? Number(b.watered)
}
export function canWater(b: Bed) {
  return b.living ? applications(b) < MAX_WATERINGS : !b.watered
}

// Keep the total as the source of truth. An older bed with no layer
// record splits its saved water in proportion to layer capacity.
export function waterState(g: Garden, b: Bed, cell?: WaterCell) {
  const soil = g.soil ?? 'loam'
  const capacity = soilProfiles[soil].capacity
  const surfaceCapacity = layers[soil].surface
  const rootCapacity = capacity - surfaceCapacity
  const total = cell?.moisture ?? b.moisture ?? 0
  const surface = cell?.surface ?? b.surface ?? (total * surfaceCapacity) / capacity
  const root = total - surface
  const wetDays = cell?.wetDays ?? b.wetDays ?? 0
  const soggy = total > capacity
  const sign = soggy
    ? 'Water is pooling on the surface.'
    : surface >= surfaceCapacity * 0.85
      ? 'The surface is dark and wet.'
      : surface >= 2
        ? 'The surface feels damp.'
        : surface >= 1
          ? 'The surface is drying out.'
          : 'The surface feels dry.'
  return {
    surface,
    root,
    total,
    capacity,
    surfaceCapacity,
    rootCapacity,
    wetDays,
    waterings: applications(b),
    soggy,
    sign,
  }
}
export function cellWater(g: Garden, b: Bed, index: number) {
  return waterState(g, b, b.waterCells?.[index])
}

// Water enters from above. Fill the upper zone first, then the deeper
// layer. Keep any surplus in the surface pool until the day is resolved.
function infiltrate(total: number, upper: number, surfaceCapacity: number, rootCapacity: number) {
  return Math.max(total - rootCapacity, Math.min(surfaceCapacity, upper))
}
export function addWater(g: Garden, b: Bed, mm: number): Bed {
  if (b.waterCells)
    return distributeWater(
      g,
      b,
      b.waterCells.map(() => mm),
    )
  const { total, surface, surfaceCapacity, rootCapacity, waterings } = waterState(g, b)
  return {
    ...b,
    moisture: total + mm,
    surface: infiltrate(total + mm, surface + mm, surfaceCapacity, rootCapacity),
    watered: true,
    waterings: waterings + 1,
  }
}

function mean<T>(rows: T[], read: (row: T) => number) {
  return rows.reduce((total, row) => total + read(row), 0) / rows.length
}

// A cell holds its own upper and lower stores even after the can has
// been put away. The old bed fields remain area-weighted meter readings.
export function distributeWater(g: Garden, b: Bed, doses: number[]): Bed {
  const waterCells = doses.map((mm, i) => {
    const { total, surface, wetDays, surfaceCapacity, rootCapacity } = cellWater(g, b, i)
    return {
      moisture: total + mm,
      surface: infiltrate(total + mm, surface + mm, surfaceCapacity, rootCapacity),
      wetDays,
    }
  })
  return {
    ...b,
    moisture: mean(waterCells, (c) => c.moisture),
    surface: mean(waterCells, (c) => c.surface),
    waterCells,
    watered: true,
    waterings: applications(b) + 1,
  }
}

// Rain and earlier irrigation share one daily drainage allowance. Seedlings
// use the surface. Established roots can draw from both layers. Model
// capillary rise only after use, so a dry surface can limit emergence today
// even when a deeper root already has access to water.
export function layerBalance(g: Garden, b: Bed, rain: number, high: number, day = g.day) {
  const { surface, total, capacity, surfaceCapacity, rootCapacity, wetDays } = waterState(g, b)
  const profile = layers[g.soil!]
  const cover = groundCover(b) === 'mat'
  const supplies = (b.waterCells ?? [{ moisture: total, surface, wetDays }]).map((cell) => {
    const excess = Math.max(0, cell.moisture + rain - capacity)
    const drainage = Math.min(excess, profile.drain + (b.kind === 'raised' ? 2 : 0))
    const overflow = Math.max(0, excess - drainage - MAX_PONDING)
    const available = cell.moisture + rain - drainage - overflow
    const surfaceAvailable = infiltrate(available, cell.surface + rain, surfaceCapacity, rootCapacity)
    const weeds = cover ? Math.min(WEED_MM, available) : 0
    const net = available - weeds
    // Established volunteer roots draw from the deeper store first.
    const upper = Math.min(net, surfaceAvailable)
    return {
      net,
      upper,
      drainage,
      overflow,
      available,
      surfaceAvailable,
      weeds,
      wetDays: available >= capacity + SOGGY_EXCESS ? cell.wetDays + 1 : 0,
    }
  })
  const net = mean(supplies, (s) => s.net)
  const upper = mean(supplies, (s) => s.upper)
  const { shares, used, surfaceUsed, byZone } = allocation(
    b,
    net,
    high,
    upper,
    b.waterCells ? supplies : undefined,
  )
  // The seed checks local moisture without drawing water. A hot midday
  // sowing on bare ground needs an extra millimeter at that spot today.
  // Multiple seeds in one hole still check the same surface.
  if (g.memory && !b.mulch) {
    for (const p of b.plants ?? []) {
      if (p.stage !== 'sown' || p.plantedDay !== day || !hotMidday(high, p.when)) continue
      const share = shares.find((s) => s.id === p.id)!
      share.need++
      const local = b.waterCells ? supplies[waterIndex(b, p.xIn, p.yIn)].upper : upper
      share.received = Math.min(local, share.need)
    }
  }
  const stores = supplies.map((s, i) => {
    const spent = byZone ? byZone[i].used / 144 : used
    const fromTop = byZone ? byZone[i].surfaceUsed / 144 : surfaceUsed
    const left = Math.max(0, s.net - spent)
    const top = infiltrate(left, Math.max(0, s.upper - fromTop), surfaceCapacity, rootCapacity)
    const rise = Math.min(profile.rise, Math.max(0, left - top), Math.max(0, surfaceCapacity / 2 - top))
    return { moisture: left, surface: Math.min(left, top + rise), wetDays: s.wetDays }
  })
  const left = mean(stores, (s) => s.moisture)
  const surfaceLeft = mean(stores, (s) => s.surface)
  const available = mean(supplies, (s) => s.available)
  return {
    available,
    drainage: mean(supplies, (s) => s.drainage),
    overflow: mean(supplies, (s) => s.overflow),
    weeds: mean(supplies, (s) => s.weeds),
    shares,
    used,
    left,
    surfaceAvailable: mean(supplies, (s) => s.surfaceAvailable),
    surfaceLeft,
    rootLeft: left - surfaceLeft,
    soggy: available >= capacity + SOGGY_EXCESS,
    ...(b.waterCells ? { nextCells: stores } : {}),
  }
}
