// Paired schedules and IDs retained from the v0.13 trial at f40010b.
// No hidden changes to a world. All game state is reached by play commands.
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import {
  createGarden,
  applyCommand,
  advanceGarden,
  defaultStops,
  weather,
  dateInput,
  spent,
  groundCover,
  openHeads,
  canDeadhead,
  foodPicks,
  offers,
} from '../../src/core/index.ts'
import { encodeGarden, decodeGarden } from '../../src/storage/codec.ts'
import { clusterCounts } from '../../src/core/trusses.ts'
import { advanceLimit, shortageOptions } from '../../src/core/advance.ts'
import { output as path } from './io.mjs'
import { totals, checkPools } from './checks.mjs'
import { plantUpdate } from '../../src/ui/observations.ts'
import { poorGrowth } from '../../src/core/nutrients.ts'
const R = 'cherry-belle-seed',
  T = 'italian-roma-bush-start',
  Z = 'garden-zinnia-seed'
const idFor = (year, md) => 1 + (Date.parse(year + '-' + md) - Date.parse('2026-03-20')) / 86400000
const end = idFor(2029, '03-20')
const inc = (obj, key, amount = 1) => (obj[key] = (obj[key] ?? 0) + amount)
const npk = (b) => [b.nutrition.available, b.phosphorus.available, b.potassium.available]
const reason = (p) => (p?.lastReason?.includes('Check the soil') ? 'nutrient' : (p?.lastReason ?? 'none'))
export async function run(
  region,
  index,
  care,
  archive = false,
  orlandoRomaDate = '08-20',
  acknowledge = false,
) {
  let g = createGarden({
    worldId: 'tilth.trial.' + index,
    name: 'Three springs ' + region + ' ' + care + ' ' + index,
    region,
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
  let unsold = 0
  const oh = region === 'columbus'
  const bySight = care === 'leaves'
  const years = [],
    crops = [],
    plants = [],
    stops = [],
    consents = [],
    interventions = [],
    ledger = [],
    daily = []
  const byId = new Map()
  const get = (key) => g.beds.find((b) => b.id === key)
  const act = (c, id = 'work.' + g.revision) => {
    const before = g
    g = applyCommand(g, { ...c, id })
    assert.equal(g.revision, before.revision + 1)
    if (before.coins !== g.coins) ledger.push({ day: g.day, kind: c.type, delta: g.coins - before.coins })
    return id
  }
  const clear = (bedId, plantingId) =>
    act({ type: 'clear', bedId, plantingId, roots: 'cut', tops: 'leave' })
  const compost = (bedId, sign) => {
    interventions.push({
      day: g.day,
      bedId,
      ...(sign ? { sign } : { npk: npk(get(bedId)) }),
      stuck: get(bedId)
        .plants.filter((p) => reason(p) === 'nutrient')
        .map((p) => p.id),
    })
    act({ type: 'soil', care: 'compost', bedId })
  }
  for (let i = 0; i < 3; i++) {
    const bedId = ['roots', 'fruit', 'flowers'][i]
    act({ type: 'build', x: 4 * i, y: 0, rotated: false, kind: 'native' }, bedId)
    act({ type: 'routine', bedId, routine: { mode: 'assisted', when: 'morning' } })
    if (!bySight) act({ type: 'purchase', item: 'sensor' })
  }
  const events = new Map()
  function at(day, fn) {
    if (!events.has(day)) events.set(day, [])
    events.get(day).push(fn)
  }
  at(2, () => {
    if (!bySight)
      g.beds.forEach((b) => act({ type: 'equip', bedId: b.id, item: 'sensor', install: true }))
  })

  for (let year = 2026; year < 2029; year++) {
    const date = (md) => idFor(year, md)
    for (const [bedId, productId, md, count, depthIn, limit, holes] of [
      ['roots', R, oh ? '04-01' : '03-23', 2, 0.5, 60, 8],
      ['roots', R, oh ? '07-31' : '11-01', 2, 0.5, 60, 8],
      ['fruit', T, oh ? '05-25' : orlandoRomaDate, 1, 1, 150, 2],
      ['flowers', Z, oh ? '06-05' : '04-10', 1, 0.25, 120, 2],
    ]) {
      const start = date(md)
      // Keep the original seed lot, bud draws and plant IDs paired across
      // the optional Orlando date experiment. Actual dates stay in the cohort.
      const key = bedId + '.' + (productId === T && !oh ? date('08-20') : start)
      const cohort = {
        year,
        bedId,
        day: start,
        date: dateInput(start),
        holes,
        key,
        limit,
        productId,
        count,
        stuckVisits: 0,
        fromSaved: 0,
      }
      crops.push(cohort)
      at(start - 1, () => {
        const saved =
          productId === Z
            ? g.lots.filter((l) => l.productId === Z && l.source === 'saved' && l.remaining >= 2).at(-1)
            : null
        if (saved) cohort.lot = saved.id
        else
          cohort.lot = act(
            { type: 'order', productId, quantity: productId === Z ? 1 : 2 },
            'order.' + key,
          )
      })
      at(start, () => {
        const lotId = cohort.lot
        assert.equal(get(bedId).plants.filter((p) => !p.volunteer).length, 0)
        for (const p of get(bedId).plants) clear(bedId, p.id)
        if (groundCover(get(bedId)) !== 'bare') act({ type: 'weed', bedId })
        if (!get(bedId).mulch) act({ type: 'soil', care: 'mulch', bedId })
        cohort.npk = npk(get(bedId))
        if (g.lots.find((l) => l.id === lotId).source === 'saved') cohort.fromSaved = holes
        for (let h = 0; h < holes; h++) {
          const xIn = bedId === 'roots' ? 12 + h * 9 : 24 + h * 40
          const id = act(
            { type: 'plant', lotId, bedId, spot: { xIn, yIn: 24, depthIn }, count, when: 'morning' },
            'plant.' + key + '.' + h,
          )
          for (const p of get(bedId).plants.filter((p) => p.id === id || p.holeId === id)) {
            const item = {
              key,
              year,
              id: p.id,
              hole: h,
              bedId,
              start,
              everStuck: false,
              picks: [],
              fruits: 0,
            }
            plants.push(item)
            byId.set(p.id, item)
          }
        }
        act({ type: 'logPlot', bedId })
      })
      at(start + limit, () => {
        cohort.finalNpk = npk(get(bedId))
      })
    }
  }
  const plans = [
    ...new Set([...events.keys(), ...Array.from({ length: 4 }, (_, i) => idFor(2026 + i, '03-20'))]),
  ].sort((a, b) => a - b)
  let start = 1,
    priorActions = 0,
    priorMoney = 250
  while (g.day < end) {
    const today = g.day
    if (events.has(today)) for (const fn of events.get(today)) fn()
    for (const b of g.beds) {
      const bedId = b.id
      if (!b.plants.length) continue
      if (groundCover(b) !== 'bare') act({ type: 'weed', bedId })
      for (const p of b.plants.filter((p) => p.volunteer)) clear(bedId, p.id)
      const groups = new Map()
      for (const p of get(bedId).plants) {
        const item = byId.get(p.id)
        const crop = crops.find((c) => c.key === item.key)
        if (reason(p) === 'nutrient') {
          item.everStuck = true
          item.stuckSince ??= today
          item.lastStuck = today
          item.stuckNpk ??= npk(b)
          crop.stuckVisits++
        }
        if (bedId === 'roots' && p.stage !== 'sown') {
          const group = groups.get(p.holeId) ?? []
          group.push(p)
          groups.set(p.holeId, group)
        }
      }
      for (const group of groups.values()) {
        if (group.length < 2) continue
        const remove = group.sort((a, b) => b.progress - a.progress).slice(1)
        act({ type: 'snip', bedId, plantingIds: remove.map((p) => p.id) })
        for (const p of remove) byId.get(p.id).exit = 'thinned'
      }
      // Only the player-facing plant update, plus the availability of the
      // compost action. Ledger snapshots elsewhere never drive this branch.
      if (
        bySight &&
        get(bedId).plants.some((p) => plantUpdate(g, p) === poorGrowth) &&
        !get(bedId).nutrition.compost
      )
        compost(bedId, poorGrowth)
      if (
        care === 'rescue' &&
        get(bedId).plants.length &&
        b.sensor &&
        !b.nutrition.compost &&
        Math.min(...npk(b)) === 0
      )
        compost(bedId)
      for (const p of get(bedId).plants) {
        const item = byId.get(p.id)
        const crop = crops.find((c) => c.key === item.key)
        const plantingId = p.id
        const refs = { bedId, plantingId }
        if (bedId === 'flowers') {
          if (openHeads(p)) item.bloomDay ??= today
          if (p.heads) {
            const h = p.heads[0]
            if (h.stage === 'open' && !h.tagged)
              act({ type: 'flower', ...refs, headId: h.id, care: 'tag' })
            if (h.stage === 'dry') {
              const lotId = act(
                { type: 'flower', ...refs, headId: h.id, care: 'collect' },
                'save.' + p.id,
              )
              item.saved = g.lots.find((l) => l.id === lotId).remaining
              act({ type: 'storeSeeds', lotId })
            }
            const faded = p.heads.filter((x) => x.id !== 1 && canDeadhead(x))
            if (faded.length) act({ type: 'deadhead', ...refs, headIds: faded.map((x) => x.id) })
          }
        } else if (p.stage === 'ready' && !p.seedStage && !spent(p)) {
          item.picks.push(today)
          item.quality = p.quality ?? 'normal'
          if (bedId === 'roots') {
            item.peakLimitation = p.peakLimitation ?? 0
            item.missingAtPick = p.gaps ?? [0, 0, 0]
          }
          item.fruits += bedId === 'fruit' ? clusterCounts(p)[p.picks] : 0
          item.progress = p.progress
          const stockId = act({ type: 'harvest', ...refs })
          const e = g.journal.at(-1)
          assert.equal(e.commandId, stockId)
          item.grams = (item.grams ?? 0) + e.harvestGrams
          item.usable = (item.usable ?? 0) + e.usableGrams
          const offer = offers(g).find((o) => o.stockId === stockId && o.source === 'harvest')
          if (offer) {
            act({ type: 'sell', source: 'harvest', stockId, quantity: 1 })
            item.payment = (item.payment ?? 0) + offer.price
          } else unsold++
          if (bedId === 'roots') {
            item.exit = 'harvest'
            continue
          }
        }
        const current = get(bedId).plants.find((q) => q.id === p.id)
        if (spent(current) || today >= item.start + crop.limit) {
          item.exit = spent(current)
            ? item.picks.length
              ? 'harvest'
              : 'no-set'
            : item.bloomDay
              ? 'finished'
              : 'deadline'
          item.exitDay = today
          item.progress = current.progress
          item.lastReason = reason(current)
          clear(bedId, p.id)
        }
      }
    }
    // All requested moves go through the normal reminder checks. When a stop
    // has returned to this same morning, acknowledge the risk via Tomorrow.
    const gap = plans.find((d) => d > today) - today
    const request = Math.min(7, gap)
    const options = acknowledge && request > 1 ? shortageOptions(g) : []
    const next = advanceGarden(
      g,
      request,
      defaultStops,
      (d) => 'night.' + d,
      options.map((o) => o.bedId),
    )
    let tomorrow = next.garden
    if (options.length)
      consents.push({
        day: today,
        date: dateInput(today),
        options,
        request,
        days: tomorrow.day - today,
        stopped: next.reason?.kind,
      })
    if (next.reason) {
      const info = next.reason
      stops.push({
        day: today,
        date: dateInput(today),
        returned: dateInput(tomorrow.day),
        request,
        days: tomorrow.day - today,
        kind: info.kind,
        cause: info.cause,
        groupCount: info.count,
        also: info.also,
        label: info.label,
        bedId: info.bedId,
        plant: info.plantingId,
      })
    }
    if (tomorrow.day === today) tomorrow = advanceGarden(g, 1, defaultStops, (d) => 'night.' + d).garden
    assert.ok(tomorrow.day > today && tomorrow.day <= today + request)
    for (const e of tomorrow.journal.slice(g.journal.length)) {
      if (e.type === 'allowance') ledger.push({ day: e.day, kind: e.type, delta: 30 })
      const p = byId.get(e.plantingId)
      if (!p) continue
      if (e.type === 'growth' && e.text.includes('fruit set')) p.set = e.text
      if (e.milestone === 'emergence') p.emerged = e.day
      if (e.milestone === 'establishment') p.established = e.day
      if (e.type === 'loss') {
        p.exit = 'loss'
        p.loss = e.text
        p.fieldLoss = e.fieldLoss
        p.exitDay = e.day
      }
    }
    daily.push({
      day: today,
      date: dateInput(today),
      advanced: tomorrow.day - today,
      actions: tomorrow.revision,
      coins: tomorrow.coins,
    })
    g = tomorrow
    if (dateInput(g.day).endsWith('03-20')) {
      checkPools(g)
      const year = +dateInput(start).slice(0, 4)
      const wet = Array.from({ length: g.day - start }, (_, j) => weather(g, j + start))
      const period = stops.filter((s) => s.day >= start)
      const yr = {
        year,
        days: g.day - start,
        visits: daily.filter((s) => s.day >= start).length,
        stops: period.length,
        zero: period.filter((s) => !s.days).length,
        actions: g.revision - priorActions,
        coins: g.coins,
        net: g.coins - priorMoney,
        rain: wet.reduce((a, b) => a + b.rain, 0),
        wet: wet.filter((w) => w.rain > 0).length,
        freezes: wet.filter((w) => w.low <= 32).length,
        heat: wet.filter((w) => w.high > 95).length,
        npk: g.beds.map(npk),
        reserves: g.beds.map((b) =>
          [b.nutrition, b.phosphorus, b.potassium].map((pool) => pool.reserve ?? 0),
        ),
        assisted: g.journal.filter(
          (e) => e.type === 'water' && e.automatic && e.day >= start && e.day < g.day,
        ).length,
      }
      if (archive || year === 2028) {
        const save = await encodeGarden(g)
        yr.bytes = Buffer.byteLength(save)
        const restored = await decodeGarden(save)
        assert.deepEqual(restored, g)
        if (archive) writeFileSync(path(region + '-' + care + '-after-' + year + '.garden'), save)
        g = restored
      }
      years.push(yr)
      start = g.day
      priorActions = g.revision
      priorMoney = g.coins
    }
  }
  assert.equal(g.day, 1097)
  assert.deepEqual(
    years.map((y) => [y.year, y.days]),
    [
      [2026, 365],
      [2027, 366],
      [2028, 365],
    ],
  )
  assert.equal(g.commands.filter((c) => c.type === 'endDay').length, 1096)
  assert.equal(foodPicks(g).filter((p) => !p.sold).length, unsold)
  assert.equal(
    ledger.reduce((sum, row) => sum + row.delta, 250),
    g.coins,
  )
  assert.equal(years.length, 3)
  assert.ok(plants.every((p) => p.exit))
  for (const s of stops.filter((s) => !s.days)) s.loss = plants.find((p) => p.id === s.plant)?.loss
  const counts = {}
  for (const c of g.commands) inc(counts, c.type)
  const data = {
    mass: totals(g, unsold),
    region,
    index,
    care,
    years,
    crops,
    plants,
    stops,
    consents,
    interventions,
    ledger,
    counts,
    used: g.revision,
    advanceLimit: advanceLimit(g),
    unsold,
  }
  if (archive) writeFileSync(path(region + '-' + care + '-visits.json'), JSON.stringify(daily, null, 1))
  return data
}
export async function paired() {
  const n = 12
  const results = []
  for (let i = 0; i < n; i++) {
    for (const region of ['columbus', 'orlando'])
      for (const care of ['no-feed', 'rescue']) {
        const result = await run(region, i, care, i === 0)
        results.push(result)
      }
    console.log('Paired runs', results.length, '/ 48')
  }
  writeFileSync(path('runs.json'), JSON.stringify(results))
  return results
}
