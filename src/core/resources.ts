import type { Bed, Placed } from './types.ts'
import { depthRule, isTomato, isZinnia, spacingFor, spent } from './placement.ts'
import { developmentalStage, nitrogenDue } from './development.ts'

// Plant demand and sunlight are playtest rules. Divide each square inch's
// supply once. A pour splits the old shared reservoir into square-foot
// zones. Roots crossing a boundary can still draw from both sides.
export const waterIndex = (b: Bed, xIn: number, yIn: number) =>
  Math.floor(yIn / 12) * (b.width * 2) + Math.floor(xIn / 12)
export interface ZoneSupply {
  net: number
  upper: number
}
export function mm(value: number) {
  return String(Math.round(value * 100) / 100)
}
export function radius(p: Placed) {
  const full = spacingFor(p.productId).spacingIn / 2
  if (p.seasonal && (isTomato(p) || isZinnia(p))) {
    switch (developmentalStage(p)) {
      case 'sown':
      case 'germinated':
        return 1
      case 'sprout':
        return 2
      case 'true-leaves':
        return 4
      case 'transplant':
        return 5
      case 'vegetative':
        return Math.min(full, 8)
      default:
        return full
    }
  }
  return !isTomato(p)
    ? full
    : p.stage === 'sown'
      ? 1
      : p.stage === 'sprout'
        ? 3
        : p.progress < 2
          ? 6
          : full
}
function canopy(p: Placed) {
  if (p.stage === 'sown') return 0
  if (p.stage === 'sprout') return 1
  return radius(p) * (p.lower ? 1 : 0.8) * (p.upper ? 1 : 0.8)
}
function dailyDemand(b: Bed, p: Placed) {
  if (!b.seedbed) return 3
  if (p.stage === 'sown') return 2
  if (p.stage === 'sprout') return 1
  if (p.seasonal) {
    switch (developmentalStage(p)) {
      case 'transplant':
      case 'true-leaves':
      case 'enlargement':
      case 'vegetative':
        return 2
      default:
        return 3
    }
  }
  return !isTomato(p) && p.stage === 'growing' ? 2 : 3
}
export function allocation(b: Bed, net: number, high: number, surface?: number, zones?: ZoneSupply[]) {
  const width = b.width * 24,
    height = b.height * 24
  const area = width * height
  const ambient = (b.mulch ? 1 : 3) + (high >= 85 ? 2 : 0)
  const byZone = zones?.map(({ upper }) => {
    const bare = 144 * Math.min(upper, ambient)
    return { used: bare, surfaceUsed: bare }
  })
  if (!b.plants?.length) {
    if (byZone) {
      const used = byZone.reduce((sum, s) => sum + s.used, 0) / area
      return { used, surfaceUsed: used, shares: [], byZone }
    }
    const used = Math.min(surface ?? net, ambient)
    return { used, surfaceUsed: used, shares: [] }
  }
  const demand = new Uint16Array(area)
  const layered = surface !== undefined
  // Most beds have only a few active cells. Bare cells all lose the same
  // amount to evaporation, so the layered path can account for them in bulk.
  const rooted: number[] = []
  const shallow =
    layered && b.plants.some((p) => p.stage === 'sprout') ? new Uint16Array(area) : undefined
  const plants = [...b.plants!].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
  const targets = plants.map((p) => {
    const r = radius(p)
    const checkSeedbed = b.seedbed && p.stage === 'sown'
    const base = dailyDemand(b, p)
    const need = base + Number(p.establishment !== 'established' && depthRule(p.productId, p.depthIn).dry)
    const cells: number[] = []
    // Seeds check moisture at the same spot without taking a mature
    // plant's share. Only emerged plants draw on the cell budget.
    if (!checkSeedbed)
      for (let y = Math.max(0, p.yIn - r); y < Math.min(height, p.yIn + r); y++)
        for (let x = Math.max(0, p.xIn - r); x < Math.min(width, p.xIn + r); x++) {
          const k = y * width + x
          cells.push(k)
          if (layered && !demand[k]) rooted.push(k)
          demand[k] += need
          if (shallow && p.stage === 'sprout') shallow[k] += need
        }
    return { p, need, cells, checkSeedbed }
  })
  let used = 0,
    surfaceUsed = 0
  // A sprout has access only to the surface layer. Start with a common
  // fraction of demand, then offer inaccessible deeper water to older
  // plants. Every cell pays its combined evaporation and uptake cost once.
  const upperFraction = shallow ? new Float64Array(area) : undefined
  const deepFraction = shallow || zones ? new Float64Array(area) : undefined
  if (layered) {
    surfaceUsed = used = (area - rooted.length) * Math.min(surface, ambient)
    for (const k of rooted) {
      const index = zones ? waterIndex(b, k % width, Math.floor(k / width)) : 0
      const supply = zones?.[index].net ?? net
      const upper = zones?.[index].upper ?? surface
      const small = shallow?.[k] ?? 0
      const large = demand[k] - small
      const upperTake = small ? Math.min(upper, small * Math.min(1, supply / demand[k])) : 0
      const deepTake = Math.min(large, supply - upperTake)
      if (small && upperFraction) upperFraction[k] = upperTake / small
      if (large && deepFraction) deepFraction[k] = deepTake / large
      const fromRoots = Math.min(supply - upper, deepTake)
      const uptake = upperTake + deepTake
      const fromSurface = Math.min(upper, Math.max(ambient, uptake) - fromRoots)
      if (byZone) {
        // Replace the bare inch already counted with this rooted inch.
        const extra = fromSurface - Math.min(upper, ambient)
        byZone[index].surfaceUsed += extra
        byZone[index].used += fromRoots + extra
        continue
      }
      used += fromRoots + fromSurface
      surfaceUsed += fromSurface
    }
    if (byZone) {
      used = byZone.reduce((sum, s) => sum + s.used, 0)
      surfaceUsed = byZone.reduce((sum, s) => sum + s.surfaceUsed, 0)
    }
  } else {
    for (const n of demand) used += Math.min(net, Math.max(n, ambient))
  }
  const shares = targets.map(({ p, need, cells, checkSeedbed }) => {
    let uptake = 0,
      shared = 0
    const fractions = p.stage === 'sprout' ? upperFraction : deepFraction
    for (const cell of cells) {
      const requests = demand[cell]
      if (requests > need) shared++
      uptake += need * (fractions ? fractions[cell] : Math.min(1, net / requests))
    }
    let shade = 0,
      nearest = Infinity
    for (const other of plants) {
      if (p === other) continue
      const distance = Math.hypot(other.xIn - p.xIn, other.yIn - p.yIn)
      nearest = Math.min(nearest, distance)
      const cover = canopy(other)
      // Taller mature growth casts the strongest shade. Equal-height plants
      // both lose some light in a close canopy.
      if (p.stage !== 'sown' && cover > 0 && cover >= canopy(p)) {
        shade = Math.max(shade, Math.min(1, Math.max(0, 1 - distance / (cover + canopy(p)))))
      }
    }
    return {
      id: p.id,
      need,
      received: checkSeedbed
        ? Math.min(zones?.[waterIndex(b, p.xIn, p.yIn)].upper ?? surface ?? net, need)
        : uptake / cells.length,
      withdrawn: uptake / area,
      shade,
      nearest,
      shared: checkSeedbed ? 0 : shared / cells.length,
      nitrogen:
        checkSeedbed || p.stage === 'ready' || spent(p)
          ? 0
          : p.seasonal
            ? nitrogenDue(p)
            : isTomato(p)
              ? 3
              : 1,
    }
  })
  return {
    used: Math.min(net, used / area),
    surfaceUsed: surfaceUsed / area,
    shares,
    ...(byZone ? { byZone } : {}),
  }
}
