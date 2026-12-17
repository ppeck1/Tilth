import {
  createGarden,
  applyCommand,
  advanceGarden,
  pauseBefore,
  shortageOptions,
  type GameAction,
} from '../src/core/index.ts'

// Repeated, well-spaced radishes without amendments. Use the same garden
// receipts for both the browser check and the engine replay.
export function successiveShortages() {
  let g = createGarden({
    name: 'Seedbed',
    worldId: 'short-test',
    region: 'orlando',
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
    stewardship: true,
    resilient: true,
  })
  const act = (c: GameAction, id = 'c' + g.revision) => {
    g = applyCommand(g, { ...c, id })
  }
  const bedId = 'roots'
  act({ type: 'build', kind: 'native', x: 0, y: 0, rotated: false }, bedId)
  act({ type: 'routine', bedId, routine: { mode: 'assisted' } })
  for (let batch = 0; batch < 4; batch++) {
    const lotId = 'lot' + batch
    act({ type: 'order', productId: 'cherry-belle-seed', quantity: 2 }, lotId)
    act({ type: 'endDay' })
    for (let i = 0; i < 24; i++)
      act({
        type: 'plant',
        lotId,
        bedId,
        count: 1,
        spot: { xIn: 6 + 10 * (i % 8), yIn: 6 + 10 * Math.floor(i / 8), depthIn: 0.5 },
      })
    for (let d = 0; d < 120 && g.beds[0].plants!.length; d++) {
      if (pauseBefore(g, [])?.cause === 'exhaustion' && !shortageOptions(g).length) {
        const { garden: after } = advanceGarden(g, 1, [], (day) => 'step-' + day)
        const nextRisk = pauseBefore(after, [])
        if (nextRisk?.cause === 'exhaustion' && nextRisk.count! > 1) return { before: g, after, bedId }
      }
      act({ type: 'endDay' })
      for (const p of g.beds[0].plants!)
        if (p.stage === 'ready') act({ type: 'harvest', bedId, plantingId: p.id })
    }
  }
  throw Error('Expected several radishes to stall on successive days')
}
