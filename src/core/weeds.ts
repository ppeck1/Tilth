import type { Bed, Garden } from './types.ts'
import type { RecordEvent } from './journal.ts'

// One volunteer patch per bed. These deliberately short thresholds are for
// playtesting. Neither a certain species nor its local presence is inferred.
export const WEED_MM = 1
export function groundCover(b: Bed) {
  const days = b.coverDays ?? 0
  return days >= 4 ? 'mat' : days >= 2 ? 'sprig' : 'bare'
}
export function advanceCover(b: Bed, plot: number, available: number, high: number, record: RecordEvent) {
  if (
    b.mulch ||
    (!b.seedbed && !b.plant && !b.plants?.length) ||
    available < 3 ||
    high < 40 ||
    high > 75 ||
    groundCover(b) === 'mat'
  )
    return
  b.coverDays = (b.coverDays ?? 0) + 1
  const now = groundCover(b)
  if (b.coverDays !== 2 && b.coverDays !== 4) return
  record(
    'cover',
    now === 'mat'
      ? b.living
        ? `Plot ${plot} · The weeds have grown into a mat.`
        : `Plot ${plot} · The weed patch formed a mat. It will use up to ${WEED_MM} mm each day.`
      : `Plot ${plot} · A volunteer appeared after two cool, damp days. Check the soil beside your crop.`,
    { bedId: b.id, ...(b.plant ? { plantingId: b.plant.id, productId: b.plant.productId } : {}) },
  )
}
export function pull(g: Garden, bedId: string, record: RecordEvent) {
  const bed = g.beds.find((b) => b.id === bedId)
  if (!bed || groundCover(bed) === 'bare') throw new Error('No visible weeds in this plot.')
  const patch = groundCover(bed) === 'mat'
  delete bed.coverDays
  record(
    'weed',
    `Plot ${g.beds.indexOf(bed) + 1} · Pulled ${patch ? 'the mat. It no longer draws water.' : 'a volunteer before it formed a mat.'}`,
    { bedId, ...(bed.plant ? { plantingId: bed.plant.id, productId: bed.plant.productId } : {}) },
  )
}
