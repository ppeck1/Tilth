import { stream } from './seasons.ts'
import { openHeads } from './flowers.ts'
import type { RecordEvent } from './journal.ts'
import type { Bed, Control, Garden, JournalEntry, Placed, ScoutReading } from './types.ts'
import { highSupply } from './nutrients.ts'
import { weather, sample } from './weather.ts'
import { dateLabel } from './calendar.ts'

// One exposed shoot per Cherry Belle. This is a small, replayable interaction,
// not an estimate of field abundance, damage thresholds or product efficacy.
type Colony = NonNullable<Placed['colony']>
const empty: Colony = { aphids: 0, beetles: 0, pressure: 0 }
const host = (p: Placed) =>
  p.productId === 'cherry-belle-seed' && p.stage !== 'sown' && p.seedStage !== 'dry-pods'
const curled = (c: Colony) => c.pressure >= 2
const heavy = 14

// One local brood per shoot. The clock is a game abstraction of eggs and
// larval feeding, independent of whether the adults are still present.
const feedingLarva = (c: Colony) => (c.broodDay ?? 0) >= 4
function brood(c: Colony, mild: boolean, low: number, age: number) {
  if (low <= 32 || age < 7) return {}
  if (!c.broodDay) return mild && c.beetles && c.aphids >= 6 ? { broodDay: 1 } : {}
  if (c.broodDay >= 11 || (feedingLarva(c) && !c.aphids)) return {}
  return { broodDay: c.broodDay + 1 }
}

export function shootReading(g: Garden, p: Placed): ScoutReading | undefined {
  if (!g.ecology || !host(p)) return
  const c = p.colony ?? empty
  return {
    aphids: c.aphids,
    beetles: c.beetles,
    curled: curled(c),
    ...(feedingLarva(c) ? { larvae: 1 } : {}),
  }
}

export function handPickIssue(g: Garden, b: Bed, p: Placed) {
  if (!shootReading(g, p)?.aphids) return 'There are no live aphids to pick off this shoot.'
  if (b.mesh) return 'Remove the insect mesh to reach this shoot.'
  if (b.treatment?.day === g.day) return 'This plot was treated today. Check the shoot on a later visit.'
  return ''
}

export function pickAphids(g: Garden, b: Bed, p: Placed, count: number) {
  const issue = handPickIssue(g, b, p)
  if (issue) throw Error(issue)
  const c = p.colony!
  if (!Number.isInteger(count) || count < 1 || count > c.aphids)
    throw Error('Choose only the aphids on this shoot.')
  // Keep the prior reading and accumulated feeding pressure intact. Curl
  // can linger until the next days of growth, even on a now-empty shoot.
  p.colony = { ...c, aphids: c.aphids - count }
}

export function feedingDelay(p: Placed, living = false) {
  // A sustained outbreak delays some growth days, never every day.
  const c = p.colony
  return !!c && c.aphids >= heavy && c.pressure >= (living ? 2 : 3) && c.pressure % (living ? 2 : 3) === 0
}

function broadAge(g: Garden, b: Bed) {
  return b.treatment?.item === 'pyrethroid' ? g.day - b.treatment.day : Infinity
}

export function treatColonies(b: Bed, item: Control, targets: string[]) {
  // Replace values rather than mutating a colony shared with a previous save.
  for (const p of b.plants!) {
    const c = p.colony
    if (!c) continue
    const hit = targets.includes(p.id)
    if (!hit && item === 'soap') continue
    const aphids = hit ? Math.floor(c.aphids / (item === 'soap' ? 3 : 8)) : c.aphids
    const beetles = item === 'soap' ? Math.max(0, c.beetles - 1) : 0
    p.colony = { aphids, beetles, pressure: c.pressure }
  }
}

