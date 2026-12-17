import type { Garden, Placed } from './types.ts'
import type { RecordEvent } from './journal.ts'
import { dispose } from './care.ts'
import { isTomato, isZinnia, spent, plantLabel } from './placement.ts'
import { ageSince, ripeDays, softAfter, clusterLife } from './harvest.ts'
import { heatLimit } from './seedbed.ts'

// Illustrative play windows, in garden days. No backdating on upgrade.
// Count elapsed time separately from growth so an indefinitely stalled plant
// cannot stay alive forever. Returned tissue goes to the residue pools.
export const DRY_LOSS_DAYS = 14
const rootWindow = (p: Placed) => ((p.heatDays ?? 0) >= heatLimit(p) ? 8 : 12)
function ending(g: Garden, p: Placed) {
  const age = ageSince(g, p.plantedDay)
  const tomato = isTomato(p)
  const limits: [number, string][] = [
    [(isZinnia(p) ? 180 : tomato ? 210 : 150) - age, 'The annual is at the end of its season.'],
  ]
  if (p.stage === 'sown') limits.push([45 - age, 'The seed never emerged.'])
  else if (p.stressed) limits.push([DRY_LOSS_DAYS - p.stressed, 'The plant dried out.'])
  if (spent(p)) limits.push([14 - ageSince(g, p.finishedOn ?? g.day), 'The spent vine died back.'])
  if (p.seedStage === 'bloom') limits.push([35 - (p.stillDays ?? 0), 'Flowers faded without a pod set.'])
  if (p.seedStage === 'dry-pods')
    limits.push([21 - ageSince(g, p.podsReadyOn ?? g.day), 'The dry stalk shed its pods.'])
  return limits.sort(([a], [b]) => a - b)[0]
}

export function agingWarning(g: Garden, p: Placed): string {
  if (!g.longevity) return ''
  const [left] = ending(g, p)
  if (left <= 3) {
    if (p.stressed >= DRY_LOSS_DAYS - 3)
      return 'Severely wilted. Check the soil before the plant dries out.'
    if (p.stage === 'sown') return 'Still no emergence. Prepare to resow.'
    if (p.seedStage === 'dry-pods') return 'Dry pods are splitting. Gather seed soon.'
    if (p.seedStage === 'bloom') return 'Bloom is ending without pods. Check for a flowering partner.'
    if (spent(p)) return 'The spent plant will soon die back.'
    return 'The plant is declining. Take any remaining harvest soon.'
  }
  if (p.stage !== 'ready' || spent(p) || isZinnia(p) || p.seedStage) return ''
  const days = ripeDays(g, p)
  if (isTomato(p))
    return days >= softAfter ? 'Ripe fruit is softening. Pick soon before the cluster falls.' : ''
  return days >= rootWindow(p) - 4 ? 'The root is about to bolt. Pull it soon or keep it for seed.' : ''
}

export function ageGarden(g: Garden, record: RecordEvent) {
  for (const [i, b] of g.beds.entries()) {
    for (const p of b.plants!) {
      const refs = { bedId: b.id, plantingId: p.id, lotId: p.lotId, productId: p.productId }
      const label = 'Plot ' + (i + 1) + ' · ' + plantLabel(p) + ' · '
      if (spent(p)) p.finishedOn ??= g.day
      if (p.seedStage === 'dry-pods') p.podsReadyOn ??= g.day
      const [left, reason] = ending(g, p)
      if (left <= 0) {
        dispose(b, p, 'cut', 'leave')
        const finished = spent(p) || p.seedStage === 'dry-pods'
        record(
          finished ? 'aging' : 'loss',
          label + reason + ' Any plant material stayed in the plot.',
          refs,
        )
        continue
      }
      if (p.stage !== 'ready' || spent(p) || isZinnia(p) || p.seedStage) continue
      const days = ripeDays(g, p)
      if (!isTomato(p)) {
        if (days >= rootWindow(p)) {
          p.seedStage = 'bolting'
          p.seedDays = 0
          record(
            'aging',
            label + 'The unpicked root bolted. Watch for flowers and a second flowering radish.',
            refs,
          )
        }
      } else if (days >= clusterLife) {
        p.picks++
        p.droppedPicks = (p.droppedPicks ?? 0) + 1
        if (spent(p)) p.finishedOn = g.day
        else {
          p.progress -= p.seasonal ? 10 : 2
          p.stage = 'growing'
          delete p.readyDay
        }
        record(
          'aging',
          label +
            'The overripe cluster fell.' +
            (spent(p) ? ' No more fruit remains.' : ' The next cluster is ripening.'),
          { ...refs, dropped: true },
        )
      } else if (days === softAfter) record('aging', label + agingWarning(g, p), refs)
    }
  }
  for (const lot of g.lots) {
    if (!lot.remaining || lot.productId !== 'italian-roma-bush-start') continue
    const age = ageSince(g, lot.receivedDay)
    const refs = { lotId: lot.id, productId: lot.productId }
    if (age === 14) {
      lot.trayStress = (lot.trayStress ?? 0) + 3
      record(
        'aging',
        'Roma starts in the shed are outgrowing their pots. Plant soon. They may take longer to settle.',
        refs,
      )
    } else if (age >= 28) {
      lot.remaining = 0
      record('loss', 'Unused Roma starts failed after four weeks in the shed.', refs)
    }
  }
  g.trays = g.trays!.filter((t) => {
    const left = (t.largerPot ? 120 : 90) - ageSince(g, t.started)
    const refs = { lotId: t.lotId, plantingId: t.id }
    if (left === 14)
      record(
        'aging',
        'Tray cell ' + t.cell + ' is outgrowing its pot. Check hardening and room for the roots.',
        refs,
      )
    if (left <= 0)
      record('loss', 'The start in tray cell ' + t.cell + ' declined in its pot. The cell is free.', refs)
    return left > 0
  })
}
