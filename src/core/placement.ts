import type { Bed, DayPart, Garden, Planting, Placed, ProductId, Spot } from './types.ts'
import { dayPartName, hotMidday } from './daylight.ts'
import { packetFor } from './cultivars.ts'
import { sowTraits } from './seedLife.ts'
import { buds, maxPicks } from './trusses.ts'
import type { RecordEvent } from './journal.ts'

export const MAX_PLANTS = 36
export const MAX_SEEDS_PER_HOLE = 3

export function siblings(b: Bed, p: Placed) {
  return plantsIn(b).filter((q) => (p.holeId ? q.holeId === p.holeId : q.id === p.id))
}
export function thinnable(b: Bed, p: Placed) {
  return siblings(b, p).filter((q) => q.stage !== 'sown')
}
export function plantLabel(p: Placed) {
  return positionLabel(p) + ((p.seedCount ?? 1) > 1 ? ` · #${p.seedIndex} of ${p.seedCount}` : '')
}
// Frozen gameplay inputs. Test alignment with the published packets; later
// editorial edits must not silently alter historical simulations.
const seedDepths = [0, 0.125, 0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4] as const
const forms = {
  'garden-zinnia-seed': { spacingIn: 12, rowIn: 12, depthIn: 0.25, depths: seedDepths },
  'cherry-belle-seed': { sowIn: 1, spacingIn: 2, rowIn: 12, depthIn: 0.5, depths: seedDepths },
  'italian-roma-bush-seed': { spacingIn: 24, rowIn: 36, depthIn: 0.25, depths: seedDepths },
  'italian-roma-bush-start': { spacingIn: 24, rowIn: 36, depthIn: 1, depths: [0, 1, 2, 3] as const },
}
export function spacingFor(id: ProductId): {
  sowIn?: number
  spacingIn: number
  rowIn: number
  depthIn: number
  depths: readonly number[]
} {
  return forms[id]
}
export function depthRule(id: ProductId, depth: number) {
  const ref = spacingFor(id).depthIn
  const seed = packetFor(id).form === 'seed'
  if (!seed) return { delay: depth === 3 ? 1 : 0, dry: depth === 0, blocked: false }
  return {
    delay: depth > ref ? Math.min(2, Math.ceil(depth / ref) - 1) : 0,
    dry: depth < ref,
    blocked: depth > 4 * ref,
  }
}
export function depthNote(id: ProductId, depth: number) {
  const r = depthRule(id, depth)
  if (r.blocked) return 'Game rule · Too deep for this seed to emerge.'
  if (r.delay)
    return (
      'Game rule · Allow ' +
      r.delay +
      ' extra moist ' +
      (r.delay === 1 ? 'day' : 'days') +
      ' for ' +
      (packetFor(id).form === 'seed' ? 'emergence.' : 'establishment.')
    )
  if (r.dry) return 'Game rule · Shallow placement needs 1 mm more water until established.'
  return packetFor(id).form === 'seed'
    ? 'Packet depth · No depth delay.'
    : 'Game rule · Keep leaves above the surface. No depth delay.'
}
export const isTomato = (p: Planting) => packetFor(p.productId).cultivar === 'italian-roma-bush'
export const isRadish = (p: Planting) => p.productId === 'cherry-belle-seed'
export const isZinnia = (p: Planting) => p.productId === 'garden-zinnia-seed'
export { maxPicks }
export const spent = (p: Placed) => isTomato(p) && p.picks >= maxPicks(p)
export function readyToCollect(p: Placed) {
  if (isZinnia(p)) return !!p.heads?.some((h) => h.stage === 'open' || h.stage === 'dry')
  return p.seedStage ? p.seedStage === 'dry-pods' : p.stage === 'ready' && !spent(p)
}

