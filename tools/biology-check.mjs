// Produce paired game observations for the horticulture review. No field data
// or probabilities are inferred. Use the same command path as a current home.
import {
  applyCommand,
  createGarden,
  dateLabel,
  validateGarden,
  canPrune,
  spent,
} from '../src/core/index.ts'

function season(region, crop, option) {
  let g = createGarden({
    worldId: 'biology-review',
    name: 'Garden review',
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
  const bedId = 'bed'
  const doAction = (action, id = 'step-' + g.revision) => {
    g = applyCommand(g, { ...action, id })
  }
  const tomato = crop === 'Roma'
  const next = () => doAction({ type: 'endDay' })
  // One regional planting date per crop. All alternatives share it.
  const day = region === 'orlando' ? 2 : tomato ? 75 : 30
  while (g.day < day - 1) next()
  doAction({ type: 'build', x: 0, y: 0, kind: 'native', rotated: false }, bedId)
  doAction({ type: 'routine', bedId, routine: { mode: 'assisted' } })
  if (tomato) doAction({ type: 'order', productId: 'italian-roma-bush-start', quantity: 1 }, 'lot')
  else doAction({ type: 'claimSeeds' }, 'lot')
  next()
  const target = { bedId, plantingId: 'crop' }
  doAction(
    {
      type: 'plant',
      bedId,
      lotId: 'lot',
      count: tomato ? 1 : 3,
      spot: { xIn: 36, yIn: 20, depthIn: tomato ? 1 : option },
    },
    target.plantingId,
  )
  const plants = () => g.beds[0].plants
  let cut = false
  const picked = []
  while (g.day - day < (tomato ? 125 : 30) && plants().length) {
    const p = plants()[0]
    if (tomato && !cut && option !== 'keep' && canPrune(p)) {
      doAction({ type: 'snipShoots', ...target, shoots: [option], root: false })
      cut = true
    }
    if (tomato && p.stage === 'ready' && !spent(p)) {
      doAction({ type: 'harvest', ...target })
      picked.push(dateLabel(g.day))
      if (spent(plants()[0])) break
    }
    next()
  }
  validateGarden(g)
  const emergence = g.journal.filter((e) => e.milestone === 'emergence').map((e) => dateLabel(e.day))
  return {
    region,
    planted: dateLabel(day),
    crop,
    choice: tomato ? option : option + ' in',
    result: tomato
      ? 'Picks ' + (picked.join(', ') || 'none')
      : emergence.length + ' emerged · ' + ([...new Set(emergence)].join(', ') || 'no shoots'),
    lost: g.journal.filter((e) => e.type === 'loss').length,
  }
}

const rows = []
for (const region of ['orlando', 'columbus']) {
  for (const depth of [0.5, 2, 3]) rows.push(season(region, 'Cherry Belle', depth))
  for (const shoot of ['keep', 'lower', 'upper']) rows.push(season(region, 'Roma', shoot))
}
console.table(rows)
