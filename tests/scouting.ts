import { createGarden, observe, type Garden, type Region, type Control } from '../src/core/index.ts'
import { act, bedId, days } from './flowering.ts'

// A matched spring trial. Each branch changes one decision and uses ordinary garden actions throughout.
export function patch(region: Region = 'orlando', spots = [12], paired = false) {
  let g = createGarden({
    worldId: 'scout',
    name: 'Under the leaves',
    region,
    soil: 'loam',
    layout: 'plots',
    seedbeds: true,
    seasonal: true,
    living: true,
    memory: true,
    ecology: true,
  })
  g = act(g, { type: 'build', x: 0, y: 0, kind: 'native', rotated: false }, bedId)
  if (paired) g = act(g, { type: 'build', x: 6, y: 0, kind: 'native', rotated: false }, 'other')
  g = act(g, { type: 'claimSeeds' }, 'source')
  for (const item of ['mesh', 'soap', 'pyrethroid'] as const) g = act(g, { type: 'purchase', item })
  g = days(g, 1)
  if (paired) {
    g = act(
      g,
      { type: 'plant', lotId: 'source', bedId: 'other', spot: { xIn: 12, yIn: 12, depthIn: 0.5 } },
      'second',
    )
    g = act(g, { type: 'routine', bedId: 'other', routine: { mode: 'assisted' } })
  }
  for (const xIn of spots)
    g = act(
      g,
      { type: 'plant', lotId: 'source', bedId, spot: { xIn, yIn: 12, depthIn: 0.5 } },
      'crop' + xIn,
    )
  return act(g, { type: 'routine', bedId, routine: { mode: 'assisted' } })
}
export const read = (g: Garden, id = 'crop12') => observe(g, g.beds[0], id).scout
export const log = (g: Garden) => act(g, { type: 'logPlot', bedId })
export const cover = (g: Garden, install = true) =>
  act(g, { type: 'equip', bedId, item: 'mesh', install })
export const treat = (g: Garden, item: Control) => act(g, { type: 'applyProduct', bedId, item })
export function firstVisit(region: Region = 'orlando') {
  let g = patch(region)
  while (!read(g)?.beetles && g.day < 40) g = days(g, 1)
  if (!read(g)?.beetles) throw Error('No beetle visit in this window')
  return log(g)
}

export function matchedPair() {
  let g = days(patch('orlando', [12], true), 10)
  // A check before and after the first predator arrives. No intervention chosen.
  for (let i = 0; i < 2; i++) {
    if (i) g = days(g, 1)
    for (const b of g.beds) g = act(g, { type: 'logPlot', bedId: b.id })
  }
  return g
}
