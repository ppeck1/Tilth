import {
  createGarden,
  deadheadCount,
  type Garden,
  type GameAction,
  type Region,
} from '../src/core/index.ts'
import { act, days, bedId } from './flowering.ts'

export const zinnia = (g: Garden) => g.beds[0].plants![0]
export const target = { bedId, plantingId: 'crop' }
export function sowFlowers(region: Region = 'orlando', paired = false) {
  let g = createGarden({
    worldId: 'cutting-garden',
    name: 'The cutting garden',
    region,
    soil: 'loam',
    layout: 'plots',
    seedbeds: true,
    seasonal: true,
    living: true,
    memory: true,
    ecology: true,
    flowers: true,
  })
  g = act(g, { type: 'build', x: 0, y: 0, kind: 'native', rotated: false }, bedId)
  if (paired) g = act(g, { type: 'build', x: 6, y: 0, kind: 'native', rotated: false }, 'other')
  g = act(g, { type: 'order', productId: 'garden-zinnia-seed', quantity: 1 }, 'source')
  g = act(g, { type: 'purchase', item: 'mesh' })
  if (paired) {
    g = act(g, { type: 'purchase', item: 'seedBag' })
    g = act(g, { type: 'purchase', item: 'seedBag' })
  }
  g = days(g, region === 'orlando' ? 1 : 74)
  const plant = (g: Garden, bedId: string, id: string) => {
    g = act(g, { type: 'plant', lotId: 'source', bedId, spot: { xIn: 24, yIn: 24, depthIn: 0.25 } }, id)
    return act(g, { type: 'routine', bedId, routine: { mode: 'assisted' } })
  }
  g = plant(g, bedId, 'crop')
  return paired ? plant(days(g, 5), 'other', 'vase') : g
}
export function faded(g: Garden) {
  for (let i = 0; i < 150; i++) {
    if (!zinnia(g)) break
    if (deadheadCount(zinnia(g)) === 6) return g
    g = days(g, 1)
  }
  throw Error('No flush of six faded flowers')
}
export function tend(
  g: Garden,
  headId: number,
  care: Extract<GameAction, { type: 'flower' }>['care'],
  override?: true,
) {
  return act(g, { type: 'flower', ...target, headId, care, ...(override ? { override } : {}) })
}
export const trim = (g: Garden) => act(g, { type: 'deadhead', ...target })
export const twoForSeed = (g: Garden) => trim(tend(tend(g, 1, 'tag'), 2, 'tag'))
export const cuttingGarden = () => faded(sowFlowers('orlando', true))
