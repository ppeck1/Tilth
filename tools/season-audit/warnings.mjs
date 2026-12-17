import assert from 'node:assert/strict'
import { dateInput, gardenYear } from '../../src/core/index.ts'

// Archived stops carry the date the player pressed End Day. A multi-night
// trip may warn several days later, followed by a new request that morning.
// Count prompts and distinct mornings independently in both versions.
export const yearOf = (day) => 2025 + gardenYear(day)
function cause(s) {
  if (s.cause) return s.cause
  if (s.kind === 'loss') {
    if (/nutrient shortage/i.test(s.label)) return 'exhaustion'
    if (/pooling|waterlog/i.test(s.label)) return 'wet'
    if (/freeze/i.test(s.label)) return 'freeze'
    if (/\bdry\b/i.test(s.label)) return 'dry'
    return 'other'
  }
  if (s.kind === 'progress' && /leaves look pale/i.test(s.label)) return 'pale'
  if (s.kind === 'care' && /growth is stalling/i.test(s.label)) return 'stall'
  return s.kind
}

const unique = (xs) => new Set(xs).size
export function events(r, version) {
  const seen = new Set()
  const key = [version, r.region, r.index, r.care].join('/')
  return r.stops.flatMap((source, index) =>
    [
      source,
      ...(source.also ?? []).map((risk) => ({
        ...source,
        ...risk,
        groupCount: risk.count,
        plant: risk.plantingId,
      })),
    ].map((s, slot) => {
      const day = s.day + s.days
      const returned = dateInput(day)
      if (s.returned) assert.equal(s.returned, returned)
      const plant = r.plants.find((p) => p.id === s.plant)
      const bed =
        s.bedId ??
        plant?.bedId ??
        ['roots', 'fruit', 'flowers'][Number(s.label.match(/^Plot (\d+)/)?.[1]) - 1]
      const crop =
        plant?.key ?? r.crops.find((c) => c.bedId === bed && c.day <= day && c.day + c.limit >= day)?.key
      const reason = cause(s)
      const critical = s.kind === 'loss' && reason === 'exhaustion'
      if (critical) assert.ok(crop && bed, 'cannot place shortage in a planting')
      // After a compost application, treat a later alert in the same crop as
      // a new intervention window. The game has no clinical episode ID.
      const prior = r.interventions.filter((i) => i.bedId === bed && i.day < day).length
      const episode = critical ? [key, crop, prior].join('/') : ''
      const morning = [key, bed, day, s.kind, reason].join('/')
      const duplicate = seen.has(morning)
      seen.add(morning)
      return {
        version,
        region: r.region,
        garden: r.index,
        care: r.care,
        year: yearOf(day),
        bed,
        crop,
        stop: index + 1,
        additional: slot !== 0,
        requested: s.date,
        returned,
        request: s.request,
        days: s.days,
        zero: s.days === 0,
        kind: s.kind,
        reason,
        critical,
        episode,
        morning,
        duplicate,
        plant: s.plant,
        plants_at_risk: s.groupCount,
        eventual_loss: plant?.fieldLoss,
        loss_date: plant?.loss ? dateInput(plant.exitDay) : undefined,
        label: s.label,
      }
    }),
  )
}

export function warningTotals(rows) {
  const losses = rows.filter((e) => e.kind === 'loss')
  const severe = losses.filter((e) => e.critical)
  const zero = rows.filter((e) => e.zero)
  const mornings = unique(severe.map((e) => e.morning))
  const episodes = unique(severe.map((e) => e.episode))
  const byCause = (rows, reason) => rows.filter((e) => e.reason === reason).length
  const result = {
    prompts: rows.filter((e) => !e.additional).length,
    same_day: zero.filter((e) => !e.additional).length,
    additional_risks: rows.filter((e) => e.additional).length,
    same_day_forecast: zero.filter((e) => e.kind === 'freeze').length,
    pale: byCause(rows, 'pale'),
    stalled: byCause(rows, 'stall'),
    loss_prompts: losses.length,
    severe: severe.length,
    severe_same_day: byCause(zero, 'exhaustion'),
    severe_bed_mornings: mornings,
    severe_duplicates: severe.length - mornings,
    severe_windows: episodes,
    severe_repeat_mornings: mornings - episodes,
    losses_without_moving: zero.filter((e) => !e.additional && e.kind === 'loss').length,
  }
  for (const reason of ['wet', 'dry', 'freeze', 'other']) {
    const matches = losses.filter((e) => e.reason === reason)
    result[reason + '_loss_prompts'] = matches.length
    result[reason + '_same_day'] = matches.filter((e) => e.zero).length
  }
  assert.equal(
    result.loss_prompts,
    result.severe +
      result.wet_loss_prompts +
      result.dry_loss_prompts +
      result.freeze_loss_prompts +
      result.other_loss_prompts,
  )
  return result
}
