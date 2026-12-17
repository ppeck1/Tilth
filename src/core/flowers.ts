import type { Bed, Placed, FlowerHead, ZinniaColor, Garden, Command } from './types.ts'
import type { RecordEvent } from './journal.ts'
import { isZinnia, findPlant, plantLabel } from './placement.ts'
import { weather } from './weather.ts'
import { nutrientPools } from './nutrients.ts'
import { developmentalStage, stageName } from './development.ts'
import { checkStroke } from './stroke.ts'

// A fictional open-pollinated mix. Stable within one planting. Offspring are
// a new draw of the palette, without implying known genetics or germination.
export const colors = ['coral', 'gold', 'pink'] as const
export function zinniaColor(p: Placed): ZinniaColor {
  const key = p.plantedDay + Math.floor(p.xIn / 12) + Math.floor(p.yIn / 12) * 2 + (p.seedIndex ?? 1)
  return colors[key % colors.length]
}
const fresh = (id: number): FlowerHead => ({ id, stage: 'bud', tagged: false, days: 0 })
export const REBLOOM_DAYS = 100
export const openHeads = (p: Placed) => p.heads?.filter((h) => h.stage === 'open').length ?? 0
export const canDeadhead = (h: FlowerHead) => h.stage === 'faded' && !h.tagged && !h.bagged
export const deadheadCount = (p: Placed) => p.heads?.filter(canDeadhead).length ?? 0
export function zinniaStatus(p: Placed) {
  if (!p.heads) return p.stage === 'sown' ? 'Waiting to emerge' : stageName(p)
  const count = (stage: FlowerHead['stage']) => p.heads!.filter((h) => h.stage === stage).length
  const dry = count('dry'),
    open = openHeads(p),
    faded = count('faded'),
    buds = count('bud')
  return (
    [
      open && open + ' open',
      faded && faded + ' faded',
      dry && dry + ' dry',
      buds && buds + (buds === 1 ? ' bud' : ' buds'),
    ]
      .filter(Boolean)
      .join(' · ') || 'Stems resting'
  )
}
const refs = (b: Bed, p: Placed) => ({
  bedId: b.id,
  plantingId: p.id,
  lotId: p.lotId,
  productId: p.productId,
})
const title = (g: Garden, b: Bed, p: Placed) => `Plot ${g.beds.indexOf(b) + 1} · Zinnia ${plantLabel(p)}`
const colorName = (p: Placed) => zinniaColor(p)[0].toUpperCase() + zinniaColor(p).slice(1)

// Each replaced head gets a fresh, plant-local number. A saved lot refers
// to the old (parentId,headId) pair even after its stem produces a new bud.
function removeHead(b: Bed, p: Placed, h: FlowerHead, removal: NonNullable<FlowerHead['removal']>) {
  for (const [ledger, key] of nutrientPools(b)) {
    const held = p[key] ?? 0
    const amount = Math.min(held, key === 'heldP' ? 0.25 : 0.5)
    ledger.exported += amount
    p[key] = held - amount
  }
  h.stage = 'removed'
  h.removal = removal
  h.days = 0
  h.tagged = false
  delete h.bagged
}
type Action = Extract<Command, { type: 'flower' | 'deadhead' }>
export function tendFlowers(g: Garden, c: Action, record: RecordEvent) {
  const b = g.beds.find((x) => x.id === c.bedId)
  if (!g.flowers || !b) throw Error('Choose a plot with zinnias.')
  const p = findPlant(b, c.plantingId)
  if (!isZinnia(p) || !p.heads) throw Error('Choose a zinnia with flower heads.')
  const base = title(g, b, p)
  if (c.type === 'deadhead') {
    let heads = p.heads.filter(canDeadhead)
    // Only legacy bulk receipts omit the selected IDs. An empty stroke
    // cannot implicitly turn into an instruction to clear every head.
    const selected = c.headIds
    if (Object.hasOwn(c, 'headIds')) {
      checkStroke(
        selected!,
        heads.map((h) => h.id),
        'Choose faded heads without ribbons or bags.',
      )
      heads = heads.filter((h) => selected!.includes(h.id))
    }
    if (!heads.length) throw Error('No unprotected faded heads to remove.')
    for (const h of heads) removeHead(b, p, h, 'deadhead')
    record(
      'deadhead',
      base +
        ' · Deadheaded ' +
        heads.map((h) => '#' + h.id).join(', ') +
        (selected || p.heads.some((h) => h.bagged)
          ? '. Other heads stayed on the plant.'
          : '. Tagged heads stayed on the plant.'),
      refs(b, p),
    )
    return
  }
  const h = p.heads.find((x) => x.id === c.headId)
  if (!h || h.stage === 'removed') throw Error('That head is no longer available.')
  const destructive = c.care === 'cut' || c.care === 'deadhead'
  const protectedHead = h.tagged || h.bagged
  if (c.override !== undefined && (!destructive || !protectedHead || c.override !== true))
    throw Error('Unexpected head override.')
  if (destructive && protectedHead && !c.override)
    throw Error('Confirm removal of this protected head first.')
  const key = { ...refs(b, p), headId: h.id }
  const log = (text: string) => record('flower', base + ' · Head ' + h.id + ' · ' + text, key)
  switch (c.care) {
    case 'bag': {
      if (h.stage !== 'faded' || h.bagged) throw Error('Choose a faded head without a bag.')
      const count = g.stock!.seedBag ?? 0
      if (count < 1) throw Error('Order a seed-catching bag from the hardware store first.')
      g.stock!.seedBag = count - 1
      h.bagged = true
      log('Fitted a bag to catch loose seeds as this head dries.')
      return
    }
    case 'tag':
    case 'untag':
      if (h.stage === 'bud' || h.tagged === (c.care === 'tag'))
        throw Error('Choose an open or older head with a different ribbon state.')
      h.tagged = !h.tagged
      log(h.tagged ? 'Tagged for seed.' : 'Removed the seed ribbon.')
      return
    case 'cut':
      if (h.stage !== 'open') throw Error('Cut only an open flower for the vase.')
      removeHead(b, p, h, 'cut')
      record(
        'flower',
        base + ' · Head ' + h.id + ' · Cut a ' + zinniaColor(p) + ' bloom for the house vase.',
        { ...key, color: zinniaColor(p) },
      )
      return
    case 'deadhead':
      if (h.stage !== 'faded') throw Error('Wait for this flower to fade.')
      removeHead(b, p, h, 'deadhead')
      log('Deadheaded. This stem may bud again.')
      return
    case 'collect': {
      if (h.stage !== 'dry') throw Error('Wait for the seed head to dry on the plant.')
      // The game retains three of four seeds from an uncovered head.
      // Bags only catch loose seeds. They never change visits or viability.
      const potential = h.visited ? 8 : 4
      const remaining = h.bagged ? potential : (potential * 3) / 4
      const caught = h.bagged ? potential / 4 : 0
      const label = `${colorName(p)} · Head ${h.id} · Plot ${g.beds.indexOf(b) + 1}`
      g.lots.push({
        id: c.id,
        source: 'saved',
        parentId: p.id,
        headId: h.id,
        label,
        productId: p.productId,
        receivedDay: g.day,
        remaining,
      })
      removeHead(b, p, h, 'collect')
      log(
        `Saved ${remaining} seeds in the shed.${caught ? ' The bag caught ' + caught + ' loose seed' + (caught === 1 ? '' : 's') + '.' : ''} Germination and color may vary.`,
      )
      return
    }
    default:
      throw Error('Choose a flower action.')
  }
}