export function needsSpacing(b: Bed, p: Placed) {
  if (!isRadish(p) && !isZinnia(p)) return false
  const gap = spacingFor(p.productId).spacingIn
  return b.plants!.some(
    (q) => q !== p && q.stage !== 'sown' && Math.hypot(q.xIn - p.xIn, q.yIn - p.yIn) < gap,
  )
}
export function positionLabel(p: Spot) {
  return `${p.xIn}″ × ${p.yIn}″`
}
function centered(b: Bed, p: Planting): Placed {
  return {
    ...p,
    xIn: b.width * 12,
    yIn: b.height * 12,
    depthIn: spacingFor(p.productId).depthIn,
    inferred: true,
    establishment:
      p.stage === 'sown' || p.progress === 0
        ? 'waiting'
        : p.stage === 'sprout'
          ? 'emerged'
          : 'established',
    stressed: 0,
    delay: 0,
    lower: true,
    upper: true,
    picks: 0,
    heldN: 0,
    pauses: 0,
  }
}
export function plantsIn(b: Bed): Placed[] {
  return b.plants ?? (b.plant ? [centered(b, b.plant)] : [])
}
export function initBed(b: Bed, day: number) {
  b.plants = plantsIn(b)
  b.plant = null
  b.fieldDay = day
  b.moisture ??= b.watered ? 6 : 0
  b.nutrition = { available: 120, roots: 0, tops: 0, exported: 0, added: 0 }
}
export function expand(g: Garden, manual: boolean, record: RecordEvent) {
  if (g.layout || manual !== !g.soil)
    throw new Error('This garden already has positions or uses different rules.')
  g.soil ??= 'loam'
  g.layout = 'plots'
  g.cuttings = []
  for (const b of g.beds) initBed(b, g.day)
  record(
    'expand',
    'Opened a planting copy. Existing plants use inferred centers and default depths.' +
      (manual ? ' Started with sample loam.' : ''),
  )
}
export function findPlant(b: Bed, id: string | undefined) {
  const p = b.plants?.find((p) => p.id === id)
  if (!p) throw new Error('Choose a living plant in this plot.')
  return p
}
export function initialPlant(
  productId: ProductId,
  id: string,
  lotId: string,
  day: number,
  spot: Spot,
  seasonal?: true,
): Placed {
  const seed = packetFor(productId).form === 'seed'
  return {
    ...spot,
    ...(seasonal ? { seasonal } : {}),
    id,
    lotId,
    productId: productId,
    stage: seed ? 'sown' : 'growing',
    plantedDay: day,
    progress: 0,
    establishment: 'waiting',
    stressed: 0,
    delay: depthRule(productId, spot.depthIn).delay,
    lower: true,
    upper: true,
    picks: 0,
    heldN: 0,
    pauses: 0,
  }
}
export function place(
  g: Garden,
  b: Bed,
  lotId: string,
  id: string,
  spot: Spot | undefined,
  record: RecordEvent,
  count = 1,
  when?: DayPart,
  high = 0,
) {
  const lot = g.lots.find((l) => l.id === lotId)
  if (!lot || lot.remaining < 1) throw new Error('Choose an available seed or start.')
  const product = packetFor(lot.productId)
  if (
    !spot ||
    Array.isArray(spot) ||
    Object.keys(spot).length !== 3 ||
    !['xIn', 'yIn', 'depthIn'].every((key) => Object.hasOwn(spot, key)) ||
    !Number.isInteger(spot.xIn) ||
    !Number.isInteger(spot.yIn) ||
    spot.xIn < 1 ||
    spot.xIn >= b.width * 24 ||
    spot.yIn < 1 ||
    spot.yIn >= b.height * 24 ||
    !spacingFor(product.id).depths.includes(spot.depthIn)
  )
    throw new Error('Choose a position inside the bed and a valid planting depth.')
  if (
    !Number.isInteger(count) ||
    count < 1 ||
    count > MAX_SEEDS_PER_HOLE ||
    (count > 1 && (!g.seedbeds || product.form !== 'seed'))
  )
    throw new Error('Use one start or 1–3 seeds in each hole.')
  if (count > lot.remaining) throw new Error('Not enough seeds in this packet.')
  if (b.plants!.length + count > MAX_PLANTS) throw new Error('This edition allows 36 plants per plot.')
  if (b.plants!.some((p) => p.xIn === spot.xIn && p.yIn === spot.yIn))
    throw new Error('That position is occupied.')
  const seed = product.form === 'seed'
  lot.remaining -= count
  for (let j = 1; j <= count; j++) {
    // Player command IDs exclude "~", so later seedlings cannot collide.
    const plantingId = j === 1 ? id : `${id}~${j}`
    const p = initialPlant(product.id, plantingId, lotId, g.day, spot, g.seasonal)
    if (g.lifelike && seed)
      sowTraits(g, lot, lot.remaining + count - j, p, spacingFor(product.id).depthIn)
    if (g.lifelike && isTomato(p))
      p.trusses = buds(g.worldId + '|' + lot.id + '|' + (lot.remaining + count - j))
    if (lot.trayStress) {
      p.trayStress = lot.trayStress
      p.delay += lot.trayStress
    }
    if (when) {
      p.when = when
      if (!seed && hotMidday(high, when)) p.delay++
    }
    const metadata = g.seedbeds && seed ? { seedIndex: j, seedCount: count } : {}
    if (g.seedbeds && seed) Object.assign(p, { holeId: id }, metadata)
    b.plants!.push(p)
    record(
      'plant',
      `${seed ? 'Sowed' : 'Transplanted'} ${product.name} in plot ${g.beds.indexOf(b) + 1} at ${plantLabel(p)} · ${spot.depthIn}″ ${seed ? 'seed depth' : 'stem buried'}.${lot.source === 'cutting' ? ' From a rooted sucker.' : lot.source === 'tray' ? ' From the indoor tray.' : ''}${b.mulch ? ' Opened the mulch here.' : ''}${when ? ' · ' + dayPartName(when) : ''}`,
      { bedId: b.id, plantingId, lotId, productId: product.id, ...metadata, ...(when ? { when } : {}) },
    )
  }
}
