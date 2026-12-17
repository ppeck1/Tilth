import { weightCauses } from './cropResponse.ts'
import { grade, weightLabel } from './harvest.ts'
import type { Garden, Bed, Command, Placed } from './types.ts'
import { packetFor } from './cultivars.ts'
import { pastFirstFlower, rootingDays } from './development.ts'
import type { RecordEvent } from './journal.ts'
import { findPlant, isTomato, isZinnia, maxPicks, spent, plantLabel, thinnable } from './placement.ts'
import { addCompost, exportTissue, nutrientPools, soilRecovery } from './nutrients.ts'
import { scatter } from './volunteers.ts'
import { pickAphids } from './ecology.ts'
import { checkStroke } from './stroke.ts'
import { disturb } from './soilLife.ts'
import { clusterCounts } from './trusses.ts'

export function canPrune(p: Placed) {
  return (
    isTomato(p) &&
    !spent(p) &&
    p.establishment === 'established' &&
    (p.seasonal ? pastFirstFlower(p) : p.progress >= 2) &&
    p.picks === 0
  )
}
export function dispose(b: Bed, p: Placed, roots: 'pull' | 'cut', tops: 'remove' | 'leave') {
  for (const [ledger, key] of nutrientPools(b)) {
    const held = p[key] ?? 0
    // Keep the original N split. Round small P and K shares upward so
    // that even a radish with one P point can leave some in the ground.
    const root = key === 'heldN' ? Math.floor(held / 3) : Math.min(held, Math.ceil(held / 3))
    ledger[roots === 'cut' ? 'roots' : 'exported'] += root
    ledger[tops === 'leave' ? 'tops' : 'exported'] += held - root
  }
  b.plants = b.plants!.filter((item) => item.id !== p.id)
}
export function pick(
  b: Bed,
  id: string | undefined,
  plot: string,
  record: RecordEvent,
  g: Garden,
  forSeed = false,
) {
  const p = findPlant(b, id)
  if (isZinnia(p)) throw Error('Choose a zinnia head to cut or collect.')
  if (p.stage !== 'ready' || spent(p)) throw new Error('Nothing is ready to harvest here.')
  const tomato = isTomato(p)
  const produce = grade(g, p, plot, forSeed)
  if (tomato) {
    p.picks++
    exportTissue(b, p, true)
    if (g.longevity && spent(p)) p.finishedOn = g.day
    if (!spent(p)) {
      p.progress -= p.seasonal ? 10 : 2
      p.stage = 'growing'
      delete p.readyDay
    }
  } else dispose(b, p, 'pull', 'remove')
  const detail = tomato
    ? ` Fruit pick ${p.picks} of ${maxPicks(p)}. ${p.trusses ? clusterCounts(p)[p.picks - 1] + ' fruit in this cluster. ' : ''}${spent(p) ? 'The plant remains for clearing.' : 'The next cluster is ripening.'}${produce.harvestQuality === 'soft' ? ' Picked soft.' : ''}`
    : ''
  const weight = weightLabel(produce)
  const size = p.quality
    ? ' Root quality · ' + p.quality + '.'
    : b.seedbed && !tomato
      ? ' Full-sized root.'
      : ''
  const measured = weight
    ? ' ' +
      weight +
      '.' +
      (g.resilient ? weightCauses(p) : p.shortfall ? ' Earlier shortages reduced the weight.' : '')
    : ''
  record(
    'harvest',
    `Harvested ${packetFor(p.productId).name} from ${plot} at ${plantLabel(p)}.${detail}${size}${measured}`,
    { ...produce, bedId: b.id, plantingId: p.id, lotId: p.lotId, productId: p.productId },
  )
}

type Task = Extract<
  Command,
  { type: 'thin' | 'snip' | 'snipShoots' | 'handPick' | 'prune' | 'clear' | 'refresh' | 'soil' }
