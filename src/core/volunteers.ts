import { stream } from './seasons.ts'
import type { Garden, Bed, Placed, Command, FallenSeed } from './types.ts'
import type { RecordEvent } from './journal.ts'
import { seedbedMinimum, seedbedTemperature } from './seedbed.ts'
import { initialPlant, MAX_PLANTS, spacingFor, plantLabel } from './placement.ts'
import { packetFor } from './cultivars.ts'
import { weather } from './weather.ts'
import { cellWater, waterIndex } from './hydrology.ts'

const dryHead = (p: Placed) => p.heads?.find((h) => h.stage === 'dry' && !h.bagged)
const shedding = (p: Placed) => !p.droppedSeed && (p.seedStage === 'dry-pods' || !!dryHead(p))

// Annotate only new receipts whose outcome depends on these rules. Earlier
// schema-9 receipts replay verbatim, even in a garden with mature flowers.
function usesLivingGround(g: Garden, c: Command) {
  if (!g.flowers) return false
  if (c.type === 'soil') return c.care === 'till'
  if (c.type === 'clear')
    return (
      c.tops === 'leave' &&
      !!g.beds.find((b) => b.id === c.bedId)?.plants?.some((p) => p.id === c.plantingId && shedding(p))
    )
  return c.type === 'endDay' && g.beds.some((b) => b.fallen?.length || b.plants?.some(shedding))
}
export function groundReceipt(g: Garden, c: Command): Command {
  if (
    c &&
    (c.type === 'endDay' || c.type === 'clear' || c.type === 'soil') &&
    !Object.hasOwn(c, 'wild') &&
    usesLivingGround(g, c)
  )
    return { ...c, wild: true }
  return c
}
export function verifyGround(g: Garden, c: Command) {
  if ('wild' in c && (c.wild !== true || !usesLivingGround(g, c)))
    throw Error('Invalid living soil action.')
}

// One potential recruit per parent. Never consume a stored packet. Its
// location stays fixed, even across a winter or after clearing the parent.
export function scatter(g: Garden, b: Bed, p: Placed, record: RecordEvent) {
  if (!shedding(p) || (b.fallen?.length ?? 0) >= 6) return
  const head = dryHead(p)
  const xIn = p.xIn + (p.xIn + 10 < b.width * 24 ? 10 : -10)
  const yIn = p.yIn + (p.yIn + 7 < b.height * 24 ? 7 : -7)
  const seed: FallenSeed = {
    parentId: p.id,
    productId: p.productId,
    day: g.day,
    nights: 0,
    xIn,
    yIn,
    depthIn: spacingFor(p.productId).depthIn,
    ...(head ? { headId: head.id } : {}),
  }
  if (g.stewardship) {
    const key = [
      g.worldId,
      'fallen',
      g.beds.indexOf(b),
      p.productId,
      p.xIn,
      p.yIn,
      p.plantedDay,
      g.day,
    ].join('|')
    const angle = stream(key + '|angle') * 2 * Math.PI
    const radius = 3 + stream(key + '|radius') * 12
    const offset = (v: number, d: number, tiles: number) =>
      Math.max(1, Math.min(tiles * 24 - 1, Math.round(v + radius * d)))
    seed.xIn = offset(p.xIn, Math.cos(angle), b.width)
    seed.yIn = offset(p.yIn, Math.sin(angle), b.height)
    // A fraction waits for a later season. The draw travels with the seed.
    seed.wakes =
      g.day + Math.floor(stream(key + '|rest') * 19) + (stream(key + '|carry') < 0.36 ? 150 : 0)
    seed.roll = stream(key + '|survival')
  }
  ;(b.fallen ??= []).push(seed)
  p.droppedSeed = true
  record(
    'seedStage',
    `Plot ${g.beds.indexOf(b) + 1} · Loose seed fell from ${head ? 'zinnia head ' + head.id : 'dry radish pods'}. Watch for a volunteer.`,
    { bedId: b.id, plantingId: p.id, lotId: p.lotId, productId: p.productId },
  )
}

