import type { Garden, Bed, Routine, Irrigation } from './types.ts'
import type { RecordEvent } from './journal.ts'
import { HAND_WATER_MM, soilProfiles, weather } from './weather.ts'
import { actionTime, dayPartName, dayParts, waterDelivery } from './daylight.ts'
import { dateLabel } from './calendar.ts'
import { spent } from './placement.ts'
import { allocation, mm } from './resources.ts'
import { groundCover, WEED_MM } from './weeds.ts'
import { addWater, layerBalance, waterIndex } from './hydrology.ts'

export const irrigation = (b: Bed): Irrigation | undefined =>
  b.drip ? 'drip' : b.soaker ? 'soaker' : b.sprinkler ? 'sprinkler' : undefined
export function automaticDose(b: Bed) {
  if (b.living) {
    if (b.drip) return 3
    if (b.soaker) return 5
    if (b.sprinkler) return 8
  }
  return HAND_WATER_MM
}

export function routineLabel(b: Bed) {
  const r = b.routine
  if (!r || r.mode === 'manual') return 'Manual'
  const time = r.when ? ' · ' + dayPartName(r.when) : ''
  if (r.mode === 'threshold') return `Below ${r.below} mm` + time
  if (r.mode === 'assisted') return 'Assisted' + time
  return (r.every === 1 ? 'Daily' : `Every ${r.every} days`) + ' from ' + dateLabel(r.firstDay) + time
}
function valid(r: Routine, g: Garden, prior?: Routine) {
  if (!r || typeof r !== 'object' || Array.isArray(r) || !Object.hasOwn(r, 'mode')) return false
  if ('when' in r && (!g.memory || r.mode === 'manual' || !r.when || !dayParts.includes(r.when)))
    return false
  const keys = Object.keys(r).filter((k) => k !== 'when')
  switch (r.mode) {
    case 'manual':
    case 'assisted':
      return keys.length === 1
    case 'interval':
      return (
        keys.length === 3 &&
        keys.includes('every') &&
        keys.includes('firstDay') &&
        Number.isInteger(r.every) &&
        r.every >= 1 &&
        r.every <= 30 &&
        (r.firstDay === g.day ||
          r.firstDay === g.day + 1 ||
          (g.memory &&
            prior?.mode === 'interval' &&
            prior.firstDay === r.firstDay &&
            prior.every === r.every))
      )
    case 'threshold':
      return (
        keys.length === 2 &&
        keys.includes('below') &&
        Number.isInteger(r.below) &&
        r.below >= 1 &&
        r.below <= soilProfiles[g.soil!].capacity
      )
    default:
      return false
  }
}
export function setRoutine(g: Garden, bedId: string, r: Routine, record: RecordEvent) {
  const bed = g.beds.find((b) => b.id === bedId)
  if (!g.seasonal || !bed || !valid(r, g, bed.routine))
    throw new Error('Choose an existing plot and a valid watering routine.')
  if (r.mode === 'manual') delete bed.routine
  else bed.routine = g.memory ? { ...r, when: actionTime(g, r.when) } : { ...r }
  record('routine', `Plot ${g.beds.indexOf(bed) + 1} · Watering · ${routineLabel(bed)}.`, { bedId })
}

// Only morning storage, existing competition and stage are available to the
// gardener. Rain is resolved later. An owner can always water before a skip.
export function plannedCare(g: Garden, b: Bed): { water: boolean; reason: string } {
  const r = b.routine
  if (b.watered) return { water: false, reason: 'Already watered today.' }
  if (!g.seasonal || !r || r.mode === 'manual') return { water: false, reason: 'Water by hand.' }
  if (!b.plants?.some((p) => !spent(p))) return { water: false, reason: 'Waiting for a crop.' }
  const held = b.moisture ?? 0
  if (r.mode === 'interval') {
    const until =
      g.day < r.firstDay ? r.firstDay - g.day : (r.every - ((g.day - r.firstDay) % r.every)) % r.every
    return until
      ? { water: false, reason: 'Next watering · ' + dateLabel(g.day + until) }
      : { water: true, reason: 'Scheduled today.' }
  }
  if (r.mode === 'threshold')
    return { water: held < r.below, reason: `${mm(held)} mm stored · Water below ${r.below} mm.` }
  const weeds = groundCover(b) === 'mat' ? WEED_MM : 0
  const net = Math.max(0, held - weeds)
  const active = new Set(b.plants.filter((p) => !spent(p)).map((p) => p.id))
  const allocationNow =
    g.living && b.living
      ? layerBalance(g, b, 0, g.memory ? weather(g, g.day).high : 0)
      : allocation(b, net, 0)
  const shares = allocationNow.shares.filter((s) => active.has(s.id))
  const short = shares.some((s) => s.received + 1e-8 < s.need)
  if (!short) return { water: false, reason: 'Stored water covers crop needs.' }
  // A puddle in the opposite corner must not mask an under-watered seed.
  const capacity = soilProfiles[g.soil!].capacity
  const needsLocalWater =
    b.waterCells &&
    b.plants.some(
      (p) =>
        b.waterCells![waterIndex(b, p.xIn, p.yIn)].moisture < capacity &&
        shares.some((s) => s.id === p.id && s.received + 1e-8 < s.need),
    )
  if (held >= capacity && !needsLocalWater)
    return { water: false, reason: 'Full bed · Check root competition.' }
  return { water: true, reason: 'Crop demand exceeds stored water.' }
}
function routineDelivery(g: Garden, b: Bed) {
  const amount = automaticDose(b)
  return g.memory
    ? waterDelivery(amount, weather(g, g.day).high, b.routine?.when, !!b.mulch, !!b.drip || !!b.soaker)
    : amount
}
export function dayPlan(g: Garden, b: Bed): Bed {
  if (!plannedCare(g, b).water) return b
  if (g.living && b.living) return addWater(g, b, routineDelivery(g, b))
  return {
    ...b,
    watered: true,
    moisture: Math.min(soilProfiles[g.soil!].capacity, (b.moisture ?? 0) + HAND_WATER_MM),
  }
}
export function waterByPlan(g: Garden, record: RecordEvent) {
  for (const [i, b] of g.beds.entries()) {
    const next = dayPlan(g, b)
    if (next === b) continue
    if (g.living && b.living) {
      const when = actionTime(g, b.routine?.when)
      const delivered = routineDelivery(g, b)
      Object.assign(b, next)
      record(
        'water',
        'Plot ' +
          (i + 1) +
          ' · ' +
          (b.drip
            ? 'Drip line ran.'
            : b.soaker
              ? 'Soaker hose ran.'
              : b.sprinkler
                ? 'Sprinkler ran.'
                : 'Watered by routine.') +
          (when ? ' · ' + dayPartName(when) : ''),
        {
          bedId: b.id,
          automatic: true,
          applied: automaticDose(b),
          ...(when ? { when, delivered } : {}),
        },
      )
      continue
    }
    const gained = next.moisture! - (b.moisture ?? 0)
    b.moisture = next.moisture
    b.watered = true
    record(
      'water',
      `Plot ${i + 1} · ${routineLabel(b)} · Watered ${HAND_WATER_MM} mm, retained ${mm(gained)} mm.`,
      { bedId: b.id, automatic: true },
    )
  }
}
