import { weather } from './weather.ts'
import { assessExposure, exposurePlan, HARDENING_DAYS, OUTDOOR_LIGHT } from './hardening.ts'
import { seedLife } from './seedLife.ts'
import type { Garden, Command, Tray } from './types.ts'
import type { RecordEvent } from './journal.ts'

// Protected starts use their own conditions, separate from outdoor rates.
export const TRAY_CELLS = 6
export const TRAY_DAYS = 4
export const OUTINGS = 3
export const trayDays = (g: Garden) => (g.seasonal ? 28 : TRAY_DAYS)
export const trayOutings = (g: Garden) => (g.stewardship ? HARDENING_DAYS : OUTINGS)
// These thresholds are simulation choices, not survival probabilities.
const LEG_UP = 5
const SMALL_POT_DAYS = 49
const LARGE_POT_DAYS = 84
const STRESS_LIMIT = 3
const SPROUT_DAY = 7
const TRUE_LEAF_DAY = 14
// Legacy seasonal gardens keep their three visits a week apart.
export function trayStatus(g: Garden, tray: Tray) {
  const age = g.day - tray.started
  const growth = Math.max(0, age - (tray.stalled ?? 0) - (tray.lag ?? 0))
  const nights = trayDays(g) - growth
  const dry = tray.moisture === 0
  const wet = tray.moisture === 3
  const atRisk = (dry || wet) && (tray.stress ?? 0) + 1 >= STRESS_LIMIT
  const leggy = (tray.weakLight ?? 0) >= LEG_UP
  const bound = !!g.lifelike && growth >= (tray.largerPot ? LARGE_POT_DAYS : SMALL_POT_DAYS)
  const repot = !!g.lifelike && !tray.largerPot && growth >= TRUE_LEAF_DAY
  const next = tray.lastOuting === undefined ? 0 : tray.lastOuting + 7 - g.day
  const plan = g.stewardship ? exposurePlan(g, tray) : undefined
  const high = plan?.high ?? weather(g, g.day).high
  const wait = dry
    ? 'Water before hardening'
    : wet
      ? 'Drain before hardening'
      : nights > 0
        ? `${nights} more night${nights === 1 ? '' : 's'} indoors`
        : tray.lastOuting === g.day
          ? 'Already out today'
          : plan
            ? (tray.recoverUntil ?? 0) > g.day
              ? 'Rest indoors today'
              : plan.pause
            : g.seasonal && next > 0
              ? `Next step in ${next} day${next === 1 ? '' : 's'}`
              : high < 55 || high > 85
                ? `${high}°F high · Wait for 55–85°F`
                : ''
  return {
    wait,
    age,
    growth,
    dry,
    wet,
    atRisk,
    leggy,
    bound,
    repot,
    step: plan
      ? OUTDOOR_LIGHT[plan.light]
      : ['Sheltered shade', 'Morning light', 'Longer sun'][tray.outings],
    plan,
  }
}

