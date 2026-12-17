import { createGarden } from '../src/core/index.ts'
import { act, days } from './flowering.ts'

// Three beds at different stages, made through ordinary commands.
export function handsGarden() {
  let g = createGarden({
    worldId: 'hands',
    name: 'A morning by hand',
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
  for (const [i, id] of ['seedlings', 'bush', 'shoot'].entries()) {
    g = act(g, { type: 'build', x: i * 4, y: 0, kind: 'native', rotated: false }, id)
    g = act(g, { type: 'routine', bedId: id, routine: { mode: 'assisted' } })
  }
  g = act(g, { type: 'order', productId: 'italian-roma-bush-start', quantity: 1 }, 'roma')
  g = act(g, { type: 'claimSeeds' }, 'radish')
  g = days(g, 1)
  g = act(
    g,
    { type: 'plant', bedId: 'bush', lotId: 'roma', spot: { xIn: 24, yIn: 24, depthIn: 1 } },
    'parent',
  )
  g = days(g, 10)
  g = act(
    g,
    { type: 'plant', bedId: 'shoot', lotId: 'radish', spot: { xIn: 12, yIn: 12, depthIn: 0.5 } },
    'leaf',
  )
  g = days(g, 5)
  g = act(
    g,
    {
      type: 'plant',
      bedId: 'seedlings',
      lotId: 'radish',
      count: 3,
      spot: { xIn: 18, yIn: 18, depthIn: 0.5 },
    },
    'three',
  )
  return days(g, 8)
}
