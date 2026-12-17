// Focused single-garden cases. Deliberate long absences use explicit End Day.
import assert from 'node:assert/strict'
import {
  createGarden,
  defaultStops,
  applyCommand,
  advanceGarden,
  validateGarden,
  dateInput,
  weather,
  spent,
  offers,
  trayStatus,
  shootReading,
} from '../../src/core/index.ts'
import { attentionLimit } from '../../src/core/advance.ts'
import { decodeGarden } from '../../src/storage/codec.ts'
import { original, write } from './io.mjs'
const bedId = 'patch'
const action = (g, c, id = 'a' + g.revision) => applyCommand(g, { ...c, id })
function base(worldId = 'audit', region = 'orlando', assisted = true) {
  let g = createGarden({
    worldId,
    name: 'Audit',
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
  g = action(g, { type: 'build', kind: 'native', x: 0, y: 0, rotated: false }, bedId)
  if (assisted) g = action(g, { type: 'routine', bedId, routine: { mode: 'assisted' } })
  return g
}
const travel = (g, n = 365, opts = defaultStops) => advanceGarden(g, n, opts, (d) => 'day' + d)
function rad(g, depthIn = 0.5, n = 1) {
  const lotId = 'seeds' + g.day
  g = action(g, { type: 'claimSeeds' }, lotId)
  for (let i = 0; i < n; i++)
    g = action(g, { type: 'plant', bedId, lotId, spot: { xIn: 5 + i * 6, yIn: 12, depthIn } }, 's' + i)
  return g
}
const today = (g) => dateInput(g.day)
const p = (g) => g.beds[0].plants[0]

function fast(g, days) {
  for (let i = 0; i < days; i++) g = action(g, { type: 'endDay' }, 'day' + g.day)
  return g
}
function tomato(g) {
  g = action(g, { type: 'order', productId: 'italian-roma-bush-start', quantity: 1 }, 'roma')
  g = fast(g, 1)
  g = action(g, { type: 'plant', bedId, lotId: 'roma', spot: { xIn: 12, yIn: 12, depthIn: 1 } }, 't')
  return g
}

function move(g, days = attentionLimit(g), stops = defaultStops) {
  const { garden, reason } = travel(g, days, stops)
  return {
    garden,
    event: {
      requested: days,
      days: garden.day - g.day,
      date: today(garden),
      kind: reason?.kind,
      label: reason?.label,
    },
  }
}
function state(g) {
  const plant = p(g)
  if (!plant) return { stage: 'gone', loss: g.journal.findLast((e) => e.type === 'loss')?.text }
  return {
    stage: plant.stage,
    spent: spent(plant),
    quality: plant.quality,
    seedStage: plant.seedStage,
    progress: plant.progress,
  }
}
function sale(g, id) {
  const offer = offers(g).find((o) => o.stockId === id && o.source === 'harvest')
  if (!offer) return 0
  const sold = action(g, { type: 'sell', source: 'harvest', stockId: id, quantity: 1 })
  assert.equal(sold.coins - g.coins, offer.price)
  return sold.coins - g.coins
}
function delay(sow) {
  let g = sow(base())
  while (p(g) && !spent(p(g)) && p(g).stage !== 'ready' && g.day < 150) g = fast(g, 1)
  if (!p(g) || spent(p(g)) || p(g).stage !== 'ready') return { date: today(g), ...state(g) }
  const delayed = []
  for (const interval of [0, 3, 7, 14, 30, 365, 1097 - g.day]) {
    const h = fast(g, interval)
    const row = { interval, date: today(h), ...state(h) }
    if (p(h)?.stage === 'ready' && !p(h).seedStage && !spent(p(h))) {
      const picked = action(h, { type: 'harvest', bedId, plantingId: p(h).id }, 'pick')
      const entry = picked.journal.findLast((e) => e.type === 'harvest')
      row.grade = entry.harvestQuality
      row.grams = entry.harvestGrams
      row.usable = entry.usableGrams
      row.fruit = entry.fruitCount
      row.sale = sale(picked, 'pick')
      if (interval === 0)
        row.basket = [0, 3, 6, 7, 30].map((days) => ({ days, sale: sale(fast(picked, days), 'pick') }))
    }
    delayed.push(row)
  }
  const next = move(g, 365)
  return { firstReady: today(g), delayed, firstStop: next.event }
}
function waitingStart(origin) {
  let g = base()
  const id = origin === 'tray' ? 'tray' : 'roma'
  if (origin === 'tray') {
    g = action(g, { type: 'order', productId: 'italian-roma-bush-seed', quantity: 1 }, 'packet')
    g = action(fast(g, 1), { type: 'startTray', lotId: 'packet', cell: 1 }, id)
    for (let days = 0; days < 365 && g.trays[0]; days++) {
      if (!trayStatus(g, g.trays[0]).wait) g = action(g, { type: 'harden', trayId: id })
      if (g.trays[0]) g = fast(g, 1)
    }
  } else g = fast(action(g, { type: 'order', productId: 'italian-roma-bush-start', quantity: 1 }, id), 1)
  assert.ok(g.lots.some((l) => l.id === id && l.remaining))
  return [0, 14, 30, 365].map((days) => {
    const h = fast(g, days)
    const row = {
      days,
      date: today(h),
      remaining: h.lots.find((l) => l.id === id)?.remaining ?? 0,
      offer: offers(h).find((o) => o.stockId === id)?.price ?? 0,
    }
    let planted
    try {
      planted = action(h, { type: 'plant', bedId, lotId: id, spot: { xIn: 12, yIn: 12, depthIn: 1 } })
    } catch (err) {
      return { ...row, refused: err.message }
    }
    validateGarden(planted)
    return { ...row, lag: p(planted).delay, stress: p(planted).trayStress ?? 0 }
  })
}
function seedPartners(mode) {
  let g = rad(base(), 0.5, mode === 'together' ? 2 : 1)
  while (p(g) && p(g).stage !== 'ready' && g.day < 100) g = fast(g, 1)
  if (!p(g) || p(g).stage !== 'ready') return state(g)
  g = action(g, { type: 'reserveSeed', bedId, plantingId: 's0' })
  if (mode === 'together') {
    const partner = () => g.beds[0].plants.find((x) => x.id === 's1')
    while (partner() && partner().stage !== 'ready' && g.day < 100) g = fast(g, 1)
    if (partner()?.stage === 'ready' && !partner().seedStage)
      g = action(g, { type: 'reserveSeed', bedId, plantingId: 's1' })
  }
  if (mode === 'delayed') {
    g = action(
      g,
      { type: 'plant', bedId, lotId: 'seeds1', spot: { xIn: 12, yIn: 12, depthIn: 0.5 } },
      'partner',
    )
    g = fast(g, 36)
    const partner = g.beds[0].plants.find((x) => x.id === 'partner')
    if (partner?.stage === 'ready' && !partner.seedStage)
      g = action(g, { type: 'reserveSeed', bedId, plantingId: 'partner' })
  }
  const stops = ['bloom', 'harvest']
  const first = move(g, 300, stops).event
  const later = fast(g, 1097 - g.day)
  validateGarden(later)
  return {
    date: today(g),
    first,
    dryPods: later.journal.filter((e) => e.milestone === 'seedReady').map((e) => dateInput(e.day)),
    events: later.journal
      .filter((e) => ['seedStage', 'aging', 'loss'].includes(e.type))
      .slice(0, 20)
      .map((e) => [dateInput(e.day), e.text]),
    day1097: state(later),
  }
}
function noSet(g) {
  const events = []
  for (let i = 0; i < 12 && p(g) && !spent(p(g)) && p(g).stage !== 'ready'; i++) {
    const next = move(g)
    events.push(next.event)
    g = next.garden === g ? fast(g, 1) : next.garden
  }
  return {
    events,
    outcome: state(g),
    notes: g.journal.filter((e) => e.type === 'growth' && e.text.includes('fruit')).map((e) => e.text),
  }
}
function climate(region) {
  const a = base('tilth.trial.0', region),
    b = base('tilth.trial.1', region)
  const series = Array.from({ length: 1096 }, (_, i) => weather(a, i + 1))
  return {
    temperatureDifferences: series.filter((d) => {
      const w = weather(b, d.day)
      return d.high !== w.high || d.low !== w.low
    }).length,
    rainDifferences: series.filter((d) => d.rain !== weather(b, d.day).rain).length,
    freezeDates: [2026, 2027, 2028].map((year) => {
      const dates = series
        .filter((d) => d.low <= 32 && dateInput(d.day).startsWith(year + '-'))
        .map((d) => dateInput(d.day))
      return {
        year,
        lastSpring: dates.filter((d) => d < year + '-07-01').at(-1),
        firstFall: dates.find((d) => d >= year + '-07-01'),
      }
    }),
  }
}
function flowering(iso) {
  const day = 1 + (Date.parse(iso) - Date.parse('2026-03-20')) / 86400000
  let g = tomato(fast(base('heat.spell'), day - 2))
  const bloom = []
  while (p(g) && p(g).progress < 28 && g.day < day + 50) {
    if (p(g).progress >= 21) bloom.push(weather(g, g.day))
    g = fast(g, 1)
  }
  return {
    iso,
    days: bloom.length,
    warmDays: bloom.filter((d) => d.high > 85 && d.low > 70 && d.high <= 95 && d.low <= 75).length,
    penaltyDays: p(g)?.trusses?.harsh,
    note: g.journal.findLast((e) => e.type === 'growth')?.text,
  }
}
function failed(g) {
  const first = move(g)
  return { first: first.event, second: move(first.garden, 7, []).event }
}
// Same packet and sowing positions, isolated by storage method. Record
// emergence, not internal seed viability, as the observable result.
function storedSeeds() {
  const lotId = 'packet'
  const start = fast(
    action(base(), { type: 'order', productId: 'cherry-belle-seed', quantity: 1 }, lotId),
    1,
  )
  const result = []
  for (const cool of [false, true]) {
    const original = cool ? action(start, { type: 'storeSeeds', lotId }) : start
    for (const days of [0, 365, 1095]) {
      let g = fast(original, days)
      for (let i = 0; i < 12; i++) {
        g = action(
          g,
          { type: 'plant', lotId, bedId, spot: { xIn: 6 + 6 * i, yIn: 12, depthIn: 0.5 } },
          'seed.' + i,
        )
      }
      const later = fast(g, 20)
      result.push({
        cool,
        days,
        sown: today(g),
        emerged: later.journal.filter((e) => e.milestone === 'emergence').length,
        losses: later.journal.filter((e) => e.type === 'loss').length,
      })
    }
  }
  return result
}
function freeze() {
  let g = base('audit', 'columbus')
  while (g.day < 366 && weather(g, g.day).low > 32) g = fast(g, 1)
  assert.ok(weather(g, g.day).low <= 32)
  g = action(g, { type: 'squash', bedId, step: 'start' })
  const first = move(g, 7)
  return {
    date: today(g),
    low: weather(g, g.day).low,
    event: first.event,
    after: stateOfSquash(fast(g, 1)),
  }
}
function stateOfSquash(g) {
  return g.beds[0].squash?.stage ?? 'gone'
}

// Follow first-generation loose seed from the original pair of radishes.
// Every step uses a player command. Direct readings only audit the event.
function volunteers() {
  const tracked = []
  for (let i = 0; i < 12; i++) {
    let g = rad(base('tilth.trial.' + i), 0.5, 2)
    const fallen = new Map()
    while (g.day < 500) {
      for (const q of g.beds[0].plants) {
        if (q.volunteer && !q.welcomed) {
          const lot = g.lots.find((l) => l.id === q.lotId)
          const row = fallen.get(lot.parentId)
          assert.ok(row && !row.emerged)
          assert.ok(g.day >= row.wakes + 6)
          row.emerged = g.day
          g = action(g, { type: 'welcome', bedId, plantingId: q.id })
          assert.ok(g.beds[0].plants.find((x) => x.id === q.id).welcomed)
        } else if (!q.volunteer && q.stage === 'ready' && !q.seedStage)
          g = action(g, { type: 'reserveSeed', bedId, plantingId: q.id })
      }
      g = fast(g, 1)
      for (const seed of g.beds[0].fallen ?? []) {
        if (fallen.has(seed.parentId)) continue
        const row = { index: i, parent: seed.parentId, fallen: seed.day, wakes: seed.wakes }
        fallen.set(seed.parentId, row)
        if (!seed.parentId.startsWith('~')) tracked.push(row)
      }
    }
    validateGarden(g)
  }
  const delayed = tracked.filter((r) => r.wakes - r.fallen >= 150)
  assert.ok(delayed.length && delayed.some((r) => r.emerged))
  return {
    fallen: tracked.length,
    emerged: tracked.filter((r) => r.emerged).length,
    delayed: delayed.length,
    delayedEmerged: delayed.filter((r) => r.emerged).length,
    tracked,
  }
}

// Branch from a logged encounter. A direct soap hit should remove a larva.
// Removing aphids by hand should leave that day's larva in place.
function beneficial() {
  const observations = []
  for (let index = 0; index < 12; index++) {
    let g = action(rad(base('tilth.trial.' + index), 0.5, 8), { type: 'purchase', item: 'soap' })
    for (let d = 0; d < 30; d++, g = fast(g, 1)) {
      const plant = g.beds[0].plants.find((q) => {
        const s = shootReading(g, q)
        return s?.larvae && s.aphids
      })
      if (!plant) continue
      const reading = (world) =>
        shootReading(
          world,
          world.beds[0].plants.find((q) => q.id === plant.id),
        )
      const logged = action(g, { type: 'logPlot', bedId })
      const hit = action(logged, { type: 'applyProduct', bedId, item: 'soap' })
      const hand = action(logged, {
        type: 'handPick',
        bedId,
        plantingId: plant.id,
        count: reading(g).aphids,
      })
      assert.ok(!reading(hit).larvae && reading(hand).larvae)
      validateGarden(hit)
      validateGarden(hand)
      observations.push({
        index,
        date: today(g),
        before: reading(g),
        soap: reading(hit),
        hand: reading(hand),
      })
      break
    }
  }
  assert.ok(observations.length)
  return observations
}
const results = {
  beneficial: beneficial(),
  volunteers: volunteers(),
  climate: { orlando: climate('orlando'), columbus: climate('columbus') },
  flowering: ['2028-08-07', '2028-08-08', '2028-08-09'].map(flowering),
  radish: delay(rad),
  roma: delay(tomato),
  nursery: waitingStart('nursery'),
  storage: storedSeeds(),
  freeze: freeze(),
  tray: waitingStart('tray'),
  unpaired: seedPartners('alone'),
  paired: seedPartners('delayed'),
  together: seedPartners('together'),
  noSet: noSet(tomato(fast(base('unpollinated5'), 238))),
  dud: failed(rad(base('audit7'))),
  deep: failed(rad(base(), 4)),
}
if (!process.argv.includes('--fresh')) {
  const archived = await decodeGarden(original('missed-stop.garden'))
  results.oldStop = [
    archived,
    action(action(action(archived, { type: 'longevity' }), { type: 'stewardship' }), {
      type: 'resilient',
    }),
  ].map((g) => ({
    upgrade: !!g.longevity,
    untilNeeded: attentionLimit(g),
    explicit365: move(g, 365).event,
    ...noSet(g),
  }))
  results.oldProduce = []
  for (const crop of ['radish', 'Roma']) {
    const before = await decodeGarden(original('overripe-' + crop + '.garden'))
    const g = action(action(action(before, { type: 'longevity' }), { type: 'stewardship' }), {
      type: 'resilient',
    })
    const harvested = action(g, { type: 'harvest', bedId, plantingId: p(g).id }, 'now')
    results.oldProduce.push({
      crop,
      afterUpgrade: state(g),
      sale: sale(harvested, 'now'),
      after30: state(fast(g, 30)),
    })
  }
}
write('probes.json', results)
console.log('Timing, storage and reminder probes complete.')