// Check the actual square before overnight losses. Delay emergence until
// the next morning so a volunteer never gets a free extra growth day.
export function settleSeeds(g: Garden, record: RecordEvent) {
  const { rain, low } = weather(g, g.day)
  for (const b of g.beds) {
    for (const p of b.plants!) scatter(g, b, p, record)
    if (!b.fallen) continue
    b.fallen = b.fallen.filter((seed) => g.day - seed.day < 400)
    if (!b.fallen.length) delete b.fallen
    if (b.mulch || low <= 32) continue
    for (const seed of b.fallen ?? []) {
      if (seed.wakes && g.day < seed.wakes) continue
      const water = cellWater(g, b, waterIndex(b, seed.xIn, seed.yIn))
      if (
        water.surface + rain >= 2 &&
        seedbedTemperature(g, b, seed.depthIn) >= seedbedMinimum(seed.productId)
      )
        seed.nights++
    }
  }
}
export function recruit(g: Garden, record: RecordEvent) {
  for (const [plot, b] of g.beds.entries()) {
    if (!b.fallen || b.mulch || b.squash || b.plants!.length >= MAX_PLANTS) continue
    const seed = b.fallen.find(
      (s) =>
        s.nights >= (s.productId === 'cherry-belle-seed' ? 6 : 7) &&
        !b.plants!.some((p) => p.xIn === s.xIn && p.yIn === s.yIn),
    )
    if (!seed) continue
    b.fallen = b.fallen.filter((s) => s !== seed)
    if (!b.fallen.length) delete b.fallen
    const { xIn, yIn, depthIn, productId, parentId } = seed
    if (g.stewardship && seed.roll !== undefined) {
      const nearby = b.plants!.filter((p) => Math.hypot(p.xIn - xIn, p.yIn - yIn) < 6).length
      const chance = Math.max(0.1, 0.78 - nearby * 0.17 - (g.day - seed.day) / 1600)
      if (seed.roll >= chance) {
        record(
          'seedStage',
          `Plot ${plot + 1} · Loose seed did not establish${nearby ? ' near other plants' : ''}.`,
          { bedId: b.id, plantingId: parentId, productId },
        )
        continue
      }
    }
    const spot = { xIn, yIn, depthIn }
    const id = '~volunteer-' + plot + '-' + g.day
    const lotId = id + '~origin'
    const p = initialPlant(productId, id, lotId, g.day, spot, true)
    p.volunteer = true
    p.inferred = true
    p.progress = productId === 'cherry-belle-seed' ? 6 : 7
    p.stage = 'sprout'
    p.establishment = 'emerged'
    b.plants!.push(p)
    g.lots.push({
      id: lotId,
      source: 'volunteer',
      parentId,
      productId,
      receivedDay: g.day,
      remaining: 0,
      ...(seed.headId ? { headId: seed.headId } : {}),
    })
    record(
      'plant',
      `Plot ${plot + 1} · A volunteer ${packetFor(productId).name} emerged at ${plantLabel(p)}. Leave it to grow or clear it.`,
      { bedId: b.id, plantingId: id, productId, lotId, spot, milestone: 'emergence' },
    )
  }
}

// A decision in the garden book, not a growth bonus or a forced reservation.
export function welcome(g: Garden, bedId: string, plantingId: string, record: RecordEvent) {
  const b = g.beds.find((x) => x.id === bedId)
  const p = b?.plants?.find((x) => x.id === plantingId)
  if (!g.stewardship || !b || !p?.volunteer || p.welcomed) throw Error('Choose a new volunteer.')
  p.welcomed = true
  record(
    'welcome',
    `Plot ${g.beds.indexOf(b) + 1} · Kept a volunteer ${packetFor(p.productId).name} at ${plantLabel(p)}. It shares space and water with its neighbors.`,
    { bedId, plantingId, lotId: p.lotId, productId: p.productId },
  )
}
