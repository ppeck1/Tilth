import { calendar, dateLabel } from './calendar.ts'
import { applyCommand } from './engine.ts'
import { tonight } from './field.ts'
import { dayPlan } from './routines.ts'
import { canTicks } from './watering.ts'
import { weather, FREEZING_F } from './weather.ts'
import { isTomato, isZinnia, needsSpacing, spent, thinnable } from './placement.ts'
import { openHeads } from './flowers.ts'
import { LAST_PICK, squashVisit } from './squash.ts'
import { trayStatus } from './trays.ts'
import { shootReading } from './ecology.ts'
import { developmentalStage } from './development.ts'
import { checkDue, growthHint } from './progress.ts'
import { agingWarning, DRY_LOSS_DAYS } from './aging.ts'
import { paleLeaves, poorGrowth } from './nutrients.ts'
import {
  acceptedPlants,
  groupRisk,
  shortageWarning,
  SHORTAGE_WINDOW,
  type FieldRisk,
} from './shortages.ts'
export { shortageOptions, SHORTAGE_WINDOW } from './shortages.ts'
import type { Garden } from './types.ts'

export const MAX_ADVANCE = 365
// "Until needed" always checks back on a working garden. The date picker
// remains available for an intentional longer absence.
export function attentionLimit(g: Garden) {
  const active =
    g.beds.some((b) => b.plants?.length || b.squash) ||
    g.trays?.length ||
    g.cuttings?.some((c) => c.status === 'rooting')
  return g.lifelike && active ? Math.min(30, advanceLimit(g)) : advanceLimit(g)
}
export const dateInput = (day: number) => calendar(day).toISOString().slice(0, 10)
export const advanceLimit = (_g: Garden) => MAX_ADVANCE
export const stopOptions = {
  delivery: 'Deliveries and soil reports',
  emergence: 'Seedlings emerge',
  thin: 'Time to thin',
  dry: 'Water needed',
  wet: 'Waterlogging signs',
  freeze: 'Freeze approaching',
  harvest: 'Food or seed ready',
  care: 'Tray or cutting care',
  scout: 'New insect clusters or curling leaves',
  bloom: 'First flowers or faded blooms',
} as const
export type StopKey = keyof typeof stopOptions
// Frequent scouting is opt-in so it doesn't interrupt a harvest trip.
export const defaultStops: StopKey[] = (Object.keys(stopOptions) as StopKey[]).filter(
  (k) => k !== 'scout',
)
export interface StopNotice {
  kind: StopKey | 'loss' | 'progress'
  label: string
  bedId?: string
  plantingId?: string
  cause?: FieldRisk | 'pale' | 'stall'
  count?: number
  also?: StopNotice[]
}

