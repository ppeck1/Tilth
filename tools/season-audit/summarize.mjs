// Summarize the archived v0.18 runs and the new runs with one set of definitions.
import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { dateInput } from '../../src/core/index.ts'
import { events as warningEvents, warningTotals, yearOf } from './warnings.mjs'
import { previous, output, write } from './io.mjs'

const read = (name) => readFileSync(output(name), 'utf8')
const activityRows = (text) =>
  text
    .trim()
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((line) => JSON.parse(line))
const tally = (xs, fn) => {
  const out = {}
  for (const x of xs) {
    const k = fn(x)
    out[k] = (out[k] ?? 0) + 1
  }
  return out
}
const distribution = (xs) => {
  if (!xs.length) return { count: 0 }
  const v = [...xs].sort((a, b) => a - b)
  return {
    count: v.length,
    min: v[0],
    median: (v[(v.length - 1) >> 1] + v[v.length >> 1]) / 2,
    mean: sum(v) / v.length,
    max: v.at(-1),
  }
}
const cell = (x) =>
  typeof x === 'number' || typeof x === 'boolean' ? x : '"' + String(x ?? '').replaceAll('"', '""') + '"'
const csv = (name, body) => {
  const keys = Object.keys(body[0] ?? {})
  writeFileSync(
    output(name),
    [keys.join(','), ...body.map((r) => keys.map((k) => cell(r[k])).join(','))].join('\r\n') + '\r\n',
  )
}
const sum = (xs, f = (x) => x) => xs.reduce((n, x) => n + f(x), 0)
const total = (s, k) =>
  sum(
    Object.entries(s.harvest).filter(([key]) => key.includes(k)),
    (x) => x[1],
  )
const count = (xs, f) => xs.filter(f).length

// Use only recorded masses. Count a failed hole as zero grams.
function weights(plants) {
  const bed = (id) => plants.filter((p) => p.bedId === id)
  const roots = bed('roots'),
    fruit = bed('fruit')
  return {
    roots_g: sum(roots, (p) => p.grams ?? 0),
    roots_usable_g: sum(roots, (p) => p.usable ?? 0),
    fruit_g: sum(fruit, (p) => p.grams ?? 0),
    fruit_usable_g: sum(fruit, (p) => p.usable ?? 0),
    exhaustion: count(plants, (p) => p.fieldLoss === 'exhaustion'),
  }
}
function groupedMass(years) {
  return Object.fromEntries(
    ['roots_g', 'roots_usable_g', 'fruit_g', 'fruit_usable_g', 'exhaustion'].map((k) => [
      k,
      sum(years, (y) => y[k]),
    ]),
  )
}

