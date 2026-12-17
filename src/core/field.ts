import { hotRipening, trackSizing } from './cropResponse.ts'
import { applyBalance, type Minerals } from './plantNutrition.ts'
import type { Garden, Bed, ProductId, Spot } from './types.ts'
import type { RecordEvent } from './journal.ts'
import { packetFor } from './cultivars.ts'
import { balance, FREEZING_F, soilProfiles } from './weather.ts'
import { advanceCover } from './weeds.ts'
import { dispose } from './care.ts'
import { initialPlant, depthRule, isRadish, isTomato, isZinnia, plantLabel, spent } from './placement.ts'
import { mm, allocation } from './resources.ts'
import { heatLimit, rootQuality, temperatureEffect, seedbedTemperature } from './seedbed.ts'
import { addOrganic } from './soilLife.ts'
import { dateLabel } from './calendar.ts'
import { delaying, growOneDay, nextStage, targetDays, settingFruit } from './development.ts'
import { WET_LOSS_DAYS, waterIndex } from './hydrology.ts'
import {
  adjustNutrition,
  decompose,
  deficiency,
  mineralBudget,
  outstanding,
  rescueDays,
  type SupplyState,
} from './nutrients.ts'
import { feedingDelay } from './ecology.ts'
import { seedFailure } from './seedLife.ts'
import { trackGrowth } from './progress.ts'

// An optimistic limit for the placement screen. A full store and no weed loss
// separate competition that extra watering cannot fix from a dry bed today.
export function plantingLimit(g: Garden, b: Bed, id: ProductId, spot: Spot) {
  if (!g.soil || !b.plants?.length || (!g.lifelike && depthRule(id, spot.depthIn).blocked)) return
  const candidate = initialPlant(id, '~preview', '~lot', g.day, spot, g.seasonal)
  const result = allocation({ ...b, plants: [...b.plants, candidate] }, soilProfiles[g.soil].capacity, 0)
  const share = result.shares.find((s) => s.id === candidate.id)!
  if (share.received + 1e-8 < share.need) return { received: share.received, need: share.need }
}

