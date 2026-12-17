import {
  applyCommand,
  createGarden,
  type Garden,
  type GameAction,
  type Region,
} from '../src/core/index.ts'

export function step(g: Garden, action: GameAction, id = 'turn-' + g.revision) {
  return applyCommand(g, { id, ...action })
}

export function until(g: Garden, day: number) {
  while (g.day < day) g = step(g, { type: 'endDay' })
  return g
}

export function trayGarden(region: Region = 'orlando', legacy = false) {
  let g = createGarden({
    worldId: 'hardening',
    name: 'Daily outings',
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
    stewardship: legacy ? undefined : true,
  })
  g = step(g, { type: 'order', productId: 'italian-roma-bush-seed', quantity: 1 }, 'packet')
  return step(until(g, 2), { type: 'startTray', lotId: 'packet', cell: 1 }, 'pot')
}
