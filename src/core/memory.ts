import type { Bed, Command, Garden, JournalEntry, Spot, Lot, ScoutReading, Control } from './types.ts'
import { packetFor } from './cultivars.ts'
import { gardenYear, seasonLabel } from './calendar.ts'
import { waterState, waterIndex } from './hydrology.ts'
import type { RecordEvent } from './journal.ts'
import { inspect } from './observations.ts'
import { isZinnia, plantsIn, spent } from './placement.ts'
import { openHeads } from './flowers.ts'

export const PLOT_NOTE_LIMIT = 240

/** A lens visit and a plot sweep share the same one-entry-per-plant rule. */
export function unloggedPlants(g: Garden, b: Bed) {
  const seen = new Set<string>()
  for (let i = g.journal.length - 1; i >= 0; i--) {
    const e = g.journal[i]
    if (e.day < g.day) break
    if (e.type === 'inspect' && e.bedId === b.id && e.plantingId) seen.add(e.plantingId)
  }
  return plantsIn(b).filter((p) => !seen.has(p.id))
}

export function logPlot(g: Garden, c: Extract<Command, { type: 'logPlot' }>, record: RecordEvent) {
  const index = g.beds.findIndex((b) => b.id === c.bedId)
  const bed = g.beds[index]
  if (!bed) throw new Error('Choose a plot to log.')
  const plot = 'Plot ' + (index + 1) + ' · '
  if (c.note !== undefined) {
    if (
      typeof c.note !== 'string' ||
      !c.note.trim() ||
      c.note.length > PLOT_NOTE_LIMIT ||
      /[\u0000-\u001f\u007f]/.test(c.note)
    )
      throw new Error('Write a plot note of 1–' + PLOT_NOTE_LIMIT + ' characters.')
    record('logPlot', plot + 'My note · ' + c.note.trim(), { bedId: bed.id })
    return
  }
  const pending = unloggedPlants(g, bed)
  if (!pending.length)
    throw new Error(
      plantsIn(bed).length ? 'All plants logged today.' : 'Plant this plot first or write a note.',
    )
  for (const p of pending) inspect(g, bed.id, p.id, record)
  const count = pending.length
  record('logPlot', plot + `Logged ${count} plant${count === 1 ? '' : 's'}. ${waterState(g, bed).sign}`, {
    bedId: bed.id,
  })
}

export type ScoutStep =
  | { day: number; kind: 'check'; reading: ScoutReading; previous?: ScoutReading; mesh: boolean }
  | { day: number; kind: 'mesh'; install: boolean }
  | { day: number; kind: 'handPick'; count: number }
  | { day: number; kind: Control; targeted: boolean }

export interface Sowing {
  planting: JournalEntry
  plot: number
  source?: Lot['source']
  packet?: Lot
  savedHeads: Lot[]
  season: string
  spot?: Spot
  closest?: number
  unknownGap?: boolean
  members: string[]
  active: Set<string>
  outcomes: Set<string>
  events: JournalEntry[]
  care: JournalEntry[]
  notes: string[]
  scouting: Map<string, ScoutStep[]>
  sightings: Set<string>
  end?: number
}

/** One comparison row per planting action, including all siblings in one hole.
 * Sweep the journal in action order so a later replacement at the same spot
 * never inherits the earlier crop's neighbours, notes or care. */