// Resolve yesterday's care in each pot. With no manual settings, old pots
// retain automatic moisture and a grow light. Previous saves keep old timing.
export function tendTrays(g: Garden, record: RecordEvent) {
  if (!g.trays?.length) return
  g.trays = g.trays.filter((t) => {
    const { growth, dry, wet, atRisk } = trayStatus(g, t)
    const previousGrowth = growth - 1
    const prefix = 'Shed tray · Cell ' + t.cell + ' · '
    const refs = { lotId: t.lotId, productId: 'italian-roma-bush-seed' as const }
    if (atRisk) {
      record(
        'loss',
        prefix + (dry ? 'The pot dried out.' : 'The pot stayed waterlogged.') + ' Start lost.',
        refs,
      )
      return false
    }
    if (dry || wet) {
      t.stress = (t.stress ?? 0) + 1
      t.stalled = (t.stalled ?? 0) + 1
    } else {
      delete t.stress
      if (t.dim && growth > SPROUT_DAY) {
        t.weakLight = (t.weakLight ?? 0) + 1
        if (t.weakLight % 2 === 0) t.stalled = (t.stalled ?? 0) + 1
        if (t.weakLight === LEG_UP)
          record('trayCare', prefix + 'Long, thin stem after several days in weak light.', refs)
      }
    }
    if (t.manual && t.moisture) t.moisture--
    const now = trayStatus(g, t)
    if (now.growth <= previousGrowth) return true
    if (t.dormant && now.growth >= SPROUT_DAY) {
      record('loss', prefix + 'No emergence after a week of suitable conditions. Try another seed.', {
        ...refs,
        unknownGermination: true,
      })
      return false
    }
    if (now.growth === SPROUT_DAY) record('trayCare', prefix + 'Roma sprouted.', refs)
    if (now.growth === (t.largerPot ? LARGE_POT_DAYS : SMALL_POT_DAYS))
      record('trayCare', prefix + 'Roots are circling the pot.', refs)
    return true
  })
}

function adjust(g: Garden, tray: Tray, care: Extract<Command, { type: 'trayCare' }>['care']) {
  if (!g.lifelike) throw Error('Use a current garden for manual tray care.')
  if (g.stewardship && care === 'assistHardening' && !tray.autoHarden) {
    tray.autoHarden = true
    return 'Assisted hardening on. Tilth will take this pot outside on suitable days.'
  }
  if (g.stewardship && care === 'manualHardening' && tray.autoHarden) {
    delete tray.autoHarden
    return 'Hardening by hand. Choose the next outing yourself.'
  }
  const { wet, dry, repot } = trayStatus(g, tray)
  if (care === 'manual' && !tray.manual) {
    tray.manual = true
    tray.moisture = 2
    return 'Watering by hand.'
  }
  if (care === 'assist' && tray.manual) {
    delete tray.manual
    delete tray.moisture
    delete tray.stress
    return 'Automatic watering resumed.'
  }
  if (care === 'water' && tray.manual && !wet) {
    tray.moisture = tray.moisture === 2 ? 3 : 2
    if (dry) delete tray.stress
    return tray.moisture === 3 ? 'Water pooling. Drain the pot.' : 'Watered by hand.'
  }
  if (care === 'drain' && wet) {
    tray.moisture = 2
    delete tray.stress
    return 'Drained the excess.'
  }
  if (care === 'shade' && !tray.dim) {
    tray.dim = true
    return 'Moved to the dim shelf.'
  }
  if (care === 'lamp' && tray.dim) {
    delete tray.dim
    return 'Moved under the grow light.'
  }
  if (care === 'repot' && repot) {
    tray.largerPot = true
    return 'Moved to a larger pot.'
  }
  throw Error('Choose an available care action for this pot.')
}

export function trayCare(
  g: Garden,
  c: Extract<Command, { type: 'startTray' | 'harden' | 'trayCare' }>,
  record: RecordEvent,
) {
  if (!g.seedbeds || !g.trays) throw new Error('Open a seedbed garden first.')
  if (c.type === 'startTray') {
    const lot = g.lots.find((l) => l.id === c.lotId)
    if (
      !lot ||
      lot.productId !== 'italian-roma-bush-seed' ||
      !lot.remaining ||
      g.trays.length >= TRAY_CELLS
    )
      throw new Error('Choose a Roma seed and an empty tray cell.')
    // Older receipts used the first available cell. An explicit choice must
    // still be empty when the command runs, including during save replay.
    let cell = c.cell
    if (cell === undefined) {
      cell = 1
      while (g.trays.some((t) => t.cell === cell)) cell++
    } else if (
      !Number.isInteger(cell) ||
      cell < 1 ||
      cell > TRAY_CELLS ||
      g.trays.some((t) => t.cell === cell)
    )
      throw new Error('Choose an empty tray cell.')
    lot.remaining--
    g.trays.push({ cell, id: c.id, lotId: lot.id, started: g.day, outings: 0 })
    if (g.lifelike) {
      const { viable, lag } = seedLife(g, lot, lot.remaining)
      const t = g.trays.at(-1)!
      if (!viable) t.dormant = true
      else if (lag) t.lag = lag
    }
    record(
      'startTray',
      g.seasonal
        ? 'Started one Roma seed under cover. Begin gradual exposure after four weeks.'
        : 'Started one Roma seed in a protected cell. Return in four nights to begin hardening off.',
      { lotId: lot.id, productId: lot.productId },
    )
    return
  }
  const tray = g.trays.find((t) => t.id === c.trayId)
  if (!tray) throw new Error('Choose an indoor start.')
  if (c.type === 'trayCare') {
    const result = adjust(g, tray, c.care)
    record('trayCare', `Shed tray · Cell ${tray.cell} · ${result}`, {
      lotId: tray.lotId,
      productId: 'italian-roma-bush-seed',
    })
    return
  }
  outing(g, tray, record, c)
}

