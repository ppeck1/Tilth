import { initializeReserves } from './soilReserve.ts'
import { ageGarden } from './aging.ts'
import { deliverEquipment, hardware, hasMeter } from './hardware.ts'
import { logPlot } from './memory.ts'
import { sell } from './sales.ts'
import { groundReceipt, verifyGround, settleSeeds, recruit, welcome } from './volunteers.ts'
import { advanceColonies } from './ecology.ts'
import { advanceFlowers, tendFlowers } from './flowers.ts'
import { tendSquash, advanceSquash } from './squash.ts'
import { saveFromPlant, seedSnapshot, progressSeeds } from './seedSaving.ts'
import { initializeMinerals } from './nutrients.ts'
import { initializeSoilLife } from './soilLife.ts'
import { storeSeeds } from './seedLife.ts'
import { setRoutine, waterByPlan } from './routines.ts'
import { pour } from './watering.ts'
import { convertPlant } from './development.ts'
import { tend } from './beds.ts'
import { growOvernight } from './growth.ts'
import { beginsSeason } from './calendar.ts'
import { deliverOrders, shop } from './household.ts'
import { journalFor } from './journal.ts'
import { isGardenerLook } from './look.ts'
import { inspect } from './observations.ts'
import { message } from './neighbors.ts'
import { pull } from './weeds.ts'
import { assistTrays, trayCare, tendTrays } from './trays.ts'
import { expand } from './placement.ts'
import { care, tendJars } from './care.ts'
import type { Command, Garden, GardenOptions } from './types.ts'

export const SIMULATION_VERSION = '9.0.0'

function validId(id: unknown): id is string {
  return typeof id === 'string' && /^[A-Za-z0-9_.:-]{1,96}$/.test(id)
}

export function createGarden({
  worldId,
  name,
  region,
  soil,
  look,
  layout,
  seedbeds,
  seasonal,
  living,
  memory,
  ecology,
  flowers,
  lifelike,
  longevity,
  stewardship,
  resilient,
}: GardenOptions): Garden {
  if (resilient !== undefined && (resilient !== true || !stewardship))
    throw Error('Soil resilience requires Living Garden.')
  if (stewardship !== undefined && (stewardship !== true || !longevity))
    throw Error('Living Garden needs living seasons.')
  if (longevity !== undefined && (longevity !== true || !lifelike))
    throw Error('Living seasons require variable seasons.')
  if (lifelike !== undefined && (lifelike !== true || !flowers))
    throw Error('Growing seasons require a flower garden.')
  if (flowers !== undefined && (flowers !== true || !ecology))
    throw new Error('Garden flowers require living insects.')
  if (ecology !== undefined && (ecology !== true || !memory))
    throw new Error('Living insects require Garden Memory.')
  if (memory !== undefined && (memory !== true || !living))
    throw new Error('Garden memory requires living soil.')
  if (living !== undefined && (living !== true || !seasonal))
    throw new Error('Living soil requires seasonal timing.')
  if (seasonal !== undefined && (!seedbeds || seasonal !== true))
    throw new Error('Seasonal timing requires seedbeds.')
  if (seedbeds !== undefined && (!layout || seedbeds !== true))
    throw new Error('Seedbeds require plot positions.')
  if (layout !== undefined && (layout !== 'plots' || !soil))
    throw new Error('Choose a valid garden layout and soil.')
  if (soil !== undefined && soil !== 'sand' && soil !== 'loam' && soil !== 'clay')
    throw new Error('Unknown soil texture.')
  if (look !== undefined && !isGardenerLook(look)) throw new Error('Invalid gardener appearance.')
  if (!validId(worldId)) throw new Error('Invalid garden ID.')
  if (region !== 'columbus' && region !== 'orlando') throw new Error('Choose Columbus or Orlando.')
  if (typeof name !== 'string' || name.length > 64 || /[\u0000-\u001f\u007f]/.test(name)) {
    throw new Error('Choose a garden name up to 64 characters long.')
  }
  return {
    worldId,
    ...(resilient ? { resilient } : {}),
    ...(stewardship ? { stewardship, stewardshipStart: 1 } : {}),
    ...(longevity ? { longevity, biologyStart: 1 } : {}),
    ...(lifelike ? { lifelike, seasonStart: 1 } : {}),
    ...(flowers ? { flowers } : {}),
    ...(ecology ? { ecology } : {}),
    ...(memory ? { memory } : {}),
    ...(living ? { living, stock: {}, samples: [], purchases: [] } : {}),
    ...(seasonal ? { seasonal } : {}),
    ...(seedbeds ? { seedbeds, trays: [] } : {}),
    ...(layout ? { layout, cuttings: [] } : {}),
    ...(soil ? { soil } : {}),
    ...(look ? { look: { ...look } } : {}),
    name: name.trim() || 'My Garden',
    region,
    revision: 0,
    day: 1,
    phase: 'morning',
    coins: 250,
    beds: [],
    orders: [],
    lots: [],
    journal: [],
    commands: [],
  }
}