// Head ages count suitable mornings. These timings and the six stem slots
// are gameplay choices. The reserve window and nutrient cost limit repeats.
export function advanceFlowers(g: Garden, visits: Set<string>, record: RecordEvent) {
  const { low, rain } = weather(g, g.day - 1)
  for (const b of g.beds) {
    const plants = b
      .plants!.filter(isZinnia)
      .sort((p, q) => p.yIn - q.yIn || p.xIn - q.xIn || (p.seedIndex ?? 1) - (q.seedIndex ?? 1))
    for (let i = 0; i < plants.length; i++) {
      const p = plants[(i + g.day) % plants.length]
      const log = (text: string, h?: FlowerHead, milestone?: 'bloom' | 'seedReady') =>
        record('flowerStage', title(g, b, p) + ' · ' + (h ? 'Head ' + h.id + ' · ' : '') + text, {
          ...refs(b, p),
          ...(h ? { headId: h.id } : {}),
          ...(milestone ? { milestone } : {}),
        })
      if (!p.heads && developmentalStage(p) === 'buds') {
        p.heads = Array.from({ length: 6 }, (_, index) => fresh(index + 1))
      }
      if (!p.heads || p.stage !== 'ready') continue
      // Count bees only on heads that were open during the previous day.
      for (const h of p.heads) if (h.stage === 'open' && visits.has(p.id)) h.visited = true
      if (low < 45 || p.stressed || p.wetStress) continue
      for (const h of p.heads) {
        if (h.stage === 'dry' || (h.stage === 'removed' && h.removal === 'collect')) continue
        h.days++
        if (h.stage === 'bud' && h.days >= (h.id <= 6 ? h.id : 8)) {
          h.stage = 'open'
          h.days = 0
          log(colorName(p) + ' flower opened.', h, 'bloom')
        } else if (h.stage === 'open' && h.days >= 9) {
          h.stage = 'faded'
          h.days = 0
          log(h.tagged ? 'Faded. Ribbon kept for seed.' : 'Faded. Deadhead or leave for seed.', h)
        } else if (h.stage === 'faded' && h.days >= 21 && !rain) {
          h.stage = 'dry'
          h.days = 0
          log('Dry seed head ready to collect.', h, 'seedReady')
        }
      }
      // Only cut and deadheaded stems can branch. One opportunity per
      // three days. Each new bud has to draw all three nutrients together.
      if (g.day - p.readyDay! >= REBLOOM_DAYS || (g.day - p.readyDay!) % 3 !== 0) continue
      const next = p.heads.findIndex(
        (h) => h.stage === 'removed' && h.removal !== 'collect' && h.days >= 7,
      )
      const pools = nutrientPools(b)
      if (next < 0 || pools.some(([ledger]) => ledger.available < 1)) continue
      for (const [ledger, key] of pools) {
        ledger.available--
        p[key] = (p[key] ?? 0) + 1
      }
      const old = p.heads[next].id
      const bud = fresh(1 + Math.max(...p.heads.map((h) => h.id)))
      p.heads[next] = bud
      log(`A new bud follows head ${old}.`, bud)
    }
  }
}
export function vaseFlowers(g: Garden) {
  return g.journal.filter((e) => e.type === 'flower' && e.color && g.day - e.day < 7)
}
