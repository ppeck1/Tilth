import type { Garden, Region } from '../src/core/types.ts'
import { act, bedId, days } from './flowering.ts'
import { sowFlowers, target, tend, zinnia } from './cuttingGarden.ts'

// A replayable winter visit. One plot held a cut flower, then a radish.
// Spring is eighty days away. The seed packet and both soil reports survive it.
export function yearGarden(region: Region = 'orlando'): Garden {
  let g = sowFlowers(region)
  g = act(g, { type: 'order', productId: 'cherry-belle-seed', quantity: 1 }, 'radish')
  for (let i = 0; i < 2; i++) g = act(g, { type: 'purchase', item: 'kit' })
  g = days(g, 1)
  g = act(g, { type: 'sample', bedId })
  function waitForHead(id: number, stage: 'open' | 'dry') {
    while (!zinnia(g)?.heads?.some((h) => h.id === id && h.stage === stage)) {
      if (!zinnia(g) || g.day >= 190) throw Error('The flower did not mature before the second planting.')
      g = days(g, 1)
    }
  }
  waitForHead(1, 'open')
  g = tend(g, 1, 'cut')
  waitForHead(2, 'open')
  g = tend(g, 2, 'tag')
  waitForHead(2, 'dry')
  g = tend(g, 2, 'collect')
  g = act(g, { type: 'clear', ...target, roots: 'cut', tops: 'leave' })
  g = days(g, 190 - g.day)
  g = act(
    g,
    { type: 'plant', lotId: 'radish', bedId, spot: { xIn: 24, yIn: 24, depthIn: 0.5 } },
    'second',
  )
  for (let i = 0; i < 60 && g.beds[0].plants![0]?.stage !== 'ready'; i++) g = days(g, 1)
  g = act(g, { type: 'harvest', bedId, plantingId: 'second' })
  g = act(g, { type: 'sample', bedId })
  return days(g, 286 - g.day)
}
