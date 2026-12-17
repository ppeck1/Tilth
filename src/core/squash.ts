import type { Bed, Garden, Command } from './types.ts'
import type { RecordEvent } from './journal.ts'
import { accessibleBlooms, visitors } from './seedSaving.ts'
import { FREEZING_F, weather } from './weather.ts'

// A loaned, established pot occupies an empty bed for one pair of flowers.
// There is no seed packet, saleable stock or simulated nutrient uptake.
// Timing and visit thresholds are game rules, not yield predictions.
export const PICK_DAY = 3
export const LAST_PICK = 5
export function squashVisit(g: Garden, b: Bed) {
  return Boolean(b.squash?.stage === 'open' && accessibleBlooms(g, b) && visitors(g).bees)
}

function log(g: Garden, b: Bed, record: RecordEvent, text: string, morning = false) {
  record('squash', 'Plot ' + (g.beds.indexOf(b) + 1) + ' · Squash · ' + text, {
    bedId: b.id,
    ...(morning ? { when: 'morning' as const } : {}),
  })
}

export function tendSquash(g: Garden, c: Extract<Command, { type: 'squash' }>, record: RecordEvent) {
  const b = g.beds.find((b) => b.id === c.bedId)
  if (!g.lifelike || !b) throw Error('Choose a plot in a garden with variable seasons.')
  const s = b.squash
  if (c.step === 'start') {
    if (s || b.plant || b.plants?.length) throw Error('Choose an empty plot for the squash trial.')
    b.squash = { stage: 'bud', opened: g.day + 1 }
    log(g, b, record, 'Placed a potted summer squash. Check both buds tomorrow morning.')
    return
  }
  if (!s) throw Error('Start a squash trial here first.')
  if (c.step === 'finish') {
    delete b.squash
    log(g, b, record, 'Returned the trial pot.')
  } else if (c.step === 'brush') {
    if (s.stage !== 'open' || s.pollen || s.opened !== g.day)
      throw Error('Use a fresh pair of open flowers.')
    if (b.mesh) throw Error('Remove the mesh before reaching the flowers.')
    b.squash = { ...s, pollen: 'brush' }
    log(g, b, record, 'Brushed pollen from anther to stigma this morning.', true)
  } else if (c.step === 'cut') {
    if (s.stage !== 'ready') throw Error('Wait for a tender fruit before cutting.')
    if (b.mesh) throw Error('Remove the mesh before cutting the fruit.')
    b.squash = { ...s, stage: 'picked' }
    log(g, b, record, 'Cut one tender zucchini for the trial. No stock added.')
  } else throw Error('Choose a squash trial action.')
}

// Called just after the calendar advances, before any of the other blooms change.
// All state replacements are immutable so previous saves retain the exact stage.
export function advanceSquash(g: Garden, record: RecordEvent) {
  const morning = { ...g, day: g.day - 1 }
  for (const b of g.beds) {
    const s = b.squash
    if (!s || s.stage === 'picked' || s.stage === 'failed') continue
    if (weather(g, morning.day).low <= FREEZING_F) {
      b.squash = { ...s, stage: 'failed', loss: 'frost' }
      log(g, b, record, 'A freeze ended the outdoor trial.')
    } else if (s.stage === 'bud') {
      b.squash = { ...s, stage: 'open' }
      log(g, b, record, 'Both flowers opened. Transfer pollen this morning or leave them to bees.', true)
    } else if (s.stage === 'open') {
      const pollen = s.pollen ?? (squashVisit(morning, b) ? 'bees' : undefined)
      if (pollen) {
        b.squash = { ...s, stage: 'set', pollen }
        log(g, b, record, 'Fruit set after ' + (pollen === 'bees' ? 'a bee visit.' : 'hand pollination.'))
      } else {
        b.squash = { ...s, stage: 'failed', loss: 'missed' }
        log(g, b, record, 'No pollen reached the female flower. The tiny squash stopped growing.')
      }
    } else if (s.stage === 'set' && g.day - s.opened >= PICK_DAY) {
      b.squash = { ...s, stage: 'ready' }
      log(g, b, record, 'One tender zucchini is ready. Cut the stem.')
    } else if (s.stage === 'ready' && g.day - s.opened > LAST_PICK) {
      b.squash = { ...s, stage: 'failed', loss: 'overgrown' }
      log(g, b, record, 'The zucchini grew past the tender picking stage.')
    }
  }
}
