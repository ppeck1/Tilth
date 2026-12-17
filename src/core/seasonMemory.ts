import { season, seasons } from './calendar.ts'
import type { Garden } from './types.ts'

function summary() {
  return {
    picked: 0,
    usable: 0,
    weighed: 0,
    volunteers: 0,
    kept: 0,
    priorSeed: 0,
    lost: 0,
    hand: 0,
    sprays: 0,
    larvae: 0,
    checks: 0,
    peaks: 0,
  }
}
type Summary = ReturnType<typeof summary>
// Only use dated harvest entries, recorded inspections and decisions. Never
// infer the past from a plant's current health or the stock left in the shed.
export function seasonMemory(g: Garden, year: number) {
  const now = season(g.day)
  const rows = seasons.map((name) => ({ name, current: summary(), previous: summary() }))
  const sprays = new Set(
    g.commands
      .filter((c) => c.type === 'applyProduct' && (c.item === 'soap' || c.item === 'pyrethroid'))
      .map((c) => c.id),
  )
  const parents = new Map<string, number>()
  const lots = new Map(g.lots.map((l) => [l.id, l]))
  let day = 0,
    stamp = now
  for (const e of g.journal) {
    if (!e.bedId) continue
    if (day !== e.day) {
      day = e.day
      stamp = season(day)
    }
    if (e.type === 'plant' && e.plantingId) parents.set(e.plantingId, stamp.year)
    if (stamp.year !== year && stamp.year !== year - 1) continue
    if (year === now.year && stamp.name === now.name && stamp.index > now.index) continue
    const row = rows[seasons.indexOf(stamp.name)]
    const bucket: Summary = stamp.year === year ? row.current : row.previous
    if (e.type === 'plant' && e.spot) {
      bucket.volunteers++
      const parent = e.lotId && lots.get(e.lotId)?.parentId
      if (parent && (parents.get(parent) ?? stamp.year) < stamp.year) bucket.priorSeed++
    }
    if (e.type === 'welcome') bucket.kept++
    if (e.fieldLoss === 'exhaustion') bucket.lost++
    if (e.type === 'harvest' && e.harvestGrams !== undefined && e.usableGrams !== undefined) {
      bucket.weighed++
      bucket.picked += e.harvestGrams
      bucket.usable += e.usableGrams
    }
    if (e.type === 'inspect' && e.scout) {
      bucket.checks++
      bucket.peaks = Math.max(bucket.peaks, e.scout.aphids)
      if (e.scout.larvae) bucket.larvae++
    }
    if (e.type === 'handPick') bucket.hand++
    if (e.type === 'applyProduct' && sprays.has(e.commandId)) bucket.sprays++
  }
  return rows.slice(0, year === now.year ? seasons.indexOf(now.name) + 1 : 4)
}
