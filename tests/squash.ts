import { createGarden, type Garden, type GameAction } from '../src/core/index.ts'
import { act } from './flowering.ts'
export const bedId = 'plot'
export function trialGarden(lifelike = true, region: 'columbus' | 'orlando' = 'orlando') {
  const g = createGarden({
    name: 'Squash trial',
    worldId: 'squash-trial',
    region,
    soil: 'loam',
    layout: 'plots',
    seedbeds: true,
    seasonal: true,
    living: true,
    memory: true,
    ecology: true,
    flowers: true,
    ...(lifelike ? { lifelike: true } : {}),
  })
  return act(g, { type: 'build', x: 0, y: 0, rotated: false, kind: 'native' }, bedId)
}
export function trial(g: Garden, step: Extract<GameAction, { type: 'squash' }>['step']) {
  return act(g, { type: 'squash', bedId, step })
}