// First let yesterday's crop grow (or be removed). Resolve all surviving
// shoots together so a new arrival cannot cascade along a row in one night.
export function advanceColonies(g: Garden, record?: RecordEvent) {
  const day = g.day - 1
  const { high, low, rain } = weather(g, day)
  const flying = high >= 55 && high <= 93 && rain < 10
  const mild = high >= 58 && high <= 86 && low > 32
  const refuge =
    g.longevity &&
    g.beds.some((b) => !b.mesh && broadAge(g, b) >= 7 && b.plants?.some((p) => openHeads(p) > 0))
  for (const b of g.beds) {
    const hosts = b.plants!.filter(host)
    const open = !b.mesh && flying
    const age = broadAge(g, b)
    const lush = b.nutrition!.available > highSupply.n
    const next = hosts.map((p): Colony => {
      const c = p.colony ?? empty
      // A mild flight day can bring colonists even to a previously clear
      // plot. The same position and weather give matched trial exposures.
      const key =
        day * 100000 + (g.region === 'orlando' ? 50000 : 0) + p.xIn * 500 + p.yIn * 4 + (p.seedIndex ?? 1)
      const incoming = open && age > 2 && sample(key) < 0.24 ? 3 : 0
      const nearby = hosts.some(
        (q) =>
          q !== p && (q.colony?.aphids ?? 0) >= heavy && Math.hypot(p.xIn - q.xIn, p.yIn - q.yIn) <= 6,
      )
      const spread = nearby && mild && age > 2 ? 1 : 0
      const born = mild
        ? Math.ceil(c.aphids * (lush ? 0.45 : 0.3))
        : high >= 50 && high < 93 && low > 32
          ? Math.floor(c.aphids / 7)
          : 0
      const losses = low <= 32 || high >= 93 || rain >= 16 ? Math.ceil(c.aphids / 4) : 0
      // Adults track available prey with a lag. Mesh blocks immigration
      // but leaves residents feeding. Loss of prey draws beetles away.
      // Predators find some colonies late. Accessible flowers make arrivals
      // more likely. Use the same draw for matched treated/untreated runs.
      const located = !g.longevity || stream(g.worldId + '|beetle|' + key) < (refuge ? 0.61 : 0.34)
      const arrival = open && age >= 7 && c.aphids >= 6 && located ? 1 : 0
      const departure = c.aphids < 3 || low <= 32 ? 1 : 0
      const beetles = Math.min(3, Math.max(0, c.beetles - departure + arrival))
      const eaten = c.beetles * (g.longevity ? 9 : 7) + (feedingLarva(c) && low > 32 ? 5 : 0)
      const aphids = Math.min(40, Math.max(0, c.aphids + born - eaten - losses) + incoming + spread)
      const pressure = aphids >= heavy ? c.pressure + 1 : Math.max(0, Math.min(c.pressure, 4) - 1)
      return { aphids, beetles, pressure, ...(g.stewardship ? brood(c, mild, low, age) : {}) }
    })
    hosts.forEach((p, i) => {
      p.colony = next[i]
      if (g.longevity && p.stage !== 'ready' && p.colony.pressure >= 2) {
        p.feedingDamage = (p.feedingDamage ?? 0) + 1
        if (p.feedingDamage === 5 && !p.quality?.includes('small')) {
          p.quality = p.quality === 'woody' ? 'small and woody' : 'small'
          record?.(
            'conditions',
            'Plot ' + (g.beds.indexOf(b) + 1) + ' · Repeated aphid feeding restricted root growth.',
            { bedId: b.id, plantingId: p.id, lotId: p.lotId, productId: p.productId },
          )
        }
      }
    })
    for (const p of b.plants!) if (p.colony && !host(p)) delete p.colony
  }
}

export function sighting({ aphids, beetles, curled, larvae }: ScoutReading) {
  return `${aphids} aphid${aphids === 1 ? '' : 's'} · ${beetles} lady beetle${beetles === 1 ? '' : 's'}${larvae ? ' · 1 lady beetle larva' : ''}${curled ? ' · Curled leaves' : ''}.`
}

export function recheck(g: Garden, b: Bed, p: Placed, reading: ScoutReading, previous?: JournalEntry) {
  const last = previous?.scout
  const trend = last && previous ? `Last check · ${dateLabel(previous.day)} · ${sighting(last)} ` : ''
  const treated = b.treatment?.day === g.day && b.treatment.targets.includes(p.id)
  if (treated) return 'After treatment · Today’s log keeps the earlier count. Check again tomorrow.'
  if (b.mesh) return trend + 'Mesh blocks new arrivals. Insects already inside can remain.'
  if (broadAge(g, b) < 7) return trend + 'Broad spray is still keeping lady beetles away.'
  if (reading.curled) return trend + 'Watch the new leaves. Heavy feeding can slow growth.'
  if (reading.larvae)
    return trend + 'The dark, orange-spotted larva also eats aphids. Contact sprays can remove it.'
  if (reading.beetles && !reading.aphids) return trend + 'Beetles can move on when food runs out.'
  if (reading.beetles) return trend + 'Watch whether the aphids decline while beetles are here.'
  if (reading.aphids) return trend + 'Look for lady beetles when you check again.'
  return trend.trim()
}