// Look only at the current morning and the near forecast. Multi-day play
// yields before actionable losses, even if a reminder was switched off.
export function pauseBefore(
  g: Garden,
  stops: StopKey[],
  continuedShortages: readonly string[] = [],
): StopNotice | undefined {
  return pause(g, stops, acceptedPlants(g, continuedShortages))
}
function pause(g: Garden, stops: StopKey[], accepted?: ReadonlySet<string>): StopNotice | undefined {
  const risks: StopNotice[] = []
  for (const t of g.trays ?? []) {
    const state = trayStatus(g, t)
    if ((state.dry || state.wet) && state.atRisk)
      risks.push({
        kind: 'loss',
        label: `Shed tray · Cell ${t.cell} needs ${state.dry ? 'water' : 'drainage'} today or the start will be lost.`,
      })
  }
  if (g.cuttings?.some((j) => j.status === 'rooting' && g.day - j.refreshed >= 2))
    risks.push({
      kind: 'loss',
      label: 'Change the cutting water in the shed today to keep the cutting alive.',
    })
  if (!g.resilient && risks.length) return risks[0]
  let dry: StopNotice | undefined, freeze: StopNotice | undefined
  for (const [i, b] of g.beds.entries()) {
    const trial = b.squash
    if (trial && trial.stage !== 'failed' && trial.stage !== 'picked') {
      if (weather(g, g.day).low <= FREEZING_F)
        risks.push({
          kind: 'loss',
          label: `Plot ${i + 1} · A freeze will end the squash trial tonight. ${trial.stage === 'ready' ? 'Pick the zucchini now.' : 'Return the pot or end one day to continue.'}`,
          bedId: b.id,
        })
      if (!freeze && stops.includes('freeze') && weather(g, g.day + 1).low <= FREEZING_F)
        freeze = {
          kind: 'freeze',
          label: `Plot ${i + 1} · Freeze forecast tomorrow. Check the outdoor squash trial.`,
          bedId: b.id,
        }
    }
    if (trial?.stage === 'open' && !trial.pollen && !squashVisit(g, b))
      risks.push({
        kind: 'loss',
        label: `Plot ${i + 1} · No bee visits. The squash flowers close today.`,
        bedId: b.id,
      })
    if (trial?.stage === 'ready' && g.day - trial.opened >= LAST_PICK)
      risks.push({
        kind: 'loss',
        label: `Plot ${i + 1} · Last tender picking day for the zucchini.`,
        bedId: b.id,
      })
    if (!g.resilient && risks.length) return risks[0]
    if (!b.plants?.length) continue
    const preview = dayPlan(g, b)
    for (const row of tonight(g, preview)) {
      const p = row.p
      const refs = { bedId: b.id, plantingId: p.id }
      if (row.failedSeed) continue
      const dryLoss =
        g.longevity && row.dry && p.stressed >= DRY_LOSS_DAYS - 1 && !spent(p) && p.stage !== 'sown'
      if ((row.loss && !(row.exhaustion && accepted?.has(p.id))) || dryLoss) {
        if (g.resilient) {
          groupRisk(
            risks,
            b.id,
            i + 1,
            p,
            row.frozen
              ? 'freeze'
              : row.wetLoss
                ? 'wet'
                : dryLoss
                  ? 'dry'
                  : row.exhaustion
                    ? 'exhaustion'
                    : 'dry',
          )
          continue
        }
        return {
          kind: 'loss',
          label: g.living
            ? `Plot ${i + 1} · ${row.exhaustion ? 'Severe nutrient shortage. Check Soil and add a suitable amendment today.' : row.frozen ? 'Freeze tonight. Check for a final harvest.' : row.wetLoss ? 'Persistent pooling puts a plant at risk. Check the watering routine.' : 'Dry soil puts a plant at risk. Check the seedbed and water today.'}`
            : `Plot ${i + 1} · Loss expected tonight. ${row.reason}`,
          ...refs,
        }
      }
      if (
        !freeze &&
        stops.includes('freeze') &&
        (isTomato(p) || isZinnia(p)) &&
        !spent(p) &&
        p.stage !== 'sown'
      ) {
        const tomorrow = weather(g, g.day + 1)
        if (tomorrow.low <= FREEZING_F)
          freeze = {
            kind: 'freeze',
            label: `Plot ${i + 1} · ${tomorrow.low}°F forecast for ${dateLabel(g.day + 1)}. Check exposed ${isZinnia(p) ? 'zinnias' : 'tomatoes'}.`,
            ...refs,
          }
      }
      if (
        !dry &&
        stops.includes('dry') &&
        row.dry &&
        (!preview.watered || (b.pouredTicks && canTicks(g, 'tap', b) > 0)) &&
        !spent(p) &&
        (g.longevity || p.stage !== 'ready' || isZinnia(p))
      )
        dry = {
          kind: 'dry',
          label: `Plot ${i + 1} · The soil looks dry. Check the plot before continuing.`,
          ...refs,
        }
    }
  }
  if (risks.length > 1) return { ...risks[0], also: risks.slice(1) }
  if (risks.length) return risks[0]
  if (stops.includes('care')) {
    const stressed = g.trays?.find((t) => {
      const state = trayStatus(g, t)
      return state.dry || state.wet
    })
    if (stressed)
      return {
        kind: 'care',
        label: `Shed tray · Cell ${stressed.cell} needs ${trayStatus(g, stressed).dry ? 'water' : 'drainage'}.`,
      }
    const tray = g.trays?.find((t) => !t.autoHarden && !trayStatus(g, t).wait)
    if (tray)
      return {
        kind: 'care',
        label: `Indoor tray · Cell ${tray.cell} is ready for ${trayStatus(g, tray).step.toLowerCase()}.`,
      }
  }
  return freeze ?? dry
}