// Snapshot before committing anything. Each decision sees the same light,
// moisture and mineral pool regardless of insertion or rendering order.
function evaluate(g: Garden, b: Bed, water: ReturnType<typeof balance>, day: number) {
  const rows = water.shares.map((share) => {
    const p = b.plants!.find((p) => p.id === share.id)!
    const temperature = b.seedbed ? temperatureEffect(g, b, p, day, water.low, water.high) : ''
    const frozen =
      !!b.seedbed &&
      (isTomato(p) || isZinnia(p)) &&
      !spent(p) &&
      p.stage !== 'sown' &&
      water.low <= FREEZING_F
    const cold = b.seedbed ? !!temperature : isTomato(p) && water.low <= FREEZING_F
    const soggy =
      !spent(p) &&
      ('nextCells' in water && water.nextCells
        ? water.nextCells[waterIndex(b, p.xIn, p.yIn)].wetDays > 0
        : water.soggy)
    const saturated = soggy && (p.wetStress ?? 0) > 0
    const wetLoss = soggy && !frozen && (p.wetStress ?? 0) + 1 >= WET_LOSS_DAYS
    const dry = !soggy && share.received + 1e-8 < share.need
    const restricted = p.vigor === undefined && depthRule(p.productId, p.depthIn).blocked
    const failed = seedFailure(p, !dry && !saturated && !cold)
    // An established root can grow slowly on a partial share. Retain
    // fractional delays so even a crowded, watered plot can make progress.
    const partial = p.seasonal && p.establishment === 'established' && dry && share.received > 0
    const shade = Math.min(0.5, share.shade)
    const delay = partial ? 1 - ((1 - shade) * share.received) / share.need : shade
    const light = (p.lightDebt ?? 0) + delay
    const shaded = b.seedbed ? light >= 1 : share.shade >= 0.3 && day % 2 === 0
    const ready = p.stage === 'ready' || spent(p)
    const colorHold =
      !!g.resilient && !!p.hotRipeningDay && !cold && !saturated && !ready && hotRipening(p, water.high)
    // Newly sown, ungerminated seeds can wait for a moist interval. Count
    // damaging dry spells once germination exposes the first root.
    const waiting = p.vigor !== undefined && p.establishment === 'waiting'
    const atRisk = !waiting && p.establishment !== 'established'
    function reasonForDay() {
      if (frozen) return temperature
      if (wetLoss) return 'Persistent waterlogging. The soil has stayed saturated too long.'
      if (b.seedbed && atRisk && dry && p.stressed >= 2 && !restricted)
        return 'Three dry days before establishment.'
      // A partially watered plant can grow slowly. First opening needs
      // the same full, drained water share as the other flower heads.
      if (isZinnia(p) && (ready || p.progress + 1 === targetDays(p))) {
        if (temperature) return temperature
        if (soggy) return 'Waterlogged soil.'
        if (dry) return 'The roots ran short of water.'
        if (ready) return 'Check the flower heads.'
      }
      if (ready) return spent(p) ? 'Fruit finished. Clear the plant when ready.' : 'Ready to pick.'
      if (restricted) return 'Seed too deep to emerge.'
      if (failed) return failed
      if (saturated) return 'Waterlogged soil · Growth paused while the bed drains.'
      if (colorHold) return 'Hot spell · Red color is developing more slowly.'
      if (cold) return temperature || `A low of ${water.low}°F paused tomatoes.`
      if (dry && (!partial || shaded)) {
        if (b.living)
          return p.stage === 'sown'
            ? 'The seedbed dried out.'
            : share.shared
              ? 'Overlapping roots competed for water.'
              : 'The roots ran short of water.'
        return `${share.shared ? 'Overlapping roots · ' : ''}${mm(share.received)} of ${share.need} mm reached this plant.`
      }
      if (
        p.trayStress &&
        p.delay > depthRule(p.productId, p.depthIn).delay &&
        p.delay <= p.trayStress + depthRule(p.productId, p.depthIn).delay
      )
        return 'Indoor stress · This start is taking extra time to settle.'
      if (p.when === 'midday' && p.delay > depthRule(p.productId, p.depthIn).delay)
        return 'Midday heat · The start needs time to settle.'
      if (delaying(p))
        return b.living
          ? 'Depth delay · Still working toward the surface or settling in.'
          : `Depth delay · ${p.delay} moist day${p.delay === 1 ? '' : 's'} left.`
      if (shaded) return 'Neighbor shade slowed growth.'
      if (g.ecology && feedingDelay(p, g.longevity)) return 'Curled shoots · Heavy feeding slowed growth.'
      return ''
    }
    const reason = reasonForDay()
    const loss = frozen || wetLoss || !!failed || (atRisk && (restricted || (dry && p.stressed >= 2)))
    const lightDebt =
      !saturated && !cold && (!dry || partial) && !p.delay ? light - Number(shaded) : (p.lightDebt ?? 0)
    const nearby = b.seedbed
      ? b.plants!.some(
          (q) => q !== p && q.stage !== 'sown' && Math.hypot(p.xIn - q.xIn, p.yIn - q.yIn) < 2,
        )
      : false
    return {
      ...share,
      p,
      reason,
      loss,
      // Neither watering nor another visit can change this seed's fate.
      failedSeed: !!failed && !wetLoss && !frozen,
      soggy,
      wetLoss,
      frozen,
      dry,
      cold,
      colorHold,
      shaded,
      lightDebt,
      nearby,
      advances: !reason,
      supply: 'steady' as SupplyState,
      critical: false,
      exhaustion: false,
      shortfall: 0,
      balance: undefined as undefined | { gaps: Minerals; stress: number },
      payment: 0,
      phosphorus: 0,
      potassium: 0,
    }
  })
  if (b.seedbed) {
    // Allocation order follows positions, never insertion. Rotate the first
    // claim each morning when crops compete for scarce elements.
    const active = rows
      .filter((r) => r.advances)
      .sort(
        (a, b) => a.p.yIn - b.p.yIn || a.p.xIn - b.p.xIn || (a.p.seedIndex ?? 1) - (b.p.seedIndex ?? 1),
      )
    if (b.phosphorus) {
      const reserve = mineralBudget(
        b,
        day,
        !!g.longevity && day >= g.biologyStart!,
        !!g.stewardship && day >= g.stewardshipStart!,
      )
      for (let j = 0; j < active.length; j++) {
        const row = active[(day + j) % active.length]
        const taken = reserve(row.p, row.nitrogen)
        if (taken) {
          row.supply = taken.supply
          row.shortfall = taken.shortfall
          row.balance = taken.balance
        }
        if (taken?.critical) {
          row.critical = true
          row.advances = false
          row.exhaustion = (row.p.exhaustionDays ?? 0) >= rescueDays
          row.loss = row.exhaustion
          row.reason = row.loss
            ? 'The plant could not recover after repeated nutrient shortages.'
            : 'Pale leaves and stalled growth. Check the soil now. The crop may fail.'
          continue
        }
        if (!taken || taken.delayed) {
          row.advances = false
          row.reason = 'Growth stalled despite the available water. Check the soil.'
          continue
        }
        row.payment = taken.nitrogen
        row.phosphorus = taken.phosphorus
        row.potassium = taken.potassium
        row.reason = row.p.stage === 'sown' ? 'The seedbed stayed moist.' : 'Growth continued.'
      }
      return rows
    }
    // Older gardens can pay more than one nitrogen point on a single
    // growth day. Replay their partial credits before conversion.
    let supply = b.nutrition!.available
    for (let round = 0; round < 3 && supply; round++) {
      for (let j = 0; j < active.length && supply; j++) {
        const r = active[(day + j) % active.length]
        if (r.payment + (r.p.creditN ?? 0) < r.nitrogen) {
          r.payment++
          supply--
        }
      }
    }
    for (const r of active) {
      const paid = r.payment + (r.p.creditN ?? 0)
      if (paid < r.nitrogen) {
        r.advances = false
        r.reason = b.living
          ? 'Growth stalled despite the available water. Check the soil.'
          : `Low nitrogen · ${paid} of ${r.nitrogen} N points stored toward growth.`
      } else if (b.living) {
        r.reason = r.p.stage === 'sown' ? 'The seedbed stayed moist.' : 'Growth continued.'
      } else
        r.reason =
          r.p.stage === 'sown'
            ? `Moist seedbed · ${r.need} mm moisture check passed. Using seed reserves.`
            : `Growth · ${mm(r.received)} mm and ${r.nitrogen} N points.`
    }
    return rows
  }
  const requests = rows.reduce((sum, r) => sum + (r.advances ? r.nitrogen : 0), 0)
  const supply = b.nutrition!.available
  for (const row of rows) {
    if (!row.advances) continue
    if (requests > supply) {
      row.reason = `Plot needs ${requests} N points and has ${supply}. Add compost or thin the stand.`
      row.advances = false
    } else row.reason = `Growth · ${mm(row.received)} mm and ${row.nitrogen} N points.`
  }
  return rows
}
export function tonight(g: Garden, b: Bed, day = g.day) {
  return b.plants ? evaluate(g, b, balance(g, b, day), day) : []
}
export function advanceField(g: Garden, b: Bed, index: number, record: RecordEvent) {
  const day = g.day - 1
  const water = balance(g, b, day)
  const rows = evaluate(g, b, water, day)
  b.moisture = water.left
  b.watered = false
  if (b.living) {
    b.surface = water.surfaceLeft
    if ('nextCells' in water && water.nextCells) b.waterCells = water.nextCells
    delete b.waterings
    delete b.pouredTicks
    if (water.soggy) {
      if (!b.wetDays && b.plants?.length)
        record(
          'conditions',
          'Plot ' +
            (index + 1) +
            ' · Water lingered after drainage. Let the soil dry before the next watering.',
          { bedId: b.id },
        )
      b.wetDays = (b.wetDays ?? 0) + 1
    } else delete b.wetDays
  }
  if (b.mulch && b.mulchedDay !== undefined && day - b.mulchedDay >= 29) {
    addOrganic(b, 4)
    b.mulch = false
    delete b.mulchedDay
    record(
      'soil',
      `Plot ${index + 1} · Sheet mulch has broken down after 30 game nights. Bare soil can host weeds again.`,
      { bedId: b.id },
    )
  }
  advanceCover(b, index + 1, b.living ? water.surfaceAvailable : water.available, water.high, record)
  for (const row of rows) {
    const { p, reason, loss, advances, dry, cold } = row
    const packet = packetFor(p.productId)
    const seed = packet.form === 'seed'
    const refs = { bedId: b.id, plantingId: p.id, productId: p.productId, lotId: p.lotId }
    const label = `Plot ${index + 1} · ${packet.name} at ${plantLabel(p)}`
    const note =
      `${label} · ${dateLabel(day)}. ${reason}` +
      (b.living ? '' : ` ${water.rain} mm rain · ${mm(water.left)} mm stored.`)
    if (loss) {
      const what = row.exhaustion
        ? 'Crop lost'
        : row.wetLoss
          ? 'Waterlogging loss'
          : row.frozen
            ? 'Freeze loss'
            : seed
              ? p.stage === 'sown'
                ? 'Failed to emerge'
                : 'Lost seedling'
              : 'Transplant lost'
      record(
        'loss',
        `${label} · ${what}. ${row.exhaustion || row.frozen || row.wetLoss || p.vigor !== undefined ? reason : depthRule(p.productId, p.depthIn).blocked ? 'Buried too deeply.' : 'Three dry days before establishment.'}`,
        {
          ...refs,
          ...(b.seedbed && seed && p.establishment === 'waiting'
            ? { unknownGermination: true as const }
            : {}),
          ...(g.longevity
            ? {
                fieldLoss: row.exhaustion
                  ? 'exhaustion'
                  : row.wetLoss
                    ? 'wet'
                    : row.frozen
                      ? 'freeze'
                      : row.failedSeed
                        ? 'seed'
                        : 'dry',
              }
            : {}),
        },
      )
      dispose(b, p, 'pull', 'remove')
      continue
    }
    if (b.seedbed) {
      if (g.resilient) {
        trackSizing(p, water.high, dry, row.soggy)
        if (p.hotRipeningDay) {
          if (row.colorHold) {
            p.colorPauses = (p.colorPauses ?? 0) + 1
            if (p.colorPauses === 1) record('progress', label + ' · ' + reason, refs)
          }
          delete p.hotRipeningDay
        } else if (hotRipening(p, water.high)) p.hotRipeningDay = true
      }
      const before = p.quality
      rootQuality(p, day, water.high, row.nearby)
      if (before !== p.quality)
        record(
          'conditions',
          `${label} · Root quality · ${p.quality}. ${p.quality?.includes('small') && (!g.longevity || row.nearby) ? 'Crowding restricted root enlargement. ' : ''}${p.quality?.includes('woody') ? ((p.heatDays ?? 0) >= heatLimit(p) ? 'Repeated heat.' : 'Past the harvest window.') : ''}`.trim(),
          refs,
        )
    }
    if (row.soggy) p.wetStress = (p.wetStress ?? 0) + 1
    else if (b.living) delete p.wetStress
    if (p.stage === 'ready' || spent(p)) {
      if (g.longevity) p.stressed = dry && !spent(p) ? p.stressed + 1 : 0
      else if (p.seedStage || isZinnia(p)) p.stressed = dry ? p.stressed + 1 : 0
      continue
    }
    if (b.seedbed) {
      p.lightDebt = row.lightDebt
      b.nutrition!.available -= row.payment
      p.heldN += row.payment
      if (b.phosphorus && b.potassium) {
        b.phosphorus.available -= row.phosphorus
        b.potassium.available -= row.potassium
        p.heldP = (p.heldP ?? 0) + row.phosphorus
        p.heldK = (p.heldK ?? 0) + row.potassium
      }
      p.creditN = advances ? 0 : (p.creditN ?? 0) + row.payment
    }
    // Seasonal gardens retain stage changes, the first four pauses and a
    // live insight instead of a daily receipt per plant for an entire season.
    // Ripening heat and critical shortages have their own first-event
    // journal entry. Keep the daily reason without repeating that entry.
    const explained = row.colorHold || (g.resilient && row.critical)
    if (!explained && (advances ? !p.seasonal : p.pauses < 4 && p.lastReason !== reason))
      record('conditions', note, refs)
    p.lastReason = reason
    p.stressed = dry && !(p.vigor !== undefined && p.establishment === 'waiting') ? p.stressed + 1 : 0
    if (g.longevity && day >= g.biologyStart!) {
      if (row.balance) applyBalance(p, row.balance)
      if (row.shortfall) p.shortfall = (p.shortfall ?? 0) + row.shortfall
      if (row.critical) {
        if (!p.exhaustionDays) record('progress', label + ' · ' + reason, refs)
        p.exhaustionDays = (p.exhaustionDays ?? 0) + 1
      } else if (advances && p.exhaustionDays) {
        delete p.exhaustionDays
        record(
          'progress',
          label + ' · Growth resumed. The earlier shortage may still reduce the harvest.',
          refs,
        )
      }
      const nutrition = adjustNutrition(p, row.supply, advances)
      if (nutrition) record('progress', label + ' · ' + nutrition, refs)
      if (
        advances &&
        isRadish(p) &&
        (deficiency(p) || (p.shortfall ?? 0) >= 2 || outstanding(p) >= 0.35) &&
        !p.quality?.includes('small') &&
        (nextStage(p) === 'enlargement' || nextStage(p) === 'ready')
      ) {
        p.quality = p.quality === 'woody' ? 'small and woody' : 'small'
        record(
          'progress',
          label +
            ' · The root stayed small after repeated slow growth. Check the soil before the next planting.',
          refs,
        )
      }
      const update = trackGrowth(p, advances)
      if (update) record('progress', label + ' · ' + update, refs)
    }
    if (!advances) {
      p.pauses++
      if (!dry && !cold && !row.soggy && delaying(p)) {
        if (!p.seasonal && seed && p.establishment === 'waiting') {
          record('establish', label + ' · Germinated below the surface.', {
            ...refs,
            milestone: 'germination',
          })
          p.establishment = 'germinated'
        }
        p.delay--
      }
      continue
    }
    if (p.seasonal) {
      // The pollination pass reports actual fruit set after all beds have grown.
      const assessFlowers = p.trusses && settingFruit(p)
      const event = growOneDay(p, g.day)
      if (event && !assessFlowers)
        record(
          event.type,
          label + ' · ' + event.text,
          'milestone' in event ? { ...refs, milestone: event.milestone } : refs,
        )
      continue
    }
    if (!b.seedbed) {
      b.nutrition!.available -= row.nitrogen
      p.heldN += row.nitrogen
    }
    if (seed && p.establishment === 'waiting') {
      record('establish', label + ' · Germinated below the surface.', {
        ...refs,
        milestone: 'germination',
      })
      p.establishment = 'germinated'
    }
    if (p.establishment === 'germinated') {
      p.establishment = 'emerged'
    } else if (p.establishment !== 'established') {
      p.establishment = 'established'
      record('establish', label + (seed ? ' · Seedling established.' : ' · Transplant established.'), {
        ...refs,
        milestone: 'establishment',
      })
    }
    p.progress++
    const next =
      p.progress >= packet.growthDays ? 'ready' : seed && p.progress === 1 ? 'sprout' : 'growing'
    if (p.stage !== next) {
      p.stage = next
      if (b.seedbed && next === 'ready') p.readyDay = g.day
      record(
        'growth',
        label +
          ' · ' +
          (next === 'ready'
            ? 'Ready for harvest.'
            : next === 'sprout'
              ? 'Emerged above the soil.'
              : 'Growing.'),
        next === 'sprout' ? { ...refs, milestone: 'emergence' } : refs,
      )
    }
  }
  decompose(
    b,
    day,
    water.available >= 2 && !water.soggy,
    b.life ? seedbedTemperature(g, b, 2, day) : undefined,
  )
}