// Keep unknown payload fields out of the receipt log. Each rule validates
// values and references against the current world before committing an action.
const commandFields: Record<Command['type'], readonly string[]> = {
  lifelike: [],
  longevity: [],
  stewardship: [],
  resilient: [],
  storeSeeds: ['lotId'],
  sell: ['source', 'stockId', 'quantity'],
  build: ['kind', 'x', 'y', 'rotated'],
  order: ['productId', 'quantity', 'dueDay'],
  cancel: ['orderId'],
  claimSeeds: [],
  plant: ['bedId', 'lotId', 'spot', 'count', 'when'],
  memory: [],
  ecology: [],
  flowers: [],
  flower: ['bedId', 'plantingId', 'headId', 'care', 'override'],
  deadhead: ['bedId', 'plantingId', 'headIds'],
  squash: ['bedId', 'step'],
  reserveSeed: ['bedId', 'plantingId'],
  saveSeed: ['bedId', 'plantingId'],
  logPlot: ['bedId', 'note'],
  applyProduct: ['bedId', 'item'],
  thin: ['bedId', 'plantingId'],
  snip: ['bedId', 'plantingIds'],
  snipShoots: ['bedId', 'plantingId', 'shoots', 'root'],
  handPick: ['bedId', 'plantingId', 'count'],
  adopt: [],
  season: [],
  living: [],
  purchase: ['item'],
  refund: ['orderId'],
  equip: ['bedId', 'item', 'install'],
  sample: ['bedId', 'lab'],
  welcome: ['bedId', 'plantingId'],
  castings: ['bedId'],
  routine: ['bedId', 'routine'],
  startTray: ['lotId', 'cell'],
  harden: ['trayId', 'hours', 'light'],
  trayCare: ['trayId', 'care'],
  water: ['bedId', 'when'],
  pour: ['bedId', 'when', 'doses', 'source'],
  harvest: ['bedId', 'plantingId'],
  expand: ['manual'],
  clear: ['bedId', 'plantingId', 'roots', 'tops', 'wild'],
  soil: ['bedId', 'care', 'wild'],
  prune: ['bedId', 'plantingId', 'shoot', 'root'],
  refresh: ['cuttingId'],
  inspect: ['bedId', 'plantingId'],
  message: ['topic'],
  weed: ['bedId'],
  outfit: ['look'],
  endDay: ['wild'],
}