function metrics(rows, activity, sight, emit = false) {
  const years = [],
    crops = []
  for (const r of rows) {
    const keys = { region: r.region, garden: r.index, care: r.care }
    assert.equal(r.counts.endDay, 1096)
    for (const yr of r.years) {
      const { year, days, actions, net, coins, visits, zero, stops, assisted, rain, bytes } = yr
      const plants = r.plants.filter((p) => p.year === year)
      const bed = (id) => plants.filter((p) => p.bedId === id)
      const rad = bed('roots'),
        roma = bed('fruit'),
        zin = bed('flowers')
      const pick = (p) => p.picks.length
      const row = {
        ...keys,
        ...weights(plants),
        year,
        days,
        actions,
        start: year + '-03-20',
        end: year + 1 + '-03-20',
        roots_n_reserve: yr.reserves?.[0]?.[0],
        roots_p_reserve: yr.reserves?.[0]?.[1],
        roots_k_reserve: yr.reserves?.[0]?.[2],
        visits,
        stops,
        zero,
        net,
        coins,
        assisted,
        rain_mm: rain,
        radish_holes: rad.length / 2,
        seeds: rad.length,
        emerged: count(rad, (p) => p.emerged),
        thinned: count(rad, (p) => p.exit === 'thinned'),
        seed_loss: count(rad, (p) => p.exit === 'loss' && !p.emerged),
        later_loss: count(rad, (p) => p.exit === 'loss' && p.emerged),
        roots: count(rad, pick),
        woody: count(rad, (p) => p.quality === 'woody'),
        small: count(rad, (p) => p.quality === 'small'),
        small_and_woody: count(rad, (p) => p.quality === 'small and woody'),
        unfinished: count(rad, (p) => p.exit === 'deadline'),
        roma_starts: roma.length,
        fruiting: count(roma, pick),
        picks: sum(roma, pick),
        fruit: sum(roma, (p) => p.fruits),
        zinnia_seeds: zin.length,
        bloomed: count(zin, (p) => p.bloomDay),
        from_saved: sum(
          r.crops.filter((c) => c.year === year),
          (c) => c.fromSaved,
        ),
        compost: r.interventions.filter((i) => yearOf(i.day) === year).length,
        backup_bytes: bytes ?? '',
      }
      assert.deepEqual(
        { year, ...weights(plants) },
        r.mass.find((m) => m.year === year),
      )
      assert.equal(row.roots + row.thinned + row.seed_loss + row.later_loss + row.unfinished, row.seeds)
      years.push(row)
    }
    for (const c of r.crops) {
      const ps = r.plants.filter((p) => p.key === c.key)
      const times = ps.map((p) => (p.picks[0] ?? p.bloomDay) - p.start).filter(Number.isFinite)
      crops.push({
        ...keys,
        crop: c.productId,
        ...weights(ps),
        date: c.date,
        holes: c.holes,
        from_saved: c.fromSaved,
        planted: ps.length,
        thinned: count(ps, (p) => p.exit === 'thinned'),
        loss: count(ps, (p) => p.exit === 'loss'),
        deadline: count(ps, (p) => p.exit === 'deadline'),
        produced: times.length,
        woody: count(ps, (p) => p.quality === 'woody'),
        days_min: times.length ? Math.min(...times) : '',
        days_max: times.length ? Math.max(...times) : '',
        small: count(ps, (p) => p.quality === 'small'),
        small_and_woody: count(ps, (p) => p.quality === 'small and woody'),
        mineral_stall_seen: count(ps, (p) => p.everStuck),
        n_before: c.npk[0],
        p_before: c.npk[1],
        k_before: c.npk[2],
        n_at_cutoff: c.finalNpk[0],
        p_at_cutoff: c.finalNpk[1],
        k_at_cutoff: c.finalNpk[2],
      })
    }
  }
  const hands = activity.map((s) => ({
    plots: s.beds,
    water: s.auto ? 'assisted' : 'manual',
    log_interval: s.logPeriod,
    brush_interval: s.brushPeriod === 10000 ? 'off' : s.brushPeriod,
    through: s.today,
    days: s.days,
    actions: s.used,
    logs: s.actions.logPlot,
    brushes: s.actions.handPick ?? 0,
    pours: s.actions.pour ?? 0,
    roots: total(s, 'radish'),
    ...groupedMass(s.mass),
    picks: total(s, 'romaPick'),
    coins: s.coins,
    lowest: s.minCoins,
    locked: !!s.blockAfterReload,
    advance_limit: s.advanceLimit,
    backup_bytes: s.saveBytes,
    sales: s.payment,
    unharvested_at_clear: s.unharvestedAtClear,
    losses: sum(Object.values(s.loss)),
    unsold: s.unsold ?? 0,
  }))

  assert.equal(rows.length, 48)
  assert.equal(years.length, 144)
  assert.equal(crops.length, 576)
  assert.equal(hands.length, 9)
  if (emit) {
    csv('by-year.csv', years)
    csv('by-planting.csv', crops)
    csv('active-play.csv', hands)
    csv(
      'active-years.csv',
      activity.flatMap((s, i) => s.mass.map((y) => ({ routine: i + 1, plots: s.beds, ...y }))),
    )
  }
  function summarize(group) {
    const ps = group.flatMap((r) => r.plants)
    const ys = group.flatMap((r) => r.years)
    const stops = group.flatMap((r) => r.stops)
    const roots = ps.filter((p) => p.bedId === 'roots')
    const fruit = ps.filter((p) => p.bedId === 'fruit')
    const flowers = ps.filter((p) => p.bedId === 'flowers')
    const saved = group.flatMap((r) =>
      r.plants.filter((p) => p.bedId === 'flowers' && r.crops.find((c) => c.key === p.key).fromSaved),
    )
    const picked = (p) => p.picks.length
    const timing = (plants) =>
      distribution(plants.map((p) => (p.bloomDay ?? p.picks[0]) - p.start).filter(Number.isFinite))
    const zero = stops.filter((s) => !s.days)
    const annually = [2026, 2027, 2028].map((year) => {
      const plants = ps.filter((p) => p.year === year)
      const annual = ys.filter((y) => y.year === year)
      return {
        year,
        ...weights(plants),
        roots: count(plants, (p) => p.bedId === 'roots' && picked(p)),
        quality: tally(
          plants.filter((p) => p.bedId === 'roots' && picked(p)),
          (p) => p.quality,
        ),
        fruit: sum(plants, (p) => p.fruits),
        blooms: count(plants, (p) => p.bloomDay),
        losses: count(plants, (p) => p.exit === 'loss'),
        deadline: count(plants, (p) => p.exit === 'deadline'),
        meanNet: sum(annual, (y) => y.net) / annual.length,
      }
    })
    const economic = (k) =>
      sum(group, (r) =>
        sum(
          r.ledger.filter((e) => e.kind === k),
          (e) => e.delta,
        ),
      )
    return {
      count: group.length,
      ...weights(ps),
      annually,
      radish: {
        exhaustion: count(roots, (p) => p.fieldLoss === 'exhaustion'),
        holes: roots.length / 2,
        seeds: roots.length,
        emerged: count(roots, (p) => p.emerged),
        noEmergence: count(roots, (p) => !p.emerged && p.exit === 'loss'),
        exits: tally(roots, (p) => p.exit),
        quality: tally(roots.filter(picked), (p) => p.quality),
        days: timing(roots),
        deadlineProgress: tally(
          roots.filter((p) => p.exit === 'deadline'),
          (p) => p.progress,
        ),
      },
      roma: {
        exhaustion: count(fruit, (p) => p.fieldLoss === 'exhaustion'),
        starts: fruit.length,
        fruiting: count(fruit, picked),
        picks: sum(fruit, picked),
        fruit: sum(fruit, (p) => p.fruits),
        exits: tally(fruit, (p) => p.exit),
        days: timing(fruit),
      },
      zinnia: {
        exhaustion: count(flowers, (p) => p.fieldLoss === 'exhaustion'),
        seeds: flowers.length,
        bloomed: count(flowers, (p) => p.bloomDay),
        savedLots: count(flowers, (p) => p.saved),
        sownFromSaved: saved.length,
        bloomedFromSaved: count(saved, (p) => p.bloomDay),
        exits: tally(flowers, (p) => p.exit),
        days: timing(flowers),
      },
      interventions: sum(group, (r) => r.interventions.length),
      visits: sum(ys, (y) => y.visits),
      assisted: sum(ys, (y) => y.assisted),
      pauses: tally(stops, (s) => s.kind),
      sameDay: zero.length,
      sameDayKinds: tally(zero, (s) => s.kind),
      sameDayWithoutLoss: count(zero, (s) => !s.loss),
      revenue: economic('sell'),
      allowances: economic('allowance'),
      unsold: sum(group, (r) => r.unsold ?? 0),
      closingCoins: distribution(group.map((r) => r.years.at(-1).coins)),
      actions: distribution(group.map((r) => sum(r.years, (y) => y.actions))),
      bytes: distribution(group.map((r) => r.years.at(-1).bytes)),
    }
  }
  const arms = {}
  for (const care of ['no-feed', 'rescue', 'leaves']) {
    const group = care === 'leaves' ? sight : rows.filter((r) => r.care === care)
    arms[care] = summarize(group)
    for (const region of ['columbus', 'orlando']) {
      const regional = group.filter((r) => r.region === region)
      assert.equal(new Set(regional.map((r) => r.index)).size, 12)
      arms[care][region] = summarize(regional)
    }
  }
  return { hands, finished: count(hands, (h) => h.days === 1096 && !h.locked), arms }
}

