import { paleLeaves, poorGrowth } from './nutrients.ts'
import type { Bed, Garden, Placed } from './types.ts'
import type { StopKey, StopNotice } from './advance.ts'

// One explicit decision applies to the plants already in critical condition.
// Neither the selection nor a muted warning is written to the save.
export const SHORTAGE_WINDOW = 7
export function shortageOptions(g: Garden) {
  if (!g.resilient) return []
  const recent = new Set<string>()
  for (let i = g.journal.length - 1; i >= 0; i--) {
    const e = g.journal[i]
    if (e.day < g.day - 1) break
    if (e.bedId && e.type === 'loss' && e.fieldLoss === 'exhaustion') recent.add(e.bedId)
  }
  return g.beds.flatMap((b, index) => {
    if (!recent.has(b.id)) return []
    const atRisk = b.plants!.filter((p) => p.exhaustionDays)
    return atRisk.length
      ? [{ bedId: b.id, plot: index + 1, count: atRisk.length, plantingIds: atRisk.map((p) => p.id) }]
      : []
  })
}

export function acceptedPlants(g: Garden, selected: readonly string[]) {
  if (!g.resilient || !selected.length) return
  const ids = shortageOptions(g).flatMap((o) => (selected.includes(o.bedId) ? o.plantingIds : []))
  if (ids.length) return new Set(ids)
}

// Warn at the start of each episode. A different plant reaching the same
// threshold in an affected plot does not reopen the same reminder. A more
// severe stage has a separate threshold, including the mandatory final stop.
export function shortageWarning(
  before: Bed,
  after: Bed,
  plot: number,
  stops: StopKey[],
): StopNotice | undefined {
  const current = after.plants!
  const previous = before.plants!
  function onset(test: (p: Placed) => boolean) {
    const affected = current.filter(test)
    if (!affected.length) return
    const previousIds = new Set(previous.filter(test).map((p) => p.id))
    if (affected.some((p) => previousIds.has(p.id))) return
    return affected
  }
  const severe = stops.includes('care') ? onset((p) => !!p.exhaustionDays) : undefined
  const group = severe ?? onset((p) => p.stage !== 'ready' && paleLeaves(p))
  if (!group) return
  const n = group.length
  return {
    kind: severe ? 'care' : 'progress',
    cause: severe ? 'stall' : 'pale',
    label:
      'Plot ' +
      plot +
      ' · ' +
      n +
      (n === 1 ? ' plant' : ' plants') +
      ' · ' +
      (severe ? 'Growth is stalling. Check Soil for signs of nutrient shortage.' : poorGrowth),
    bedId: after.id,
    plantingId: group[0].id,
    count: n,
  }
}

export type FieldRisk = 'dry' | 'wet' | 'freeze' | 'exhaustion'
const advice: Record<FieldRisk, string> = {
  dry: 'Dry soil. Check the seedbed and water today.',
  wet: 'Persistent pooling. Check the watering routine.',
  freeze: 'Freeze tonight. Check for a final harvest.',
  exhaustion: 'Severe nutrient shortage. Check Soil and add a suitable amendment today.',
}
export function groupRisk(risks: StopNotice[], bedId: string, plot: number, p: Placed, cause: FieldRisk) {
  const group = risks.find((r) => r.bedId === bedId && r.cause === cause)
  const count = (group?.count ?? 0) + 1
  const label =
    'Plot ' +
    plot +
    ' · ' +
    count +
    (count === 1 ? ' plant' : ' plants') +
    ' at risk tonight. ' +
    advice[cause]
  if (group) Object.assign(group, { count, label })
  else risks.push({ kind: 'loss', bedId, plantingId: p.id, cause, count, label })
}