function commit(state: Garden, command: Command) {
  if (
    !command ||
    !validId(command.id) ||
    typeof command.type !== 'string' ||
    !Object.hasOwn(commandFields, command.type) ||
    Object.keys(command).some(
      (key) => key !== 'id' && key !== 'type' && !commandFields[command.type].includes(key),
    )
  ) {
    throw new Error('Unrecognized garden action.')
  }
  const record = journalFor(state, command.id)
  verifyGround(state, command)
  if (
    (command.type === 'plant' || (command.type === 'soil' && command.care === 'till')) &&
    state.beds.find((b) => b.id === command.bedId)?.squash
  )
    throw Error('Finish the squash trial before planting or tilling this plot.')
  switch (command.type) {
    case 'squash':
      tendSquash(state, command, record)
      break
    case 'storeSeeds':
      storeSeeds(state, command.lotId, record)
      break
    case 'resilient':
      if (!state.stewardship || state.resilient) throw Error('Choose an earlier Living Garden.')
      state.resilient = true
      for (const b of state.beds) initializeReserves(state, b)
      record(
        'resilient',
        'Opened a new copy with slow soil reserves. Earlier samples and harvests stay as recorded.',
      )
      break
    case 'stewardship':
      if (!state.longevity || state.stewardship) throw Error('Choose an earlier living seasons garden.')
      state.stewardship = true
      state.stewardshipStart = state.day + 1
      record(
        'stewardship',
        'Opened a Living Garden copy. Earlier reports, harvests and sowings are preserved.',
      )
      break
    case 'longevity':
      if (state.longevity || !state.lifelike) throw Error('Choose a garden with variable seasons.')
      state.longevity = true
      state.biologyStart = state.day + 1
      record('longevity', 'Started living seasons. Existing plants and produce begin aging today.')
      break
    case 'lifelike':
      if (state.lifelike || !state.flowers) throw Error('Choose a garden with the original seasons.')
      state.lifelike = true
      for (const b of state.beds) initializeSoilLife(state, b)
      state.seasonStart = state.day + 1
      record('lifelike', 'Started variable seasons. Earlier harvests and weather are preserved.')
      break
    case 'sell':
      sell(state, command, record)
      break
    case 'flowers':
      if (!state.ecology || state.flowers)
        throw new Error('Choose an earlier garden with living insects.')
      state.flowers = true
      record(
        'flowers',
        'Garden Zinnia is now available at the nursery. Existing plants and observations stay as recorded.',
      )
      break
    case 'flower':
    case 'deadhead':
      tendFlowers(state, command, record)
      break
    case 'ecology':
      if (!state.memory || state.ecology) throw new Error('Choose an earlier Garden Memory save.')
      state.ecology = true
      record(
        'ecology',
        'Living insects start today on radishes. Earlier scouting exercises stay in your notes.',
      )
      break
    case 'reserveSeed':
    case 'saveSeed':
      saveFromPlant(state, command, record)
      break
    case 'memory': {
      if (!state.living || state.memory) throw new Error('Choose an earlier living soil garden.')
      state.memory = true
      for (const b of state.beds) initializeMinerals(b)
      record(
        'memory',
        'Opened a Garden Memory copy. Phosphorus and potassium start today. Earlier samples and action times stay as recorded.',
      )
      break
    }
    case 'logPlot':
      if (!state.memory) throw new Error('Open a Garden Memory copy first.')
      logPlot(state, command, record)
      break
    case 'living': {
      if (state.living || !state.seasonal) throw new Error('Choose an earlier seasonal garden.')
      state.living = true
      state.stock = {}
      state.purchases = []
      state.samples = []
      let paused = false
      for (const b of state.beds) {
        b.living = true
        if (b.routine?.mode === 'threshold') {
          delete b.routine
          paused = true
        }
      }
      record(
        'living',
        'Opened a living soil copy. Earlier entries keep their previous rules.' +
          (paused
            ? ' Watering by threshold is now manual until you buy a water meter and reset the routine.'
            : ''),
      )
      break
    }
    case 'applyProduct':
    case 'purchase':
    case 'refund':
    case 'equip':
    case 'castings':
    case 'sample':
      hardware(state, command, record)
      break
    case 'season':
      if (!state.seedbeds || state.seasonal)
        throw new Error('Choose a seedbed garden without seasonal timing.')
      state.seasonal = true
      for (const b of state.beds) {
        b.seasonal = true
        for (const p of b.plants!) convertPlant(p)
      }
      record(
        'season',
        'Opened a seasonal copy. Existing crops carry their growth stage forward. Earlier results used accelerated timing. Watering starts on manual.',
      )
      break
    case 'routine':
      if (command.routine?.mode === 'threshold' && !hasMeter(state))
        throw new Error('A water meter is required for a moisture threshold.')
      setRoutine(state, command.bedId, command.routine, record)
      break
    case 'adopt':
      if (!state.layout || state.seedbeds) throw new Error('This garden cannot adopt seedbeds.')
      state.seedbeds = true
      state.trays = []
      for (const b of state.beds) {
        b.seedbed = true
        if (b.mulch) b.mulchedDay = state.day
        for (const p of b.plants!) if (p.stage === 'ready') p.readyDay = state.day
      }
      record(
        'adopt',
        'Opened a seedbed copy. New growth rules begin today. Earlier observations are preserved.',
      )
      break
    case 'startTray':
    case 'trayCare':
    case 'harden':
      trayCare(state, command, record)
      break
    case 'expand':
      expand(state, command.manual, record)
      break
    case 'thin':
    case 'snip':
    case 'snipShoots':
    case 'handPick':
    case 'clear':
    case 'prune':
    case 'refresh':
    case 'soil':
      care(state, command, record)
      break
    case 'welcome':
      welcome(state, command.bedId, command.plantingId, record)
      break
    case 'weed':
      pull(state, command.bedId, record)
      break
    case 'inspect':
      inspect(state, command.bedId, command.plantingId, record)
      break
    case 'message':
      message(state, command.topic, record)
      break
    case 'outfit':
      if (!isGardenerLook(command.look)) throw new Error('Invalid gardener appearance.')
      state.look = { ...command.look }
      record('outfit', 'Changed clothes at the wardrobe.')
      break
    case 'pour':
      pour(state, command, record)
      break
    case 'build':
    case 'plant':
    case 'water':
    case 'harvest':
      tend(state, command, record)
      if (command.type === 'build' && state.memory) initializeMinerals(state.beds.at(-1)!)
      if (command.type === 'build' && state.lifelike) initializeSoilLife(state, state.beds.at(-1)!)
      if (command.type === 'build' && state.resilient) initializeReserves(state, state.beds.at(-1)!)
      break
    case 'order':
    case 'cancel':
    case 'claimSeeds':
      shop(state, command, record)
      break
    case 'endDay': {
      if (state.stewardship) assistTrays(state, record)
      if (state.seasonal) waterByPlan(state, record)
      if (command.wild) settleSeeds(state, record)
      const flowers = state.memory ? seedSnapshot(state) : undefined
      state.day++
      if (state.lifelike) advanceSquash(state, record)
      growOvernight(state, record)
      if (flowers) progressSeeds(state, flowers, record)
      if (state.flowers && flowers) advanceFlowers(state, flowers.open, record)
      if (state.longevity) ageGarden(state, record)
      if (state.ecology) advanceColonies(state, record)
      if (command.wild) recruit(state, record)
      tendJars(state, record)
      if (state.lifelike) tendTrays(state, record)
      deliverOrders(state, record)
      if (state.living) deliverEquipment(state, record)
      if (beginsSeason(state.day)) {
        state.coins += 30
        record('allowance', 'Received 30 coins for the new season.')
      }
      break
    }
  }
  state.commands.push(receipt(command))
  state.revision++
}

