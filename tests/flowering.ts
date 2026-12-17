import { applyCommand, createGarden, type GameAction, type Garden } from '../src/core/index.ts'
export const act = (g: Garden, c: GameAction, id = 'visit.' + g.revision) => applyCommand(g, { ...c, id })
export const bedId = 'patch'
export function days(g: Garden, count: number) {
  for (let i = 0; i < count; i++) g = act(g, { type: 'endDay' })
  return g
}
export function mature(count = 2, tomato = false, ecology = false) {
  let g = createGarden({
    name: 'Seed garden',
    worldId: 'garden',
    region: 'orlando',
    soil: 'loam',
    memory: true,
    ...(ecology ? { ecology: true } : {}),
    living: true,
    seasonal: true,
    layout: 'plots',
    seedbeds: true,
  })
  g = act(g, { type: 'build', x: 0, y: 0, rotated: false, kind: 'native' }, bedId)
  g = act(
    g,
    tomato
      ? { type: 'order', productId: 'italian-roma-bush-start', quantity: 1 }
      : { type: 'claimSeeds' },
    'source',
  )
  for (const item of ['soap', 'pyrethroid', 'balanced', 'potash', 'mesh', 'sensor'] as const)
    g = act(g, { type: 'purchase', item })
  g = days(g, 1)
  for (let i = 0; i < (tomato ? 1 : count); i++)
    g = act(
      g,
      {
        type: 'plant',
        bedId,
        lotId: 'source',
        spot: { xIn: 12 + i * 6, yIn: 12, depthIn: tomato ? 1 : 0.5 },
      },
      'crop' + i,
    )
  g = act(g, { type: 'routine', bedId, routine: { mode: 'assisted' } })
  for (let i = 0; i < 120 && !g.beds[0].plants!.every((p) => p.stage === 'ready'); i++) g = days(g, 1)
  return g
}
export function leaveForSeed(g: Garden) {
  for (const p of g.beds[0].plants!) g = act(g, { type: 'reserveSeed', bedId, plantingId: p.id })
  return g
}
