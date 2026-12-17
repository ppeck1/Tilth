import { packetFor } from './cultivars.ts'
import { place, initBed } from './placement.ts'
import { pick } from './care.ts'
import { mm } from './resources.ts'
import { HAND_WATER_MM, soilProfiles, weather } from './weather.ts'
import { actionTime, dayPartName, waterDelivery } from './daylight.ts'
import { canWater, addWater, MAX_WATERINGS, waterState } from './hydrology.ts'
import type { RecordEvent } from './journal.ts'
import type { Command, Garden } from './types.ts'

// Grid coordinates are physical two-foot increments, independent of drawing scale.
export const GRID_WIDTH = 12
export const GRID_HEIGHT = 6
export const BED_COST = { native: 0, raised: 120 } as const

export function bedSize(rotated: boolean) {
  return rotated ? { width: 2, height: 4 } : { width: 4, height: 2 }
}

export function canPlace(state: Garden, x: number, y: number, rotated: boolean): boolean {
  const { width, height } = bedSize(rotated)
  return (
    Number.isInteger(x) &&
    Number.isInteger(y) &&
    typeof rotated === 'boolean' &&
    x >= 0 &&
    x + width <= GRID_WIDTH &&
    y >= 0 &&
    y + height <= GRID_HEIGHT &&
    state.beds.every(
      (bed) =>
        x >= bed.x + bed.width || y >= bed.y + bed.height || bed.x >= x + width || bed.y >= y + height,
    )
  )
}

type BedCommand = Extract<Command, { type: 'build' | 'water' | 'plant' | 'harvest' }>

export function tend(state: Garden, command: BedCommand, record: RecordEvent) {
  if (command.type === 'build') {
    const { kind, x, y, rotated, id } = command
    if (kind !== 'native' && kind !== 'raised') throw new Error('Unknown bed material.')
    if (!canPlace(state, x, y, rotated)) throw new Error('Choose a clear spot inside the lawn.')
    const cost = BED_COST[kind]
    if (state.coins < cost) throw new Error('You need more coins for a raised bed.')
    state.coins -= cost
    state.beds.push({
      id,
      kind,
      x,
      y,
      rotated,
      ...bedSize(rotated),
      watered: false,
      plant: null,
      ...(state.living ? { living: true as const, surface: 0 } : {}),
      ...(state.seasonal ? { seasonal: true as const } : {}),
      ...(state.seedbeds ? { seedbed: true as const } : {}),
      ...(state.soil ? { moisture: 0 } : {}),
    })
    if (state.layout) initBed(state.beds.at(-1)!, state.day)
    const action =
      kind === 'native' ? 'Dug a free in-ground patch' : `Built a raised bed for ${cost} coins`
    record('build', `${action} in plot ${state.beds.length}.`, { bedId: id })
    return
  }

  const { bedId } = command
  const bed = state.beds.find((item) => item.id === bedId)
  if (!bed) throw new Error('Choose an existing bed.')
  const plot = `plot ${state.beds.indexOf(bed) + 1}`
  if (command.type === 'plant') {
    const when = actionTime(state, command.when)
    if ('count' in command && (!state.seedbeds || !Number.isInteger(command.count)))
      throw new Error('Invalid seed count.')
    if (bed.plants)
      return place(
        state,
        bed,
        command.lotId,
        command.id,
        command.spot,
        record,
        command.count,
        when,
        when ? weather(state, state.day).high : 0,
      )
    if ('spot' in command) throw new Error('Open a planting copy first.')
    if (bed.plant) throw new Error('This bed is occupied.')
    const lot = state.lots.find((item) => item.id === command.lotId)
    if (!lot || lot.remaining < 1) throw new Error('Choose an available seed or start.')
    const product = packetFor(lot.productId)
    const seed = product.form === 'seed'
    lot.remaining--
    bed.plant = {
      id: command.id,
      lotId: lot.id,
      productId: product.id,
      plantedDay: state.day,
      progress: 0,
      stage: seed ? 'sown' : 'growing',
    }
    record('plant', `${seed ? 'Sowed' : 'Transplanted'} ${product.name} in ${plot}.`, {
      bedId,
      plantingId: command.id,
      lotId: lot.id,
      productId: product.id,
    })
    return
  }
  if (command.type === 'water') {
    const when = actionTime(state, command.when)
    if (state.living && bed.living) {
      if (!canWater(bed))
        throw new Error('Limit of ' + MAX_WATERINGS + ' hand waterings per plot each day.')
      const delivered = when
        ? waterDelivery(HAND_WATER_MM, weather(state, state.day).high, when, !!bed.mulch, false)
        : HAND_WATER_MM
      Object.assign(bed, addWater(state, bed, delivered))
      if (bed.pouredTicks !== undefined) bed.pouredTicks += HAND_WATER_MM * bed.width * bed.height * 4
      record(
        'water',
        'Watered ' + plot + '. ' + waterState(state, bed).sign + (when ? ' · ' + dayPartName(when) : ''),
        {
          bedId,
          applied: HAND_WATER_MM,
          ...(when ? { when, delivered } : {}),
        },
      )
      return
    }
    if (bed.watered) throw new Error('This bed is already watered today.')
    bed.watered = true
    if (state.soil) {
      const previous = bed.moisture ?? 0
      bed.moisture = Math.min(soilProfiles[state.soil].capacity, (bed.moisture ?? 0) + HAND_WATER_MM)
      record(
        'water',
        `Watered ${plot}. Added ${HAND_WATER_MM} mm, retained ${mm(bed.moisture - previous)} mm.`,
        { bedId, ...(bed.plant ? { plantingId: bed.plant.id, productId: bed.plant.productId } : {}) },
      )
      return
    }
    record('water', `Watered ${plot}.`, { bedId })
    return
  }
  if (bed.plants?.find((p) => p.id === command.plantingId)?.seedStage)
    throw new Error('This radish was left for seed. Collect the dry pods or clear the plant.')
  if (bed.plants) return pick(bed, command.plantingId, plot, record, state)
  if ('plantingId' in command || bed.plant?.stage !== 'ready')
    throw new Error('Nothing is ready to harvest here.')
  const { id: plantingId, productId, lotId } = bed.plant
  bed.plant = null
  record('harvest', `Harvested ${packetFor(productId).name} from ${plot}.`, {
    bedId,
    plantingId,
    lotId,
    productId,
  })
}