function receipt(command: Command): Command {
  switch (command.type) {
    case 'pour':
      return { ...command, doses: [...command.doses] }
    case 'snip':
      return { ...command, plantingIds: [...command.plantingIds] }
    case 'snipShoots':
      return { ...command, shoots: [...command.shoots] }
    case 'deadhead':
      return command.headIds ? { ...command, headIds: [...command.headIds] } : { ...command }
    case 'routine':
      return { ...command, routine: { ...command.routine } }
    case 'outfit':
      return { ...command, look: { ...command.look } }
    case 'plant':
      if (command.spot) return { ...command, spot: { ...command.spot } }
  }
  return { ...command }
}

// A retry returns the original snapshot. Rules only see private working
// copies, so failed transactions never affect the caller or a prior save.
export function applyCommand(state: Garden, command: Command): Garden {
  if (state.commands.some((prior) => prior.id === command.id)) return state
  const next: Garden = {
    ...state,
    beds: state.beds.map((bed) => ({
      ...bed,
      ...(bed.life ? { life: { ...bed.life } } : {}),
      ...(bed.fallen ? { fallen: bed.fallen.map((s) => ({ ...s })) } : {}),
      plant: bed.plant ? { ...bed.plant } : null,
      ...(bed.waterCells ? { waterCells: bed.waterCells.map((cell) => ({ ...cell })) } : {}),
      ...(bed.phosphorus ? { phosphorus: { ...bed.phosphorus }, potassium: { ...bed.potassium! } } : {}),
      ...(bed.plants
        ? {
            plants: bed.plants.map((p) => ({
              ...p,
              ...(p.trusses ? { trusses: { ...p.trusses } } : {}),
              ...(p.heads ? { heads: p.heads.map((h) => ({ ...h })) } : {}),
            })),
            nutrition: { ...bed.nutrition! },
          }
        : {}),
    })),
    ...(state.living
      ? {
          stock: { ...state.stock },
          purchases: state.purchases!.map((p) => ({ ...p })),
          samples: [...state.samples!],
        }
      : {}),
    ...(state.trays ? { trays: state.trays.map((t) => ({ ...t })) } : {}),
    ...(state.cuttings ? { cuttings: state.cuttings.map((c) => ({ ...c })) } : {}),
    orders: state.orders.map((order) => ({ ...order })),
    lots: state.lots.map((lot) => ({ ...lot })),
    commands: [...state.commands],
    journal: [...state.journal],
  }
  commit(next, groundReceipt(state, command))
  return next
}

