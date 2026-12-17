import { applyCommand, type Garden } from '../core/index.ts'

// Upgrade only after the gardener agrees to open a separate copy.
// Each step appends its own receipt without advancing the morning.
export function upgradeCopy(g: Garden) {
  if (!g.layout) g = applyCommand(g, { id: crypto.randomUUID(), type: 'expand', manual: !g.soil })
  if (!g.seedbeds) g = applyCommand(g, { id: crypto.randomUUID(), type: 'adopt' })
  if (!g.seasonal) g = applyCommand(g, { id: crypto.randomUUID(), type: 'season' })
  if (!g.living) g = applyCommand(g, { id: crypto.randomUUID(), type: 'living' })
  if (!g.memory) g = applyCommand(g, { id: crypto.randomUUID(), type: 'memory' })
  if (!g.ecology) g = applyCommand(g, { id: crypto.randomUUID(), type: 'ecology' })
  if (!g.flowers) g = applyCommand(g, { id: crypto.randomUUID(), type: 'flowers' })
  return g
}

export function copyChanges(g: Garden) {
  const changes = []
  if (!g.layout)
    changes.push(
      'Existing plants use inferred centers and default depths.' +
        (g.soil ? '' : ' Sample loam and regional rain begin today.'),
    )
  if (!g.seasonal)
    changes.push(
      'Plants keep their stage as seasonal growth begins. Earlier records keep accelerated timing.',
    )
  if (!g.living)
    changes.push(
      'The copy uses two soil layers. Threshold watering switches to manual until you buy a meter and reset it. Other watering plans carry over.',
    )
  if (!g.memory)
    changes.push(
      'Phosphorus and potassium start today. Earlier samples and action times stay as recorded.',
    )
  if (!g.ecology)
    changes.push(
      'Aphids and lady beetles can now visit your radishes. Earlier practice sightings stay in your notes and do not add insects to the garden.',
    )
  if (!g.flowers)
    changes.push(
      'Garden Zinnia seed is now available at the nursery. Your orders, plants and observations carry over.',
    )
  return changes.map((line) => `<p>${line}</p>`).join('')
}
