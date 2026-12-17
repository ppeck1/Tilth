import { spacingFor } from './placement.ts'
import { demoProducts } from './catalog.ts'
import { applyCommand, createGarden } from './engine.ts'
import type { GameAction, Garden, ProductId } from './types.ts'

// Demo gardens use ordinary commands and no reference to a home save.
export function createDemo(
  productId: ProductId = 'cherry-belle-seed',
  plots = false,
  seedbeds = false,
): Garden {
  if (!demoProducts.some((p) => p.id === productId))
    throw new Error('Choose a variety available in the accelerated demo.')
  let sample = createGarden({
    worldId: 'demo',
    name: 'Demonstration Garden',
    region: 'columbus',
    soil: 'loam',
    ...(seedbeds ? { seedbeds: true as const } : {}),
    ...(plots ? { layout: 'plots' as const } : {}),
  })
  const run = (id: string, action: GameAction) => {
    sample = applyCommand(sample, { id, ...action })
  }
  // The later spring demonstration can support both outdoor crops.
  if (seedbeds) for (let day = 1; day < 58; day++) run('spring-' + day, { type: 'endDay' })
  run('first', { type: 'build', kind: 'raised', x: 1, y: 1, rotated: false })
  run('second', { type: 'build', kind: 'native', x: 7, y: 2, rotated: false })
  run('featured', { type: 'order', productId, quantity: 1 })
  const other = productId === 'cherry-belle-seed' ? 'italian-roma-bush-start' : 'cherry-belle-seed'
  run('other', { type: 'order', productId: other, quantity: 1 })
  run('arrival', { type: 'endDay' })
  const spot = (id: ProductId) =>
    plots ? { spot: { xIn: 40, yIn: 24, depthIn: spacingFor(id).depthIn } } : {}
  run('plant-first', { type: 'plant', bedId: 'first', lotId: 'featured', ...spot(productId) })
  run('plant-second', { type: 'plant', bedId: 'second', lotId: 'other', ...spot(other) })
  for (
    let i = 0;
    i < 60 && (sample.beds[0].plant ?? sample.beds[0].plants?.[0])?.stage !== 'ready';
    i++
  ) {
    run(`water-${i}`, { type: 'water', bedId: 'first' })
    if (seedbeds) run('water-other-' + i, { type: 'water', bedId: 'second' })
    else if (i === 0) run('water-second', { type: 'water', bedId: 'second' })
    run(`sleep-${i}`, { type: 'endDay' })
  }
  return sample
}

// The main demo is a working summer garden, built entirely from ordinary
// receipts. Browser listing samples above retain the short practice mode.
export function practiceGarden() {
  let g = createGarden({
    worldId: 'practice',
    name: 'The practice garden',
    region: 'orlando',
    soil: 'loam',
    layout: 'plots',
    seedbeds: true,
    seasonal: true,
    living: true,
    memory: true,
    ecology: true,
    flowers: true,
  })
  function act(c: GameAction, id = 'demo-' + g.revision) {
    g = applyCommand(g, { ...c, id })
  }
  function until(day: number) {
    while (g.day < day) act({ type: 'endDay' })
  }
  const beds = ['row', 'flowers', 'soil', 'roma', 'roots', 'parent']
  for (const [i, bedId] of beds.entries()) {
    act({ type: 'build', kind: 'native', x: (i % 3) * 4, y: i < 3 ? 0 : 4, rotated: false }, bedId)
    if (bedId !== 'soil') act({ type: 'routine', bedId, routine: { mode: 'assisted' } })
  }
  act({ type: 'claimSeeds' }, 'radish')
  act({ type: 'order', productId: 'garden-zinnia-seed', quantity: 1 }, 'seeds')
  act({ type: 'order', productId: 'italian-roma-bush-start', quantity: 1 }, 'start')
  act({ type: 'order', productId: 'italian-roma-bush-seed', quantity: 1 }, 'indoor')
  const startTray = () => act({ type: 'startTray', lotId: 'indoor' })
  for (const item of [
    'drip',
    'soaker',
    'sprinkler',
    'rainBarrel',
    'meter',
    'kit',
    'sensor',
    'seedBag',
    'seedBag',
  ] as const)
    act({ type: 'purchase', item })
  const sow = (bedId: string, lotId: string, xIn: number, depthIn: number, count = 1) =>
    act({ type: 'plant', bedId, lotId, spot: { xIn, yIn: 18, depthIn }, count }, bedId + '-' + xIn)
  until(2)
  sow('parent', 'seeds', 30, 0.25)
  until(36)
  sow('roma', 'start', 48, 1)
  until(44)
  sow('flowers', 'seeds', 44, 0.25)
  until(68)
  startTray()
  until(95)
  sow('roots', 'radish', 24, 0.5)
  sow('roots', 'radish', 72, 0.5)
  until(100)
  startTray()
  act({ type: 'prune', bedId: 'roma', plantingId: 'roma-48', shoot: 'lower', root: true }, 'jar')
  for (let j = 0; j < 5; j++) {
    until(101 + j * 2)
    act({ type: 'refresh', cuttingId: 'jar' })
  }
  until(112)
  startTray()
  sow('row', 'radish', 18, 0.5, 3)
  sow('row', 'radish', 78, 0.5)
  until(121)
  startTray()
  act({ type: 'harvest', bedId: 'roots', plantingId: 'roots-24' })
  act({ type: 'flower', bedId: 'parent', plantingId: 'parent-30', headId: 2, care: 'collect' })
  act({ type: 'lifelike' }, 'seasons')
  act({ type: 'longevity' }, 'aging')
  act({ type: 'stewardship' }, 'stewardship')
  act({ type: 'resilient' }, 'resilient')
  return g
}