function matches(expected: unknown, actual: unknown): boolean {
  if (expected === actual) return true
  if (!expected || !actual || typeof expected !== 'object' || typeof actual !== 'object') return false
  if (Array.isArray(expected) !== Array.isArray(actual)) return false
  return (
    Object.keys(expected).length === Object.keys(actual).length &&
    Object.entries(expected).every(
      ([key, value]) =>
        Object.hasOwn(actual, key) && matches(value, (actual as Record<string, unknown>)[key]),
    )
  )
}

// Regenerate a clean world from accepted commands, never replaying into the
// supplied snapshot. A correct checksum alone cannot legitimize invented lots,
// impossible overlaps, fabricated receipts, or modified journal text.
export function validateGarden(
  value: unknown,
  legacy: boolean | 'v2' | 'v3' | 'v4' | 'v5' | 'v6' | 'v7' | 'v8' = false,
  rebuildJournal = false,
  capture?: (state: Garden) => void,
): Garden {
  if (!value || typeof value !== 'object') throw new Error('Missing garden data.')
  const data = value as Garden
  if (!Array.isArray(data.commands) || data.commands.length !== data.revision)
    throw Error('Missing or inconsistent garden action history.')
  const upgrade = data.commands.find((c) => c?.type === 'expand')
  const adopt = data.commands.some((c) => c?.type === 'adopt')
  const living = data.commands.some((c) => c?.type === 'living')
  const memory = data.commands.some((c) => c?.type === 'memory')
  const ecology = data.commands.some((c) => c?.type === 'ecology')
  const flowers = data.commands.some((c) => c?.type === 'flowers')
  const lifelike = data.commands.some((c) => c?.type === 'lifelike')
  const season = data.commands.some((c) => c?.type === 'season')
  const edition = legacy === true ? 1 : legacy ? Number(legacy.slice(1)) : 9
  if (
    legacy &&
    (flowers ||
      data.flowers !== undefined ||
      data.commands.some(
        (c) => c?.type === 'snip' || c?.type === 'snipShoots' || c?.type === 'handPick',
      ) ||
      (edition < 8 && (ecology || data.ecology !== undefined)) ||
      (edition < 7 && (memory || data.memory !== undefined)) ||
      (edition < 6 && (living || data.living !== undefined)) ||
      (edition < 5 && (season || data.seasonal !== undefined)) ||
      (edition < 4 && (data.seedbeds !== undefined || adopt)) ||
      (edition < 3 && (data.layout !== undefined || upgrade)))
  )
    throw new Error('New features in an older save.')
  const replay = createGarden({
    ...data,
    layout: upgrade ? undefined : data.layout,
    soil: upgrade?.manual ? undefined : data.soil,
    seedbeds: adopt ? undefined : data.seedbeds,
    seasonal: season ? undefined : data.seasonal,
    living: living ? undefined : data.living,
    memory: memory ? undefined : data.memory,
    ecology: ecology ? undefined : data.ecology,
    flowers: flowers ? undefined : data.flowers,
    resilient: data.commands.some((c) => c?.type === 'resilient') ? undefined : data.resilient,
    stewardship: data.commands.some((c) => c?.type === 'stewardship') ? undefined : data.stewardship,
    longevity: data.commands.some((c) => c?.type === 'longevity') ? undefined : data.longevity,
    lifelike: lifelike ? undefined : data.lifelike,
  })
  if (
    legacy === true &&
    (data.soil ||
      data.look ||
      data.commands.some((c) => ['message', 'inspect', 'outfit', 'weed'].includes(c?.type)))
  )
    throw new Error('New features in an older save.')
  capture?.(replay)
  const seen = new Set<string>()
  for (const command of data.commands) {
    if (seen.has(command?.id)) throw new Error('Duplicate action in garden history.')
    commit(replay, command)
    capture?.(replay)
    seen.add(command.id)
  }
  if (rebuildJournal && (edition < 7 || !data.memory || Object.hasOwn(data, 'journal')))
    throw new Error('Invalid compact garden.')
  if (!matches(replay, rebuildJournal ? { ...data, journal: replay.journal } : data))
    throw new Error('Garden data does not match its history. Try another backup.')
  return replay
}