function cropStats(group, year) {
  const match = (y) => year === 'all' || year === y.year
  const ps = group.flatMap((r) => r.plants.filter(match))
  const mass = weights(ps)
  assert.deepEqual(mass, groupedMass(group.flatMap((r) => r.mass.filter(match))))
  const roots = ps.filter((p) => p.bedId === 'roots' && p.picks.length)
  const holes = []
  for (const r of group) {
    for (const c of r.crops.filter((c) => match(c) && c.bedId === 'roots')) {
      const h = Array(c.holes).fill(0)
      for (const p of r.plants.filter((p) => p.key === c.key)) h[p.hole] += p.usable ?? 0
      holes.push(...h)
    }
  }
  assert.equal(sum(holes), mass.roots_usable_g)
  const harvest = distribution(roots.map((p) => p.grams))
  const usable = distribution(roots.map((p) => p.usable))
  const sites = distribution(holes)
  const dates = distribution(roots.map((p) => p.picks[0] - p.start))
  const quality = tally(roots, (p) => p.quality)
  return {
    ...mass,
    roots: roots.length,
    holes: holes.length,
    empty_holes: count(holes, (v) => v === 0),
    roots_lost: count(ps, (p) => p.bedId === 'roots' && p.fieldLoss === 'exhaustion'),
    normal: quality.normal ?? 0,
    small: quality.small ?? 0,
    woody: quality.woody ?? 0,
    small_and_woody: quality['small and woody'] ?? 0,
    root_mean_g: harvest.mean ?? null,
    root_median_g: harvest.median ?? null,
    usable_mean_g: usable.mean ?? null,
    usable_median_g: usable.median ?? null,
    hole_mean_g: sites.mean,
    hole_median_g: sites.median,
    root_median_days: dates.median ?? null,
    deadline: count(ps, (p) => p.exit === 'deadline'),
  }
}
function compareCare(rows, version, cases) {
  const compare = []
  for (const region of ['both', 'columbus', 'orlando']) {
    const inRegion = (r) => region === 'both' || r.region === region
    for (const care of cases) {
      const group = rows.filter((r) => r.care === care && inRegion(r))
      assert.equal(group.length, region === 'both' ? 24 : 12)
      const ev = group.flatMap((r) => warningEvents(r, version))
      for (const year of [2026, 2027, 2028, 'all']) {
        const keep = (y) => year === 'all' || year === y
        const years = group.flatMap((r) => r.years.filter((y) => keep(y.year)))
        const warnings = warningTotals(ev.filter((e) => keep(e.year)))
        const visits = distribution(years.map((y) => y.visits))
        if (year === 'all') {
          assert.equal(
            warnings.same_day,
            sum(years, (y) => y.zero),
          )
          assert.equal(
            warnings.prompts,
            sum(years, (y) => y.stops),
          )
        }
        const stats = cropStats(group, year)
        const measuredRoots = group.flatMap((r) =>
          r.plants.filter((p) => keep(p.year) && p.bedId === 'roots' && p.picks.length),
        )
        if (version === 19)
          assert.ok(
            measuredRoots.every(
              (p) => Number.isFinite(p.peakLimitation) && p.missingAtPick.every((n) => n >= -1e-8),
            ),
          )
        compare.push({
          version,
          region,
          care,
          year,
          gardens: group.length,
          ...stats,
          limited_roots_picked: version === 19 ? count(measuredRoots, (p) => p.peakLimitation > 0) : null,
          recovered_roots_picked:
            version === 19
              ? count(measuredRoots, (p) => p.peakLimitation > 0 && sum(p.missingAtPick) < 1e-8)
              : null,
          ...warnings,
          visits: sum(years, (y) => y.visits),
          mean_visits_per_year: visits.mean,
          median_visits_per_year: visits.median,
          compost: sum(group, (r) => count(r.interventions, (i) => keep(yearOf(i.day)))),
          opt_ins: sum(group, (r) => count(r.consents ?? [], (i) => keep(yearOf(i.day)))),
          total_nights: sum(years, (y) => y.days),
        })
      }
    }
  }
  return compare
}
const schedule = (r) => [
  r.region,
  r.index,
  r.crops.map((c) => [c.key, c.day, c.holes, c.count, c.productId, c.limit]),
  r.years.map((y) => [y.year, y.days, y.rain, y.wet, y.heat, y.freezes]),
]
function comparePlans(runs, base) {
  assert.deepEqual(runs.map(schedule), base.map(schedule))
  assert.deepEqual(
    runs.map((r) => r.care),
    base.map((r) => r.care),
  )
}
function calendarRows(rows, version) {
  const batches = new Map()
  for (const r of rows)
    for (const c of r.crops) {
      const key = [r.region, r.care, c.key].join('/')
      if (!batches.has(key)) batches.set(key, { region: r.region, care: r.care, c, plants: [] })
      batches.get(key).plants.push(...r.plants.filter((p) => p.key === c.key))
    }
  return [...batches.values()].map(({ region, care, c, plants }) => {
    const days = distribution(plants.map((p) => p.bloomDay ?? p.picks[0]).filter(Number.isFinite))
    const date = (d) => (d === undefined ? '' : dateInput(Math.round(d)))
    return {
      version,
      region,
      care,
      year: c.year,
      bed: c.bedId,
      planted: c.date,
      sites: c.holes * 12,
      producing: days.count,
      first: date(days.min),
      median: date(days.median),
      last: date(days.max),
      days_to_median: days.count ? days.median - c.day : null,
      deadline: dateInput(c.day + c.limit),
      ...weights(plants),
    }
  })
}
const now = JSON.parse(read('runs.json')),
  sight = JSON.parse(read('leaves.json')),
  opted = JSON.parse(read('consent.json'))
