// Node 24: node tools/garden-trials.mjs [--accelerated | --seasonal] [--watering]
// Exercise the same public commands across versions and replay every save.
import {
  applyCommand,
  createGarden,
  dateLabel,
  routineLabel,
  weather,
  validateGarden,
} from '../src/core/index.ts'
import { parseArgs } from 'node:util'
const {
  values: { accelerated, seasonal, watering },
} = parseArgs({
  options: {
    accelerated: { type: 'boolean' },
    seasonal: { type: 'boolean' },
    watering: { type: 'boolean' },
  },
})
if (accelerated && (watering || seasonal))
  throw new Error('Select --accelerated on its own for the historic v4 trial.')
const living = !accelerated && !seasonal
const limit = accelerated ? 20 : 180
const radish = 'cherry-belle-seed'
const tomato = 'italian-roma-bush-start'

function trial({
  region = 'orlando',
  soil = 'loam',
  day = 2,
  productId = radish,
  gap,
  depthIn = productId === tomato ? 1 : 0.5,
  water = true,
  routine,
  seeds = 1,
  thin = false,
}) {
  let g = createGarden({
    worldId: 'review',
    name: 'Planting comparison',
    region,
    layout: 'plots',
    seedbeds: true,
    seasonal: accelerated ? undefined : true,
    living: living ? true : undefined,
    memory: living ? true : undefined,
    soil,
  })
  function act(c, id = 'step-' + g.revision) {
    g = applyCommand(g, { ...c, id })
  }
  const bedId = 'plot'
  const sleep = () => act({ type: 'endDay' })
  while (g.day < day - 1) sleep()
  act({ type: 'build', kind: 'native', x: 0, y: 0, rotated: false }, bedId)
  act({ type: 'order', productId, quantity: 1 }, 'lot')
  if (living && routine?.mode === 'threshold') act({ type: 'purchase', item: 'meter' })
  sleep()
  for (const xIn of gap ? [12, 12 + gap] : [12])
    act({ type: 'plant', bedId, lotId: 'lot', count: seeds, spot: { xIn, yIn: 12, depthIn } })
  if (routine) act({ type: 'routine', bedId, routine })
  let minimum = Infinity
  let maximum = -Infinity
  while (g.day - day < limit && g.beds[0].plants.some((p) => p.stage !== 'ready')) {
    if (thin && g.beds[0].plants.filter((p) => p.stage === 'sprout').length > 1)
      act({ type: 'thin', bedId, plantingId: g.beds[0].plants[1].id })
    const { high, low } = weather(g, g.day)
    minimum = Math.min(minimum, low)
    maximum = Math.max(maximum, high)
    if (water && !routine) act({ type: 'water', bedId })
    sleep()
  }
  validateGarden(g)
  const count = (type, value) => g.journal.filter((e) => e[type] === value).length
  const ready = g.beds[0].plants.filter((p) => p.stage === 'ready')
  const qualities = new Set(ready.map((p) => p.quality ?? 'full'))
  return {
    ...(routine
      ? { soil, routine: routineLabel(g.beds[0]), automatic: count('automatic', true) }
      : gap
        ? { soil, gapIn: gap, water: water ? 'daily' : 'rain' }
        : {
            region,
            date: dateLabel(day),
            crop: productId === tomato ? 'Roma start' : 'Cherry Belle',
            depthIn,
            perHole: seeds,
            snipped: count('type', 'thin'),
          }),
    emerged: productId === tomato ? '—' : count('milestone', 'emergence'),
    lost: count('type', 'loss'),
    ready: ready.length,
    pending: g.beds[0].plants.length - ready.length,
    quality: productId === radish && ready.length ? [...qualities].join(', ') : '—',
    days: g.day - day,
    until: dateLabel(g.day),
    ...(!routine && { airF: minimum + '–' + maximum }),
  }
}

console.log(
  `Tilth · ${accelerated ? 'v4 accelerated' : seasonal ? 'v5 seasonal' : 'v7 garden memory'} · ${limit}-day limit · simulated plant counts`,
)
console.log('Orlando · March 21 · two Cherry Belle seeds in separate holes, 0.5″ deep')
const soils = ['sand', 'loam', 'clay']
if (watering) {
  console.log('2″ gap · no hand watering · automatic counts watering events through the final night')
  const day = 2
  const routines = [
    ...[1, 2, 3].map((every) => ({ mode: 'interval', every, firstDay: day })),
    { mode: 'threshold', below: 3 },
    { mode: 'assisted' },
  ]
  const rows = routines.flatMap((routine) => soils.map((soil) => trial({ day, soil, gap: 2, routine })))
  console.table(rows)
  console.log(`${rows.length} watering trials replayed successfully.`)
} else {
  console.log('Air °F shows the lowest low and highest high through the last simulated night.')
  const seedbeds = []
  for (const soil of soils) {
    for (const gap of [1, 2]) {
      for (const water of [true, false]) seedbeds.push(trial({ soil, gap, water }))
    }
  }
  console.table(seedbeds)
  console.log('Loam · daily hand watering · one planting hole')
  console.table([
    trial({ seeds: 3, thin: true }),
    trial({ seeds: 3 }),
    trial({ depthIn: 3 }),
    trial({ productId: tomato, region: 'columbus' }),
    trial({ productId: tomato }),
    trial({ day: 110 }),
  ])
}