// Resolve the same day's weather and pot state just before advancing time.
// A manual outing always takes precedence, even if help was toggled later.
export function assistTrays(g: Garden, record: RecordEvent) {
  if (!g.stewardship) return
  for (const tray of g.trays ?? []) if (tray.autoHarden) outing(g, tray, record)
}

function outing(
  g: Garden,
  tray: Tray,
  record: RecordEvent,
  choice?: Extract<Command, { type: 'harden' }>,
) {
  const { wait, step, leggy, bound, plan } = trayStatus(g, tray)
  if (!choice && wait) return
  if (wait) throw new Error(wait)
  let summary = ''
  const auto = !choice ? { automatic: true as const } : {}
  if (plan) {
    const { hours = plan.hours, light = plan.light } = choice ?? {}
    const result = assessExposure(plan, hours, light)
    summary = `Cell ${tray.cell} · ${choice ? 'By hand' : 'Assisted'} · ${hours} h · ${OUTDOOR_LIGHT[light]} · ${plan.high}°F high · ${plan.wind}. `
    if (result !== 'progress') {
      tray.lastOuting = g.day
      if (result === 'rest') tray.recoverUntil = g.day + 2
      record(
        'harden',
        summary +
          (result === 'rest'
            ? 'Too much exposure. Rest indoors tomorrow, then retry this step.'
            : 'Too little exposure. Repeat this step another day.'),
        { lotId: tray.lotId, ...auto },
      )
      return
    }
    delete tray.recoverUntil
    summary += `Step ${tray.outings + 1}/${HARDENING_DAYS}. `
  } else if (choice?.hours !== undefined || choice?.light !== undefined) {
    throw Error('Use a Living Garden to choose outdoor hours and light.')
  }
  tray.lastOuting = g.day
  tray.outings++
  if (tray.outings === trayOutings(g)) {
    const trayStress = 2 * (Number(leggy) + Number(bound))
    g.lots.push({
      id: tray.id,
      productId: 'italian-roma-bush-start',
      source: 'tray',
      ...(trayStress
        ? {
            trayStress,
            label:
              'Indoor tray · ' + [leggy && 'Leggy', bound && 'Crowded roots'].filter(Boolean).join(' · '),
          }
        : {}),
      parentId: tray.lotId,
      remaining: 1,
      receivedDay: g.day,
    })
    g.trays = g.trays!.filter((t) => t.id !== tray.id)
    record(
      'harden',
      summary +
        'Roma hardened off. Collect the start from the shed when frost risk has passed.' +
        (trayStress ? ' Allow extra settling time for this stressed start.' : ''),
      {
        lotId: tray.id,
        productId: 'italian-roma-bush-start',
        ...auto,
      },
    )
  } else
    record('harden', (summary || `Roma · ${step}. `) + 'Returned to shelter for the night.', {
      lotId: tray.lotId,
      ...auto,
    })
}
