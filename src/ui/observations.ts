import {
  automaticDose,
  dayPartName,
  seedStages,
  tomatoSeedReady,
  isTomato,
  isZinnia,
  zinniaStatus,
  equipment,
  hasMeter,
  plannedCare,
  productFor,
  spent,
  stageName,
  type Bed,
  type Garden,
  type JournalEntry,
  type Placed,
  type StopNotice,
} from '../core/index.ts'
import { agingWarning } from '../core/aging.ts'
import { growthHint } from '../core/progress.ts'
import { paleLeaves, poorGrowth } from '../core/nutrients.ts'

export function plantUpdate(g: Garden, p: Placed) {
  const warning = agingWarning(g, p)
  if (warning) return warning
  if (g.lifelike && spent(p)) return 'This plant is finished. Clear it to make room for a new planting.'
  return growthHint(p) || (p.stage !== 'ready' && paleLeaves(p) ? poorGrowth : '')
}

/** A buried seed looks the same before and after germination. */
export function visibleStage(g: Garden, plant: Placed) {
  if (isZinnia(plant)) return zinniaStatus(plant)
  if (plant.seedStage) return seedStages[plant.seedStage]
  if (g.memory && plant.stage === 'ready' && !spent(plant))
    return isTomato(plant)
      ? tomatoSeedReady(g, plant)
        ? 'Fully ripe · Seed ready'
        : 'Ripe · Ready to pick'
      : 'Ready for harvest'
  return g.living && plant.stage === 'sown' ? 'Waiting to emerge' : stageName(plant)
}

/** The public notebook records actions and observable changes. Backups still
 * carry all the original receipts, including measurements in older gardens. */
export function journalText(g: Garden, e: JournalEntry): string {
  if (!g.living) return e.text
  const plot = e.bedId ? `Plot ${g.beds.findIndex((b) => b.id === e.bedId) + 1} · ` : ''
  if (e.milestone === 'germination') return ''
  switch (e.type) {
    case 'refresh':
      return plot + 'Changed the water for a tomato cutting in the shed tray.'
    case 'conditions':
      if (e.text.startsWith('Rain collected')) return e.text
      return !e.plantingId && e.text.includes('Water lingered')
        ? plot + 'Water lingered on the soil after drainage.'
        : ''
    case 'loss': {
      if (!e.bedId && e.text.startsWith('Shed tray')) return e.text
      const crop = plot + (e.productId ? productFor(e.productId).name : 'Plant')
      if (e.fieldLoss)
        return (
          crop +
          {
            seed: g.stewardship
              ? ' did not emerge. Moisture, temperature, depth and seed vigor can all play a part.'
              : ' failed to emerge. Check sowing depth and packet age before trying again.',
            wet: ' was lost after persistent pooling. Check drainage and watering.',
            dry: ' was lost in dry soil. Check moisture during establishment.',
            exhaustion:
              ' was lost after a prolonged nutrient shortage. Check the soil before replanting.',
            freeze: ' was lost in a freeze. Check the forecast before replanting.',
          }[e.fieldLoss]
        )
      if (g.longevity && e.day > (g.biologyStart ?? g.day) && (e.plantingId || e.lotId)) return e.text
      return crop + ' did not survive.'
    }
    case 'water':
      if (!e.automatic && g.commands.find((c) => c.id === e.commandId)?.type === 'pour') return e.text
      return (
        plot +
        (e.automatic ? 'Watered on schedule.' : 'Watered by hand.') +
        (e.when ? ' · ' + dayPartName(e.when) : '')
      )
    case 'routine':
      return !hasMeter(g) && e.text.includes(' mm') ? plot + 'Watering routine changed.' : e.text
    case 'cover':
      return plot + (e.text.includes('mat') ? 'Weeds formed a mat.' : 'A volunteer appeared.')
    case 'soil': {
      const action = g.commands.find((c) => c.id === e.commandId)
      if (action?.type !== 'soil') return plot + 'Sheet mulch has broken down.'
      if (action.wild) return e.text
      return (
        plot +
        {
          mulch: 'Laid sheet mulch.',
          uncover: 'Removed sheet mulch.',
          compost: 'Added mature compost.',
          till: 'Tilled the whole plot.',
        }[action.care]
      )
    }
    case 'castings':
      return plot + 'Added worm castings.'
    case 'report':
      return plot + 'Soil report ready. Find it in Phone → Plots.'
    case 'harvest':
      return e.text.replace(/ Fruit pick (\d+) of \d+\./, ' Fruit pick $1.')
    default:
      return e.text
  }
}

export function visibleJournal(g: Garden, entries: JournalEntry[]) {
  if (!g.living) return entries
  return entries.flatMap((entry) => {
    const text = journalText(g, entry)
    return text ? [{ ...entry, text }] : []
  })
}

export function planText(g: Garden, b: Bed): string {
  if (b.watered) return 'Watered by hand today.'
  if (!b.routine || b.routine.mode === 'manual') return 'Water by hand.'
  if (!b.plants?.some((p) => !spent(p))) return 'Waiting for a crop.'
  const plan = plannedCare(g, b)
  if (plan.water) return hasMeter(g) ? `${automaticDose(b)} mm planned today.` : 'Watering planned today.'
  return b.routine.mode === 'interval' ? plan.reason : 'No watering planned today.'
}

export function pauseText(g: Garden, reason: StopNotice): string {
  if (reason.also?.length) return [reason, ...reason.also].map((r) => r.label).join(' ')
  if (!g.living || !reason.bedId || g.beds.find((b) => b.id === reason.bedId)?.squash) return reason.label
  const plot = 'Plot ' + (g.beds.findIndex((b) => b.id === reason.bedId) + 1)
  if (reason.kind === 'loss' && !g.lifelike)
    return plot + ' · A plant is at risk. Visit before ending the day.'
  if (reason.kind === 'dry' && g.stewardship)
    return plot + ' · Dry soil could slow growth tonight. Visit the plot to water or set a watering plan.'
  if (reason.kind === 'dry') return plot + ' · Check the soil before watering.'
  return reason.label
}

/** The computer, shed and phone share the same arrival dates. */
export function pendingVisits(g: Garden) {
  return [
    ...g.lots
      .filter((l) => l.drying)
      .map((l) => ({ dueDay: l.receivedDay, label: 'Saved Roma seed finishes drying' })),
    ...g.orders
      .filter((o) => o.status === 'pending')
      .map((o) => ({
        dueDay: o.dueDay,
        label: `Due in the shed · ${o.quantity} × ${productFor(o.productId).name} ${productFor(o.productId).form}`,
      })),
    ...(g.purchases ?? [])
      .filter((o) => o.status === 'pending')
      .map((o) => ({
        dueDay: o.dueDay,
        label: 'Due in the shed · ' + equipment[o.item].name,
      })),
    ...(g.samples ?? [])
      .filter((sample) => sample.dueDay > g.day)
      .map((sample) => ({
        dueDay: sample.dueDay,
        label: 'Soil report · Plot ' + (g.beds.findIndex((b) => b.id === sample.bedId) + 1),
      })),
  ].sort((a, b) => a.dueDay - b.dueDay)
}