// Transition stops are edge-triggered. Continuing from a newly ripe plant
// should not stop at that same plant again unless it ripens a second time.
function arrived(
  before: Garden,
  after: Garden,
  stops: StopKey[],
  accepted?: ReadonlySet<string>,
): StopNotice | undefined {
  const event = transition(before, after, stops, accepted)
  if (!after.resilient || !stops.length) return event
  const notices = event ? [event] : []
  for (const [i, b] of after.beds.entries()) {
    const warning = shortageWarning(before.beds[i], b, i + 1, stops)
    if (warning) notices.push(warning)
  }
  return notices.length > 1 ? { ...notices[0], also: notices.slice(1) } : notices[0]
}
function transition(
  before: Garden,
  after: Garden,
  stops: StopKey[],
  accepted?: ReadonlySet<string>,
): StopNotice | undefined {
  const news = after.journal.slice(before.journal.length)
  if (after.stewardship && stops.includes('care')) {
    const ready = news.find((e) => e.type === 'harden' && e.productId === 'italian-roma-bush-start')
    if (ready) return { kind: 'care', label: ready.text }
  }
  if (after.longevity && stops.length) {
    const stock = news.find((e) => !e.bedId && (e.type === 'aging' || e.type === 'loss') && e.lotId)
    if (stock) return { kind: 'progress', label: stock.text }
    const change = news.find((e) => e.type === 'aging' && e.bedId)
    if (change) return { kind: 'progress', label: change.text, bedId: change.bedId }
  }
  if (after.lifelike && stops.length) {
    const loss = news.find(
      (e) =>
        e.type === 'loss' &&
        e.bedId &&
        e.plantingId &&
        !(e.fieldLoss === 'exhaustion' && accepted?.has(e.plantingId)),
    )
    if (loss) {
      const plot = after.beds.findIndex((b) => b.id === loss.bedId)
      const lost = before.beds[plot].plants?.find((p) => p.id === loss.plantingId)
      return {
        kind: 'progress',
        label:
          lost?.stage === 'sown'
            ? after.stewardship
              ? `Plot ${plot + 1} · A seed did not emerge. Even correctly sown seeds can fail. Review conditions or try another seed.`
              : `Plot ${plot + 1} · A seed failed to emerge. Check the sowing depth before replanting.`
            : loss.text,
        bedId: loss.bedId,
      }
    }
  }
  for (const [i, b] of after.beds.entries()) {
    const stage = b.squash?.stage
    if (!stage || stage === before.beds[i].squash?.stage) continue
    const kind = stage === 'ready' ? 'harvest' : 'bloom'
    if ((stage === 'open' || stage === 'ready' || stage === 'failed') && stops.includes(kind)) {
      const notice = news.find((e) => e.type === 'squash' && e.bedId === b.id)!
      return { kind, label: notice.text, bedId: b.id }
    }
  }
  const report = news.find((e) => e.type === 'report')
  const mature = news.find((e) => e.milestone === 'seedReady')
  if (stops.includes('harvest') && mature)
    return { kind: 'harvest', label: mature.text, bedId: mature.bedId, plantingId: mature.plantingId }
  if (stops.includes('delivery') && report)
    return { kind: 'delivery', label: report.text, bedId: report.bedId }
  if (stops.includes('delivery') && news.some((e) => e.type === 'delivery'))
    return { kind: 'delivery', label: 'A delivery arrived in the shed.' }
  if (stops.includes('care') && news.some((e) => e.type === 'rooting' && e.lotId))
    return { kind: 'care', label: 'A rooted cutting is ready in the shed.' }
  let emergence: StopNotice | undefined, scout: StopNotice | undefined
  for (const [i, b] of after.beds.entries()) {
    const old = new Map(before.beds[i].plants!.map((p) => [p.id, p]))
    for (const p of b.plants!) {
      const prior = old.get(p.id)
      const refs = { bedId: b.id, plantingId: p.id }
      if (
        !after.resilient &&
        after.stewardship &&
        prior?.exhaustionDays !== 1 &&
        p.exhaustionDays === 1 &&
        stops.includes('care')
      )
        return {
          kind: 'care',
          label: `Plot ${i + 1} · Growth is stalling. Check Soil for signs of nutrient shortage.`,
          ...refs,
        }
      if (prior && after.longevity) {
        const warning = agingWarning(after, p)
        if (warning && !agingWarning(before, prior))
          return { kind: 'progress', label: `Plot ${i + 1} · ${warning}`, ...refs }
      }
      if (prior && after.lifelike && stops.length) {
        if (spent(p) && !spent(prior))
          return {
            kind: 'progress',
            label: `Plot ${i + 1} · ${p.picks ? 'The last tomato cluster has finished.' : 'The tomato flowers finished without setting fruit.'} Clear the plant to replant.`,
            ...refs,
          }
        if (checkDue(p) && !(after.resilient && p.exhaustionDays && !p.stressed && !p.wetStress))
          return { kind: 'progress', label: `Plot ${i + 1} · ${growthHint(p)}`, ...refs }
        if (!after.resilient && paleLeaves(p) && !paleLeaves(prior))
          return { kind: 'progress', label: `Plot ${i + 1} · ${poorGrowth}`, ...refs }
        if (stops.includes('bloom')) {
          const tomato =
            isTomato(p) &&
            developmentalStage(p) === 'flowering' &&
            developmentalStage(prior) !== 'flowering'
          const radish = p.seedStage === 'bloom' && prior.seedStage !== 'bloom'
          if (tomato || radish)
            return {
              kind: 'bloom',
              label: `Plot ${i + 1} · ${tomato ? 'Tomato flowers opened. Watch for fruit set.' : 'Radish flowers opened. Check for another flowering radish and bee visits.'}`,
              ...refs,
            }
        }
      }
      if (prior && !scout && stops.includes('scout')) {
        const seen = shootReading(after, p)
        const last = shootReading(before, prior)
        const curl = seen?.curled && !last?.curled
        if (curl || (seen && seen.aphids >= 6 && (last?.aphids ?? 0) < 6))
          scout = {
            kind: 'scout',
            label: `Plot ${i + 1} · ${curl ? 'A leaf has curled.' : 'Insects are gathering on a shoot.'} Inspect the radish.`,
            ...refs,
          }
      }
      if (prior && isZinnia(p) && stops.includes('bloom')) {
        const first = !openHeads(prior) && openHeads(p)
        const faded = openHeads(prior) && !openHeads(p) && p.heads?.some((h) => h.stage === 'faded')
        if (first || faded)
          return {
            kind: 'bloom',
            label: `Plot ${i + 1} · ${first ? 'A zinnia opened. Cut a flower or leave it for visitors.' : 'Zinnias have faded. Tag seed heads before deadheading.'}`,
            ...refs,
          }
      }
      if (!isZinnia(p) && stops.includes('harvest') && p.stage === 'ready' && prior?.stage !== 'ready')
        return {
          kind: 'harvest',
          label: `Plot ${i + 1} · ${isTomato(p) ? 'Tomatoes are' : 'A radish is'} ready to pick.`,
          ...refs,
        }
      if (stops.includes('wet') && p.wetStress && !prior?.wetStress)
        return {
          kind: 'wet',
          label: `Plot ${i + 1} · The soil is staying very wet. Check the watering plan.`,
          ...refs,
        }
      if (!prior && p.volunteer && stops.includes('emergence'))
        return {
          kind: 'emergence',
          label: `Plot ${i + 1} · A volunteer has sprouted. Check its neighbors.`,
          ...refs,
        }
      if (prior?.stage !== 'sown' || p.stage === 'sown') continue
      if (stops.includes('thin') && (thinnable(b, p).length > 1 || needsSpacing(b, p)))
        return {
          kind: 'thin',
          label: `Plot ${i + 1} · Seedlings are close together. Check spacing and thinning guidance.`,
          ...refs,
        }
      if (stops.includes('emergence'))
        emergence = { kind: 'emergence', label: `Plot ${i + 1} · Seedlings have emerged.`, ...refs }
    }
  }
  return emergence ?? scout
}

