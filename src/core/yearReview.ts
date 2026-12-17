import { season, seasons, type Season } from './calendar.ts'
import type { Garden, ProductId, SoilSample } from './types.ts'

const counts = () => ({ planted: 0, harvested: 0, cuts: 0, packets: 0, lost: 0, replanted: 0 })
export type YearCounts = ReturnType<typeof counts>

// This page summarizes dated events. Picking and saving the same tomato
// consumes one fruit but is not counted as a separate kitchen harvest.
export function yearReview(g: Garden, year = season(g.day).year) {
  const current = season(g.day)
  if (!Number.isInteger(year) || year < 1 || year > current.year)
    throw Error('Choose a year in this garden.')
  const annual = Array.from({ length: current.year }, counts)
  const bySeason = new Map<Season, YearCounts>(seasons.map((s) => [s, counts()]))
  const saved = new Map(g.lots.filter((l) => l.source === 'saved').map((l) => [l.id, l]))
  const notes = new Map(g.commands.filter((c) => c.type === 'logPlot').map((c) => [c.id, c.note]))
  const plots = new Map(
    g.beds.map((b, i) => [
      b.id,
      {
        plot: i + 1,
        counts: counts(),
        reports: [] as SoilSample[],
        firstPlanting: new Map<ProductId, number>(),
        note: undefined as { day: number; text: string } | undefined,
      },
    ]),
  )
  const sowings = new Map<string, { plot: number; day: number }>()
  let stamp = current
  let prior = g.day
  for (const e of g.journal) {
    if (!e.bedId) continue
    const row = plots.get(e.bedId)
    if (!row) continue
    if (e.day !== prior) {
      stamp = season(e.day)
      prior = e.day
    }
    const selected = stamp.year === year
    const text = notes.get(e.commandId)
    if (selected && e.type === 'logPlot' && text) {
      row.note = { day: e.day, text }
    }
    const count = (key: keyof YearCounts) => {
      annual[stamp.year - 1][key]++
      if (selected) {
        bySeason.get(stamp.name)![key]++
        row.counts[key]++
      }
    }
    switch (e.type) {
      case 'plant':
        if (e.plantingId) sowings.set(e.plantingId, { plot: row.plot, day: e.day })
        if (e.spot) break // Self-sown volunteers aren't player sowings.
        count('planted')
        if (selected && e.productId && !row.firstPlanting.has(e.productId))
          row.firstPlanting.set(e.productId, e.day)
        if (e.lotId && saved.has(e.lotId)) count('replanted')
        break
      case 'harvest':
        if (!saved.has(e.commandId)) count('harvested')
        break
      case 'flower':
        if (e.color) count('cuts')
        if (saved.has(e.commandId)) count('packets')
        break
      case 'saveSeed':
        count('packets')
        break
      case 'loss':
        count('lost')
        break
    }
  }
  // A pending sample and a live sensor cannot reconstruct a past reading.
  for (const r of g.samples ?? [])
    if (r.dueDay <= g.day && season(r.day).year === year) plots.get(r.bedId)?.reports.push(r)
  const packets = Array.from(saved.values())
    .filter((l) => l.remaining > 0 && l.receivedDay <= g.day)
    .map((lot) => ({ lot, origin: sowings.get(lot.parentId!) }))
  return {
    year,
    current,
    totals: annual[year - 1],
    previous: annual[year - 2] as YearCounts | undefined,
    periods: Array.from(bySeason, ([name, row]) => ({ name, ...row })).slice(
      0,
      year === current.year ? seasons.indexOf(current.name) + 1 : undefined,
    ),
    plots: Array.from(plots.values()).filter(
      (p) => p.note || p.reports.length || Object.values(p.counts).some(Boolean),
    ),
    packets,
  }
}