>
export function care(g: Garden, c: Task, record: RecordEvent) {
  if (!g.layout) throw new Error('This action needs the expanded garden.')
  if (c.type === 'refresh') {
    const jar = g.cuttings!.find((j) => j.id === c.cuttingId && j.status === 'rooting')
    if (!jar || jar.refreshed === g.day) throw new Error('Choose a cutting that needs fresh water.')
    jar.refreshed = g.day
    record('refresh', 'Refreshed a tomato cutting jar.', { bedId: jar.bedId, plantingId: jar.parentId })
    return
  }
  const b = g.beds.find((b) => b.id === c.bedId)
  if (!b) throw new Error('Choose an existing bed.')
  const plot = 'Plot ' + (g.beds.indexOf(b) + 1)
  if (c.type === 'soil') {
    const n = b.nutrition!
    let detail
    switch (c.care) {
      case 'mulch':
        if (b.mulch) throw new Error('Already mulched.')
        b.mulch = true
        if (b.seedbed) b.mulchedDay = g.day
        delete b.coverDays
        detail = 'Laid sheet mulch around the crop openings. Surface weeds suppressed.'
        break
      case 'uncover':
        if (!b.mulch) throw new Error('No mulch to remove.')
        b.mulch = false
        delete b.mulchedDay
        detail = 'Removed sheet mulch.'
        break
      case 'compost':
        if (n.compostDay === g.day) throw new Error('Already added compost today.')
        if (b.seedbed) {
          if (n.compost) throw new Error('Wait for the current compost to break down.')
          addCompost(b)
          n.compostDay = g.day
          detail = g.living
            ? 'Added mature compost.'
            : 'Added mature compost. 30 N points will release over 10 moist nights.'
          break
        }
        n.added += 30
        n.available += 30
        n.compostDay = g.day
        detail = 'Added mature compost. +30 available N points in this model.'
        break
      case 'till':
        if (b.plants!.length || b.mulch || n.tilledDay === g.day)
          throw new Error('Till a cleared, uncovered bed once per day.')
        n.tilledDay = g.day
        disturb(b)
        delete b.coverDays
        detail = 'Tilled the whole plot. Residues break down faster for three nights.'
        if (c.wild) {
          n.recoveryUntil = g.day + Math.min(42, 14 + soilRecovery(b, g.day))
          detail += ' Soil fungi were disturbed. Compost breaks down more slowly during recovery.'
          if (b.fallen?.length) detail += ' Buried loose seed.'
          delete b.fallen
        }
        break
      default:
        throw new Error('Unknown soil action.')
    }
    record('soil', plot + ' · ' + detail, { bedId: b.id })
    return
  }
  if (c.type === 'snip') {
    const ids = c.plantingIds
    if (!g.seedbeds || !Array.isArray(ids) || !ids.length) throw Error('Select seedlings to snip.')
    const first = findPlant(b, ids[0])
    if (packetFor(first.productId).form !== 'seed') throw Error('Use Clear plant to remove a transplant.')
    const group = thinnable(b, first)
    checkStroke(
      ids,
      group.map((q) => q.id),
      'Snip only emerged seedlings in the same hole.',
    )
    for (const plant of group) {
      if (!ids.includes(plant.id)) continue
      dispose(b, plant, 'cut', 'remove')
      record(
        'thin',
        `${plot} · Snipped ${packetFor(plant.productId).name} ${plantLabel(plant)} at soil level. Roots stayed in place.`,
        {
          bedId: b.id,
          plantingId: plant.id,
          productId: plant.productId,
          lotId: plant.lotId,
        },
      )
    }
    return
  }
  const p = findPlant(b, c.plantingId)
  const refs = { bedId: b.id, plantingId: p.id, productId: p.productId, lotId: p.lotId }
  const label = `${plot} · ${packetFor(p.productId).name} at ${plantLabel(p)}`
  if (c.type === 'handPick') {
    pickAphids(g, b, p, c.count)
    record(
      'handPick',
      `${label} · Picked off ${c.count} aphid${c.count === 1 ? '' : 's'} by hand. ${p.colony!.aphids} left on the shoot.`,
      refs,
    )
    return
  }
  if (c.type === 'thin') {
    const group = thinnable(b, p)
    if (!g.seedbeds || !p.holeId || group.length < 2 || !group.includes(p))
      throw new Error('Choose an emerged seedling in a shared hole.')
    for (const other of group) {
      if (p === other) continue
      dispose(b, other, 'cut', 'remove')
      record(
        'thin',
        `${plot} · Snipped ${packetFor(other.productId).name} ${plantLabel(other)} at soil level. Kept #${p.seedIndex}. Roots stayed in place.`,
        { ...refs, plantingId: other.id },
      )
    }
    return
  }
  if (c.type === 'clear') {
    if (!['cut', 'pull'].includes(c.roots) || !['leave', 'remove'].includes(c.tops))
      throw new Error('Choose where roots and tops go.')
    if (c.wild) scatter(g, b, p, record)
    dispose(b, p, c.roots, c.tops)
    record(
      'clear',
      `${label} · ${c.roots === 'cut' ? 'Cut at soil level, kept roots' : 'Pulled the roots'}. ${c.tops === 'leave' ? 'Left tops to decay.' : 'Removed tops.'}`,
      refs,
    )
    return
  }
  const shoots = c.type === 'prune' ? [c.shoot] : c.shoots
  const message = 'Choose a live tomato side shoot before picking.'
  if (!canPrune(p) || typeof c.root !== 'boolean') throw Error(message)
  checkStroke(
    shoots,
    (['lower', 'upper'] as const).filter((shoot) => p[shoot]),
    message,
  )
  for (const [i, shoot] of shoots.entries()) {
    const lost = p.trusses ? (shoot === 'upper' ? p.trusses.later : p.trusses.side) : undefined
    p[shoot] = false
    exportTissue(b, p, false)
    if (c.root)
      g.cuttings!.push({
        // "~" cannot occur in a command ID. Keep the old single-jar
        // identity and give each additional cutting its own refresh cycle.
        id: i === 0 ? c.id : c.id + '~' + (i + 1),
        ...(c.type === 'snipShoots' ? { shoot } : {}),
        parentId: p.id,
        bedId: b.id,
        started: g.day,
        refreshed: g.day,
        status: 'rooting',
      })
    record(
      'prune',
      `${label} · Removed ${shoot} sucker.${c.root ? ' Started a cutting in the shed.' : ''}${p.trusses ? (lost === undefined ? ' Removed developing flowers.' : lost ? ' Removed ' + lost + ' developing fruit.' : ' No fruit on this shoot.') : shoot === 'upper' ? ' The second fruit cluster was removed.' : ''}`,
      refs,
    )
  }
}
export function tendJars(g: Garden, record: RecordEvent) {
  for (const jar of g.cuttings ?? []) {
    if (jar.status !== 'rooting') continue
    const ref = { bedId: jar.bedId, plantingId: jar.parentId }
    if (g.day - jar.refreshed > 2) {
      jar.status = 'lost'
      record('rooting', 'The tomato cutting failed after two missed water changes.', ref)
    } else if (g.day - jar.started >= rootingDays(g)) {
      jar.status = 'rooted'
      g.lots.push({
        id: jar.id,
        source: 'cutting',
        parentId: jar.parentId,
        receivedDay: g.day,
        remaining: 1,
        productId: 'italian-roma-bush-start',
      })
      record('rooting', 'A tomato sucker rooted. One new start is in the shed.', {
        ...ref,
        lotId: jar.id,
        productId: 'italian-roma-bush-start',
      })
    }
  }
}