// The UI selects a destination. The save contains only ordinary, replayable
// day receipts. Keep a bounded set of mornings for checkpoint recovery.
export function advanceGarden(
  g: Garden,
  days: number,
  stops: StopKey[],
  idForDay: (day: number) => string,
  continuedShortages: readonly string[] = [],
) {
  if (
    !g.seasonal ||
    !Number.isInteger(days) ||
    days < 1 ||
    days > advanceLimit(g) ||
    !Array.isArray(stops) ||
    stops.some((k) => typeof k !== 'string' || !Object.hasOwn(stopOptions, k))
  )
    throw new Error('Choose a valid number of days and reminders.')
  let next = g,
    reason: StopNotice | undefined
  const recent: Garden[] = []
  const consent = days > 1 ? acceptedPlants(g, continuedShortages) : undefined
  for (let i = 0; i < days; i++) {
    const accepted = i < SHORTAGE_WINDOW ? consent : undefined
    if (days > 1 && (reason = pause(next, stops, accepted))) break
    const before = next
    next = applyCommand(before, { type: 'endDay', id: idForDay(before.day) })
    if (next === before) throw new Error('Repeated day receipt. No days saved.')
    if (before !== g) {
      recent.unshift(before)
      if (recent.length > 2) recent.pop()
    }
    if (days > 1 && (reason = arrived(before, next, stops, accepted))) break
    // Recovery ends this plant's episode even if a later shortage occurs
    // in the same plot before the seven-day limit.
    if (accepted?.size)
      for (const b of next.beds)
        for (const p of b.plants ?? []) {
          if (!p.exhaustionDays) accepted.delete(p.id)
        }
  }
  return { garden: next, reason, recent }
}
