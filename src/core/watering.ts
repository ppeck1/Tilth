import { actionTime, dayPartName, waterDelivery } from './daylight.ts'
import { distributeWater, MAX_WATERINGS, waterState } from './hydrology.ts'
import type { RecordEvent } from './journal.ts'
import { mm } from './resources.ts'
import type { Bed, Command, DayPart, Garden, WaterSource } from './types.ts'
import { HAND_WATER_MM, weather } from './weather.ts'

// One tick puts a millimetre on one square foot. A full can is the old
// six-millimetre uniform dose over a 4 × 8 ft plot. Partial pours can be
// spread over several gestures without losing the rest of today's budget.
export const CAN_TICKS = 32 * HAND_WATER_MM
export const LITRES_PER_TICK = 0.3048 ** 2
export const BARREL_LITRES = 50
const CATCHMENT_M2 = 8
const roundLitres = (litres: number) => Math.round(litres * 1e8) / 1e8

export function barrelState(g: Garden) {
  const count = g.stock?.rainBarrel ?? 0
  const capacity = count * BARREL_LITRES
  const litres = g.barrelLitres ?? 0
  return { count, capacity, litres, availableTicks: Math.floor(litres / LITRES_PER_TICK + 1e-8) }
}

function spentTicks(b: Bed) {
  return b.pouredTicks ?? (b.waterings ?? Number(b.watered)) * CAN_TICKS
}
export function canTicks(g: Garden, source: WaterSource, b?: Bed) {
  const room = b ? CAN_TICKS * MAX_WATERINGS - spentTicks(b) : CAN_TICKS
  return Math.max(
    0,
    Math.min(CAN_TICKS, room, source === 'barrel' ? barrelState(g).availableTicks : CAN_TICKS),
  )
}

// All barrels share a single downspout. Extra barrels increase storage only.
// This runs before tomorrow's deliveries, so a newly installed barrel starts empty.
export function collectRain(g: Garden, record: RecordEvent) {
  const { litres, capacity } = barrelState(g)
  if (capacity <= litres) return
  const runoff = weather(g, g.day - 1).rain * CATCHMENT_M2
  if (!runoff) return
  const caught = Math.min(capacity - litres, runoff)
  g.barrelLitres = roundLitres(litres + caught)
  record(
    'conditions',
    `Rain collected · ${mm(caught)} L from the roof.` +
      (caught < runoff ? ` ${mm(runoff - caught)} L overflowed.` : ''),
  )
}

// Model heat loss as a fraction of the can. Applying this once per
// cursor sample would penalize smaller gestures over the same patch.
export function canDeliveryFraction(g: Garden, b: Bed, when: DayPart) {
  return waterDelivery(HAND_WATER_MM, weather(g, g.day).high, when, !!b.mulch, false) / HAND_WATER_MM
}

export function pour(g: Garden, c: Extract<Command, { type: 'pour' }>, record: RecordEvent) {
  const b = g.beds.find((bed) => bed.id === c.bedId)
  if (!g.flowers || !b?.living) throw new Error('Choose a plot in the current garden.')
  const when = actionTime(g, c.when)!
  const { doses, source } = c
  if (source !== 'tap' && source !== 'barrel') throw new Error('Choose tap or barrel water.')
  const area = b.width * b.height * 4
  if (!Array.isArray(doses) || doses.length !== area || Object.keys(doses).length !== area)
    throw new Error('Choose a watering pattern within this plot.')
  let ticks = 0,
    squares = 0
  for (const dose of doses) {
    if (!Number.isInteger(dose) || dose < 0 || dose > CAN_TICKS) throw new Error('Invalid watering dose.')
    ticks += dose
    if (dose) squares++
  }
  if (ticks < 1 || ticks > canTicks(g, source, b))
    throw new Error('Check the water available for this pour.')
  const fraction = canDeliveryFraction(g, b, when)
  if (source === 'barrel') g.barrelLitres = roundLitres(g.barrelLitres! - ticks * LITRES_PER_TICK)
  const pouredTicks = spentTicks(b) + ticks
  Object.assign(
    b,
    distributeWater(
      g,
      b,
      doses.map((dose) => dose * fraction),
    ),
    { pouredTicks },
  )
  const areaLabel = squares === 1 ? 'one square' : squares + ' squares'
  const { capacity } = waterState(g, b)
  const pool = b.waterCells!.some((cell) => cell.moisture > capacity)
  record(
    'water',
    `Plot ${g.beds.indexOf(b) + 1} · Watered ${areaLabel} from the ${source} · ${dayPartName(when)}.` +
      (pool ? ' Water is pooling in places.' : ''),
    {
      bedId: b.id,
      when,
      applied: ticks / area,
      delivered: (ticks / area) * fraction,
    },
  )
}
