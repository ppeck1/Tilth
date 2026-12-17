import { dispose, pick } from './care.ts'
import { developmentalStage } from './development.ts'
import { findPlant, isTomato, isZinnia, plantLabel, spent } from './placement.ts'
import { openHeads } from './flowers.ts'
import { dateLabel } from './calendar.ts'
import { weather } from './weather.ts'
import { flowerDay } from './trusses.ts'
import { trackGrowth } from './progress.ts'
import type { Bed, Command, Garden, Placed } from './types.ts'
import type { RecordEvent } from './journal.ts'

const blossoms = (p: Placed) =>
  isZinnia(p) ? openHeads(p) : Number(p.seedStage === 'bloom' || developmentalStage(p) === 'flowering')
export const bloomCount = (b: Bed) =>
  (b.plants?.reduce((n, p) => n + blossoms(p), 0) ?? 0) + (b.squash?.stage === 'open' ? 2 : 0)
const blocked = (g: Garden, b: Bed) =>
  !!b.mesh || !!(b.treatment?.item === 'pyrethroid' && g.day - b.treatment.day < 7)
export const accessibleBlooms = (g: Garden, b: Bed) => (blocked(g, b) ? 0 : bloomCount(b))

// Everything in the yard and the pollination rule uses one morning snapshot.
// Count visits, never predict real insect numbers or seed viability.
export function visitors(g: Garden) {
  const blooms = g.beds.reduce((n, b) => n + accessibleBlooms(g, b), 0)
  const nectar = g.beds.reduce(
    (n, b) =>
      n +
      (blocked(g, b)
        ? 0
        : (b.plants?.reduce((s, p) => s + openHeads(p) + Number(p.seedStage === 'bloom'), 0) ?? 0)),
    0,
  )
  const { high, rain } = weather(g, g.day)
  const flying = high >= 55 && rain < 10
  return {
    blooms,
    bees: flying ? Math.min(6, Math.ceil(blooms / 2)) : 0,
    butterflies: flying && high >= 65 ? Math.min(4, Math.ceil(nectar / 3)) : 0,
  }
}
export const tomatoSeedReady = (g: Garden, p: Placed) =>
  isTomato(p) && p.stage === 'ready' && !spent(p) && g.day - (p.readyDay ?? g.day) >= 3
export function seedSnapshot(g: Garden) {
  const { bees } = visitors(g)
  const open = bees
    ? g.beds
        .flatMap((b) => (blocked(g, b) ? [] : b.plants!.filter(blossoms)))
        .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    : []
  const donors = open.filter((p) => p.seedStage === 'bloom').map((p) => p.id)
  const flowering = new Set(
    g.beds.flatMap((b) =>
      b.plants!.filter((p) => p.trusses && developmentalStage(p) === 'flowering').map((p) => p.id),
    ),
  )
  return { bees, open: new Set(open.map((p) => p.id)), donors, flowering }
}

