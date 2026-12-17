import { packetFor } from './cultivars.ts'
import { advanceField } from './field.ts'
import { collectRain } from './watering.ts'
import { balance, GROWTH_MM } from './weather.ts'
import { advanceCover } from './weeds.ts'
import { dateLabel } from './calendar.ts'
import type { RecordEvent } from './journal.ts'
import type { Garden } from './types.ts'

// State is already dated the following morning. Only the completed day's
// weather belongs here. A legacy save keeps its original manual watering rule.
export function growOvernight(state: Garden, record: RecordEvent) {
  collectRain(state, record)
  for (const [index, bed] of state.beds.entries()) {
    if (bed.plants) {
      advanceField(state, bed, index, record)
      continue
    }
    const result = balance(state, bed, state.day - 1)
    if (state.soil) {
      bed.moisture = result.left
      advanceCover(bed, index + 1, result.available, result.high, record)
    }
    const hand = bed.watered
    bed.watered = false
    const plant = bed.plant
    if (!plant || plant.stage === 'ready') continue
    const { id: plantingId, productId, lotId } = plant
    const packet = packetFor(productId)
    if (state.soil) {
      const { rain, available, used, left, high, grows, weeds } = result
      const source =
        [hand ? 'hand watering' : '', rain ? rain + ' mm rain' : ''].filter(Boolean).join(' + ') ||
        'no new water'
      const cold = result.cold ? 'A low of ' + result.low + '°F paused tomatoes. ' : ''
      const dry = available - weeds < GROWTH_MM ? 'The crop needed ' + GROWTH_MM + ' mm. ' : ''
      record(
        'conditions',
        `Plot ${index + 1} · ${packet.name} ${grows ? 'grew' : 'paused'} on ${dateLabel(state.day - 1)}. ${cold}With ${source}, the bed held ${available} mm. ${weeds ? 'Weeds took ' + weeds + ' mm. ' : ''}${dry}${used} mm used at ${high}°F · ${left} mm left.`,
        { bedId: bed.id, plantingId, productId },
      )
    }
    if (!result.grows) continue
    plant.progress++
    const next =
      plant.progress >= packet.growthDays
        ? 'ready'
        : packet.form === 'seed' && plant.progress === 1
          ? 'sprout'
          : 'growing'
    if (plant.stage === next) continue
    plant.stage = next
    const change = { ready: 'is ready to harvest', sprout: 'sprouted', growing: 'is growing' }[next]
    record('growth', `${packet.name} ${change} in plot ${index + 1}.`, {
      bedId: bed.id,
      plantingId,
      lotId,
      productId,
    })
  }
}
