import { writeFileSync } from 'node:fs'
// Preserve the nine v0.13 Columbus schedules and record matched harvest dates.
import { output, write } from './io.mjs'
import { totals, checkPools } from './checks.mjs'
import assert from 'node:assert/strict'
import { createGarden, applyCommand, spent, weather, offers, foodPicks } from '../../src/core/index.ts'
import { calendar, gardenYear } from '../../src/core/calendar.ts'
import { encodeGarden, decodeGarden } from '../../src/storage/codec.ts'
import { advanceLimit } from '../../src/core/advance.ts'
import { groundCover } from '../../src/core/weeds.ts'
import { cellWater } from '../../src/core/hydrology.ts'
import { thinnable } from '../../src/core/placement.ts'

const RAD = 'cherry-belle-seed',
  ROMA = 'italian-roma-bush-start'
const iso = (g) => calendar(g.day).toISOString().slice(0, 10)
const dayDate = (day) => calendar(day).toISOString().slice(5, 10)
const countBy = (list, key) =>
  list.reduce((o, k) => {
    const v = key(k)
    o[v] = (o[v] ?? 0) + 1
    return o
  }, {})
export async function run(pairs, auto = false, logPeriod = 7, brushPeriod = logPeriod) {
  let g = createGarden({
    name: 'Active household',
    worldId: 'manual.household',
    region: 'columbus',
    soil: 'loam',
    layout: 'plots',
    seedbeds: true,
    seasonal: true,
    living: true,
    memory: true,
    ecology: true,
    flowers: true,
    lifelike: true,
    longevity: true,
    stewardship: true,
    resilient: true,
  })
  assert.equal(g.longevity, true)
  const harvestDates = {},
    quality = {}
  let unsold = 0
  let minCoins = g.coins,
    activeDays = 0,
    missed = [],
    snapshots = [],
    payment = 0,
    spentCoins = 0
  function act(c, id = 'action.' + g.revision) {
    const prior = g
    g = applyCommand(g, { ...c, id })
    assert.notEqual(g, prior)
    if (c.type === 'sell') payment += g.coins - prior.coins
    if (prior.coins > g.coins) spentCoins += prior.coins - g.coins
    minCoins = Math.min(minCoins, g.coins)
    return id
  }
  function setup() {
    act({ type: 'purchase', item: 'meter' })
    for (let i = 0; i < 2 * pairs; i++) {
      const bedId = 'bed.' + i
      act(
        { type: 'build', kind: 'native', x: 4 * (i % 3), y: 2 * Math.floor(i / 3), rotated: false },
        bedId,
      )
      if (auto) act({ type: 'routine', bedId, routine: { mode: 'assisted' } })
    }
  }
  const orders = new Map()
  for (let y = 2026; y <= 2028; y++) {
    for (let pair = 0; pair < pairs; pair++) {
      for (const [m, d] of [
        [4, 5],
        [5, 17],
        [9, 1],
        [5, 28],
      ]) {
        const tomato = d === 28
        const date = new Date(Date.UTC(y, m - 1, d + pair - 1)).toISOString().slice(0, 10)
        const job = {
          bedId: 'bed.' + (2 * pair + Number(tomato)),
          productId: tomato ? ROMA : RAD,
          quantity: tomato ? 4 : 2,
        }
        orders.set(date, job)
      }
    }
  }
  let delivery = null
  function clear(b, p) {
    act({ type: 'clear', bedId: b.id, plantingId: p.id, roots: 'cut', tops: 'leave' })
  }
  function day() {
    const date = iso(g)
    const thisBed = (bid) => g.beds.find((b) => b.id === bid)
    if (delivery) {
      const { bedId, productId, lotId } = delivery
      const b = thisBed(bedId),
        tomato = productId === ROMA
      for (const p of b.plants) {
        missed.push([date, b.id, p.productId, p.progress, p.lastReason])
        clear(b, p)
      }
      if (!b.nutrition.compost) act({ type: 'soil', bedId, care: 'compost' })
      if (!b.mulch) act({ type: 'soil', bedId, care: 'mulch' })
      for (let i = 0; i < (tomato ? 4 : 12); i++) {
        const spot = tomato
          ? { xIn: 12 + 24 * i, yIn: 24, depthIn: 1 }
          : { xIn: 6 + 6 * i, yIn: 18, depthIn: 0.5 }
        act(
          { type: 'plant', bedId, lotId, spot, count: tomato ? 1 : 2, when: 'morning' },
          lotId + '.' + i,
        )
      }
      delivery = null
    }
    const job = orders.get(date)
    if (job) {
      const { productId, quantity } = job
      delivery = { ...job, lotId: act({ type: 'order', productId, quantity }, 'order.' + date) }
    }
    if (g.beds.some((b) => b.plants.length)) activeDays++
    for (const { id: bedId } of g.beds) {
      const bed = () => thisBed(bedId)
      if (!bed().plants.length) continue
      const groups = new Set()
      for (const p of bed().plants) {
        if (p.productId === RAD && p.stage !== 'sown' && !groups.has(p.holeId)) {
          groups.add(p.holeId)
          const unwanted = thinnable(bed(), p)
            .sort((a, b) => b.progress - a.progress)
            .slice(1)
          if (unwanted.length) act({ type: 'snip', bedId, plantingIds: unwanted.map((q) => q.id) })
        }
      }
      if (g.day % logPeriod === 0) {
        act({ type: 'logPlot', bedId })
        if (g.day % brushPeriod === 0)
          for (const p of bed().plants)
            if (p.colony?.aphids >= 6)
              act({ type: 'handPick', bedId, plantingId: p.id, count: p.colony.aphids })
      }
      for (const p of bed().plants) {
        if (p.stage === 'ready' && !p.seedStage && !spent(p)) {
          const stockId = act({ type: 'harvest', bedId, plantingId: p.id })
          if (p.productId === RAD) {
            harvestDates[p.id] = g.day
            const grade = p.quality ?? 'normal'
            quality[grade] = (quality[grade] ?? 0) + 1
          }
          if (offers(g).some((o) => o.stockId === stockId && o.source === 'harvest'))
            act({ type: 'sell', source: 'harvest', stockId, quantity: 1 })
          else unsold++
        }
        const now = bed().plants.find((q) => q.id === p.id)
        if (now && spent(now)) clear(bed(), now)
      }
      if (date.slice(5) === '11-01')
        for (const p of bed().plants) {
          missed.push([date, bedId, p.productId, p.progress, p.lastReason])
          clear(bed(), p)
        }
      if (!bed().plants.length) continue
      if (groundCover(bed()) !== 'bare') act({ type: 'weed', bedId })
      if (!auto) {
        const rain = weather(g, g.day).rain,
          tomato = bed().plants[0].productId === ROMA
        const doses = Array.from({ length: 32 }, (_, idx) => {
          // Full width on tomatoes, planted row on radishes. The meter was bought on day 1.
          if (!tomato && (idx < 8 || idx >= 16)) return 0
          if (tomato && (idx < 8 || idx >= 24)) return 0
          const c = cellWater(g, bed(), idx)
          return c.total + rain < 5 || c.surface + rain < 2 ? 6 : 0
        })
        if (doses.some(Boolean)) act({ type: 'pour', bedId, source: 'tap', when: 'morning', doses })
      }
    }
    act({ type: 'endDay' })
    if (dayDate(g.day) === '03-20') {
      checkPools(g)
      snapshots.push({
        date: iso(g),
        actions: g.commands.length,
        coins: g.coins,
        advanceLimit: advanceLimit(g),
      })
    }
  }
  setup()
  while (iso(g) < '2029-03-20') day()
  assert.equal(g.day, 1097)
  assert.equal(foodPicks(g).filter((p) => !p.sold).length, unsold)
  const result = {
    mass: totals(g, unsold),
    beds: pairs * 2,
    auto,
    logPeriod,
    brushPeriod,
    today: iso(g),
    days: g.day - 1,
    activeDays,
    snapshots,
    used: g.commands.length,
    unsold,
    quality,
    harvestDates,
    advanceLimit: advanceLimit(g),
    coins: g.coins,
    minCoins,
    payment,
    spentCoins,
    actions: countBy(g.commands, (c) => c.type),
    harvest: countBy(
      g.journal.filter((e) => e.type === 'harvest'),
      (e) => gardenYear(e.day) + '-' + (e.productId === RAD ? 'radish' : 'romaPick'),
    ),
    heads: countBy(
      g.journal.filter(
        (e) => e.type === 'harvest' && e.productId === ROMA && e.text.includes('Fruit pick 1'),
      ),
      (e) => gardenYear(e.day),
    ),
    loss: countBy(
      g.journal.filter((e) => e.type === 'loss'),
      (e) => e.productId,
    ),
    unharvestedAtClear: missed.length,
    examples: missed.slice(0, 3),
    leftInBeds: g.beds.flatMap((b) => b.plants).length,
  }
  const losses = g.journal.filter((e) => e.type === 'loss')
  result.lossCauses = countBy(losses, (e) =>
    e.fieldLoss === 'exhaustion'
      ? 'exhaustion'
      : e.text.includes('waterlog')
        ? 'waterlogging'
        : e.text.includes('germination')
          ? 'no germination'
          : e.text.includes('Three dry')
            ? 'dry'
            : 'other',
  )
  result.bulkLoss = countBy(
    losses.filter((e) => e.text.includes('waterlog')),
    (e) => calendar(e.day).toISOString().slice(0, 10),
  )
  result.pours = {
    tally: g.commands.filter((c) => c.type === 'pour').length,
    mmSquares: g.commands
      .filter((c) => c.type === 'pour')
      .reduce((s, c) => s + c.doses.reduce((a, b) => a + b), 0),
  }
  result.aphidsRemoved = g.commands.filter((c) => c.type === 'handPick').reduce((s, c) => s + c.count, 0)
  const backup = await encodeGarden(g)
  const recovered = await decodeGarden(backup)
  assert.deepEqual(recovered, g)
  assert.equal(applyCommand(recovered, { type: 'endDay', id: 'attemptNextDay' }).day, 1098)
  result.saveBytes = Buffer.byteLength(backup)
  if (result.used > 5000)
    writeFileSync(
      output('active-' + result.beds + '-plots-' + logPeriod + '-' + brushPeriod + '.garden'),
      backup,
    )
  return result
}
export async function handsOn() {
  const rows = []
  for (const config of [
    [1, false],
    [2, false],
    [3, false],
    [4, false],
    [3, true],
    [3, false, 1],
    [3, false, 1, 7],
    [4, false, 1, 7],
    [3, false, 7, 10000],
  ]) {
    const r = await run(...config)
    rows.push(r)
    console.log('Hands-on run', rows.length, '/ 9', r.used, 'actions')
  }
  writeFileSync(output('activity.jsonl'), rows.map((r) => JSON.stringify(r)).join('\n') + '\n')
  const none = rows.at(-1)
  const timing = rows
    .filter((r) => r.beds === 6 && !r.auto && r.brushPeriod !== 10000 && r.brushPeriod === r.logPeriod)
    .map((r) => {
      const baseline = none.harvestDates,
        observed = r.harvestDates
      const common = Object.keys(observed).filter((id) => id in baseline)
      return {
        interval: r.brushPeriod,
        brushes: r.actions.handPick ?? 0,
        common: common.length,
        onlyUnbrushed: Object.keys(baseline).length - common.length,
        onlyBrushed: Object.keys(observed).length - common.length,
        daysEarlier: countBy(common, (k) => baseline[k] - observed[k]),
      }
    })
  write('aphids.json', timing)
  return rows
}