export function progressSeeds(g: Garden, snapshot: ReturnType<typeof seedSnapshot>, record: RecordEvent) {
  const { high, low, rain } = weather(g, g.day - 1)
  for (const [index, b] of g.beds.entries())
    for (const p of b.plants!) {
      const refs = { bedId: b.id, plantingId: p.id, lotId: p.lotId, productId: p.productId }
      const log = (message: string, ready = false) =>
        record(
          'seedStage',
          `Plot ${index + 1} · ${plantLabel(p)} · ${message}`,
          ready ? { ...refs, milestone: 'seedReady' } : refs,
        )
      if (isTomato(p)) {
        if (p.trusses && snapshot.flowering.has(p.id)) {
          const outcome = flowerDay(
            p,
            snapshot.open.has(p.id),
            high,
            low,
            developmentalStage(p) === 'fruit-set',
            !!g.longevity && g.day - 1 >= g.biologyStart!,
            !!g.resilient,
          )
          if (outcome) record('growth', `Plot ${index + 1} · Roma at ${plantLabel(p)} · ${outcome}`, refs)
        }
        if (snapshot.open.has(p.id)) p.pollination = Math.min(3, (p.pollination ?? 0) + snapshot.bees)
        if (tomatoSeedReady(g, p) && g.day === p.readyDay! + 3)
          log('Roma is fully ripe. Save seed from this pick or take the fruit for food.', true)
        continue
      }
      if (!p.seedStage || p.seedStage === 'dry-pods') continue
      const stalled = !!p.wetStress || !!p.stressed || high < 45
      const donor =
        p.seedStage === 'bloom' && snapshot.open.has(p.id)
          ? snapshot.donors.find((id) => id !== p.id)
          : undefined
      if (g.longevity && g.day - 1 >= g.biologyStart!) {
        const update = trackGrowth(p, !stalled && (p.seedStage !== 'bloom' || !!donor))
        if (update) log(update)
      }
      if (stalled) continue
      if (p.seedStage === 'bloom') {
        if (!donor) continue
        p.pollination = (p.pollination ?? 0) + snapshot.bees
        if (!p.seedParent) p.seedParent = donor
        if (p.pollination >= 6) {
          p.seedStage = 'green-pods'
          p.seedDays = 0
          log('Pods are forming after flower visits. Leave them on the plant.')
        }
      } else if (p.seedStage === 'bolting') {
        p.seedDays = (p.seedDays ?? 0) + 1
        if (p.seedDays >= 14) {
          p.seedStage = 'bloom'
          p.seedDays = 0
          log('Radish flowers opened. Look for a second flowering radish and bees.')
        }
      } else if (p.seedStage === 'green-pods') {
        p.seedDays = (p.seedDays ?? 0) + 1
        if (p.seedDays >= 21 && rain === 0) {
          p.seedStage = 'dry-pods'
          log('Dry brown pods. Radish seed is ready to collect.', true)
        }
      }
    }
  for (const lot of g.lots) {
    if (lot.source !== 'saved' || lot.receivedDay !== g.day || !lot.drying) continue
    lot.remaining = lot.drying
    delete lot.drying
    record('delivery', `${lot.remaining} saved Roma seeds finished drying in the shed.`, {
      lotId: lot.id,
      plantingId: lot.parentId,
    })
  }
}

export function saveFromPlant(
  g: Garden,
  c: Extract<Command, { type: 'reserveSeed' | 'saveSeed' }>,
  record: RecordEvent,
) {
  if (!g.memory) throw new Error('Open a Garden Memory copy first.')
  const b = g.beds.find((b) => b.id === c.bedId)
  if (!b) throw new Error('Choose a plot.')
  const p = findPlant(b, c.plantingId)
  if (isZinnia(p)) throw Error('Choose a zinnia head for seed.')
  if (p.stage !== 'ready' || spent(p)) throw new Error('Wait for a mature plant.')
  const tomato = isTomato(p)
  const refs = { bedId: b.id, plantingId: p.id, productId: p.productId, lotId: p.lotId }
  const plot = 'plot ' + (g.beds.indexOf(b) + 1)
  if (c.type === 'reserveSeed') {
    if (tomato || p.seedStage) throw new Error('Choose a mature radish root.')
    p.seedStage = 'bolting'
    p.seedDays = 0
    record(
      'reserveSeed',
      `Kept a Cherry Belle in ${plot} for flowers and seed. The root stays in the ground.`,
      refs,
    )
    return
  }
  if (tomato ? !tomatoSeedReady(g, p) : p.seedStage !== 'dry-pods')
    throw new Error('Seeds are still maturing.')
  const count = tomato ? 3 + (p.pollination ?? 0) : 6
  const receivedDay = g.day + (tomato ? 5 : 0)
  if (tomato) pick(b, p.id, plot, record, g, true)
  else dispose(b, p, 'pull', 'remove')
  g.lots.push({
    id: c.id,
    source: 'saved',
    parentId: p.id,
    ...(p.seedParent ? { pollenId: p.seedParent } : {}),
    productId: tomato ? 'italian-roma-bush-seed' : 'cherry-belle-seed',
    receivedDay,
    remaining: tomato ? 0 : count,
    ...(tomato ? { drying: count } : {}),
  })
  record(
    'saveSeed',
    tomato
      ? `Used this fruit pick for ${count} Roma seeds. Cleaning and drying until ${dateLabel(receivedDay)}.`
      : `Collected ${count} Cherry Belle seeds and cleared the dry stalk from ${plot}.`,
    refs,
  )
}