export function sowings(g: Garden): Sowing[] {
  const rows: Sowing[] = []
  const byPlant = new Map<string, Sowing>()
  const commands = new Map(g.commands.map((c) => [c.id, c]))
  const origins = new Map(g.lots.map((l) => [l.id, l]))
  const beds = new Map(g.beds.map((b, i) => [b.id, { index: i, live: new Set<Sowing>(), mesh: false }]))
  const lastCheck = new Map<string, JournalEntry>()
  // On the same day, a hand-cleared shoot is no longer a spray target.
  // Keep the earlier reading intact for comparisons on later visits.
  const pickedSinceCheck = new Map<string, number>()
  let beforeLayout = g.commands.some((c) => c.type === 'expand')
  for (const e of g.journal) {
    if (e.type === 'expand') beforeLayout = false
    const bed = e.bedId && beds.get(e.bedId)
    if (!bed) continue
    const key = e.plantingId
    if (e.type === 'plant' && key) {
      const cmd = commands.get(e.commandId)
      if (!cmd || (cmd.type !== 'plant' && !e.spot)) continue
      let row = rows.at(-1)
      if (!row || row.planting.commandId !== cmd.id || e.spot) {
        const spot = cmd.type === 'plant' ? cmd.spot : e.spot
        const packet = e.lotId ? origins.get(e.lotId) : undefined
        row = {
          planting: e,
          plot: bed.index + 1,
          source: packet?.source,
          packet,
          savedHeads: [],
          spot,
          season: seasonLabel(e.day).split(' ')[0] + ' · Y' + gardenYear(e.day),
          members: [],
          active: new Set(),
          outcomes: new Set(),
          events: [],
          care: [],
          notes: [],
          scouting: new Map(),
          sightings: new Set(),
        }
        for (const other of bed.live) {
          if (!other.spot || !spot) {
            other.unknownGap = row.unknownGap = true
            continue
          }
          const gap = Math.hypot(spot.xIn - other.spot.xIn, spot.yIn - other.spot.yIn)
          other.closest = Math.min(other.closest ?? Infinity, gap)
          row.closest = Math.min(row.closest ?? Infinity, gap)
        }
        rows.push(row)
        bed.live.add(row)
      }
      row.members.push(key)
      row.active.add(key)
      byPlant.set(key, row)
      continue
    }
    if (key) {
      const row = byPlant.get(key)
      if (!row || !row.active.has(key)) continue
      // Compare two logged visits to the same shoot. Never infer counts from
      // a practice scene, an unobserved day or the current garden state.
      if (e.type === 'inspect' && e.scout) {
        const trail = row.scouting.get(key) ?? []
        trail.push({
          day: e.day,
          kind: 'check',
          reading: e.scout,
          previous: lastCheck.get(key)?.scout,
          mesh: bed.mesh,
        })
        row.scouting.set(key, trail)
        lastCheck.set(key, e)
        pickedSinceCheck.delete(key)
        if (e.scout.aphids) row.sightings.add('aphids')
        if (e.scout.beetles) row.sightings.add('lady beetles')
        if (e.scout.curled) row.sightings.add('curled leaves')
        if (bed.mesh) row.sightings.add('mesh')
      }
      if (e.type === 'handPick') {
        const cmd = commands.get(e.commandId)
        if (cmd?.type === 'handPick') {
          const trail = row.scouting.get(key) ?? []
          trail.push({ day: e.day, kind: 'handPick', count: cmd.count })
          row.scouting.set(key, trail)
          row.sightings.add('handpicked aphids')
          pickedSinceCheck.set(key, (pickedSinceCheck.get(key) ?? 0) + cmd.count)
        }
      }
      if (
        e.type === 'inspect' ||
        e.type === 'welcome' ||
        e.type === 'handPick' ||
        e.type === 'harvest' ||
        e.type === 'prune' ||
        e.type === 'reserveSeed' ||
        e.type === 'saveSeed' ||
        e.type === 'seedStage' ||
        e.type === 'aging' ||
        e.type === 'progress' ||
        e.type === 'loss' ||
        e.type === 'flower' ||
        e.type === 'deadhead' ||
        e.type === 'flowerStage' ||
        e.milestone === 'emergence' ||
        e.milestone === 'establishment'
      )
        row.events.push(e)
      if (e.type === 'welcome') row.outcomes.add('Kept volunteer')
      if (e.scout?.larvae) row.sightings.add('lady beetle larvae')
      if (e.type === 'harvest') row.outcomes.add('Harvested')
      if (e.type === 'saveSeed') row.outcomes.add('Seed saved')
      if (e.type === 'deadhead') row.outcomes.add('Deadheaded')
      if (e.type === 'flower') {
        const cmd = commands.get(e.commandId)
        if (cmd?.type === 'flower') {
          if (cmd.care === 'cut') row.outcomes.add('Cut flowers')
          if (cmd.care === 'deadhead') row.outcomes.add('Deadheaded')
          if (cmd.care === 'collect') {
            row.outcomes.add('Seed saved')
            const lot = origins.get(e.commandId)
            if (lot) row.savedHeads.push(lot)
          }
        }
      }
      if (e.type === 'thin') row.outcomes.add('Thinned')
      if (e.type === 'loss') row.outcomes.add('Lost')
      if (e.dropped) row.outcomes.add('Fruit dropped')
      if (e.type === 'clear') row.outcomes.add('Cleared')
      const removed =
        (e.type === 'saveSeed' && packetFor(row.planting.productId!).cultivar === 'cherry-belle') ||
        e.type === 'loss' ||
        e.type === 'thin' ||
        e.type === 'clear' ||
        (e.type === 'harvest' &&
          (beforeLayout || packetFor(row.planting.productId!).cultivar === 'cherry-belle'))
      if (removed) {
        lastCheck.delete(key)
        pickedSinceCheck.delete(key)
        row.active.delete(key)
        if (!row.active.size) {
          row.end = e.day
          bed.live.delete(row)
        }
      }
    } else if (
      ['water', 'soil', 'castings', 'applyProduct', 'equip', 'weed', 'sample', 'logPlot'].includes(e.type)
    ) {
      const cmd = commands.get(e.commandId)
      const mesh = cmd?.type === 'equip' && cmd.item === 'mesh'
      const control =
        cmd?.type === 'applyProduct' && (cmd.item === 'soap' || cmd.item === 'pyrethroid')
          ? cmd.item
          : undefined
      if (mesh) bed.mesh = cmd.install
      for (const row of bed.live) {
        // Last watering follows the square containing this stem. Adjacent
        // roots can still take water without the player pouring here.
        if (
          cmd?.type === 'pour' &&
          row.spot &&
          !cmd.doses[waterIndex(g.beds[bed.index], row.spot.xIn, row.spot.yIn)]
        )
          continue
        if (cmd?.type === 'logPlot' && cmd.note) row.notes.push(cmd.note.trim())
        row.care.push(e)
        // The receipt applies to the plot. Only shoots logged with aphids
        // earlier that same day were targets. A broad spray affects visitors
        // even on the remaining plants, so retain its plot context.
        if (mesh || control)
          for (const [id, trail] of row.scouting) {
            if (!row.active.has(id)) continue
            if (mesh) {
              trail.push({ day: e.day, kind: 'mesh', install: cmd.install })
              row.sightings.add('mesh')
            } else if (control) {
              const last = lastCheck.get(id)
              const targeted =
                last?.day === e.day && (last.scout?.aphids ?? 0) > (pickedSinceCheck.get(id) ?? 0)
              if (targeted || control === 'pyrethroid') {
                trail.push({ day: e.day, kind: control, targeted })
                row.sightings.add(control === 'soap' ? 'soap' : 'broad spray')
              }
            }
          }
      }
    }
  }
  for (const b of g.beds)
    for (const p of plantsIn(b)) {
      const row = byPlant.get(p.id)
      if (row && isZinnia(p)) {
        const dry = p.heads?.some((h) => h.stage === 'dry')
        const open = openHeads(p)
        if (dry) row.outcomes.add('Seed ready')
        if (open) row.outcomes.add('In bloom')
        if (!dry && !open) {
          const faded = p.heads?.some((h) => h.stage === 'faded')
          const resting = p.heads?.every((h) => h.stage === 'removed')
          row.outcomes.add(faded ? 'Faded' : resting ? 'Stems resting' : 'Growing')
        }
        continue
      }
      if (row)
        row.outcomes.add(
          p.seedStage === 'dry-pods'
            ? 'Seed ready'
            : p.seedStage
              ? 'Growing for seed'
              : spent(p)
                ? 'Finished'
                : p.stage === 'ready'
                  ? 'Ready'
                  : 'Growing',
        )
    }
  return rows.reverse()
}

export function matchesSowing(row: Sowing, query: string) {
  const crop = packetFor(row.planting.productId!)
  const words = [
    crop.name,
    crop.crop,
    crop.form,
    row.source,
    row.packet?.label,
    ...row.savedHeads.map((lot) => lot.label),
    'Plot ' + row.plot,
    row.season,
    row.planting.when,
    ...row.outcomes,
    ...row.sightings,
    ...row.notes,
  ]
    .join(' ')
    .toLowerCase()
  return query
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .every((word) => words.includes(word))
}