const regular = now.filter((r) => r.care === 'no-feed')
assert.deepEqual(regular.map(schedule), opted.map(schedule))
assert.deepEqual(regular.map(schedule), sight.map(schedule))
const current = [...now, ...sight, ...opted]
const care = ['no-feed', 'leaves', 'rescue']
const data = { v19: metrics(now, activityRows(read('activity.jsonl')), sight, true) }
function observedFood(r) {
  return r.plants
    .filter((p) => p.picks.length)
    .map((p) => [p.id, p.picks, p.fruits, p.quality, p.grams, p.usable])
}
data.optInPairs = opted.map((r, i) => {
  const base = regular[i]
  const losses = (run) =>
    run.plants.filter((p) => p.fieldLoss === 'exhaustion').map((p) => [p.id, p.exitDay])
  return {
    region: r.region,
    garden: r.index,
    accepted: r.consents.length,
    days: sum(r.consents, (c) => c.days),
    identicalFood: JSON.stringify(observedFood(r)) === JSON.stringify(observedFood(base)),
    identicalDepletion: JSON.stringify(losses(r)) === JSON.stringify(losses(base)),
  }
})
csv('paired-decisions.csv', data.optInPairs)
const compare = compareCare(current, 19, [...care, 'opt-in'])
const events = current.flatMap((r) => warningEvents(r, 19))
const calendar = calendarRows(current, 19)
const paired = []
if (!process.argv.includes('--fresh')) {
  const baseline = JSON.parse(previous('runs.json'))
  const visible = JSON.parse(previous('leaves.json'))
  comparePlans(now, baseline)
  comparePlans(sight, visible)
  const archived = [...baseline, ...visible]
  data.v18 = metrics(baseline, activityRows(previous('activity.jsonl')), visible)
  const profiles = (h) => [h.plots, h.water, h.log_interval, h.brush_interval]
  assert.deepEqual(data.v19.hands.map(profiles), data.v18.hands.map(profiles))
  compare.push(...compareCare(archived, 18, care))
  events.push(...archived.flatMap((r) => warningEvents(r, 18)))
  calendar.push(...calendarRows(archived, 18))
  // One row per matched region, identity, treatment and garden year.
  for (const [i, r] of current.entries()) {
    const contrast = r.care === 'opt-in'
    const b = contrast ? regular[i - archived.length] : archived[i]
    const old = contrast ? 19 : 18
    const aEvents = warningEvents(r, 19),
      bEvents = warningEvents(b, old)
    for (const y of r.years) {
      const year = y.year
      const before = b.years.find((q) => q.year === year)
      const a = cropStats([r], year),
        z = cropStats([b], year)
      const warns = (rows) => warningTotals(rows.filter((e) => e.year === year))
      const wa = warns(aEvents),
        wz = warns(bEvents)
      paired.push({
        region: r.region,
        garden: r.index,
        care: r.care,
        year,
        reference: contrast ? '19 no-feed' : '18 ' + b.care,
        roots_before: z.roots,
        roots: a.roots,
        usable_before_g: z.roots_usable_g,
        usable_g: a.roots_usable_g,
        usable_delta_g: a.roots_usable_g - z.roots_usable_g,
        exhaustion_before: z.exhaustion,
        exhaustion: a.exhaustion,
        prior_visits: before.visits,
        visits: y.visits,
        prior_zero: wz.same_day,
        zero: wa.same_day,
        prior_critical: wz.severe,
        critical: wa.severe,
        prior_repeat_days: wz.severe_repeat_mornings,
        repeat_days: wa.severe_repeat_mornings,
      })
    }
  }
  csv('paired.csv', paired)
}
data.care = compare
csv('soil-care.csv', compare)
write('soil-care.json', compare)
csv(
  'warning-log.csv',
  events.filter((e) => e.kind === 'loss' || e.zero || ['pale', 'stall'].includes(e.reason)),
)
csv(
  'zero-day-stops.csv',
  events.filter((e) => e.zero && !e.additional),
)
csv('season-calendar.csv', calendar)
write('season-calendar.json', calendar)
csv(
  'decisions.csv',
  opted.flatMap((r) =>
    r.consents.flatMap((c) =>
      c.options.map((o) => ({
        region: r.region,
        garden: r.index,
        day: c.day,
        date: c.date,
        bed: o.bedId,
        plants: o.count,
        requested: c.request,
        advanced: c.days,
        stopped: c.stopped,
      })),
    ),
  ),
)
write('summary.json', data)
console.log(data.v19.finished, '/ 9 households finished. See .local/season-audit19/summary.json')
