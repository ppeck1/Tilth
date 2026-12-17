import { dateLabel } from './calendar.ts'
import { bloomCount } from './seedSaving.ts'
import { observe } from './observations.ts'
import { treatColonies } from './ecology.ts'
import { fertilize } from './nutrients.ts'
import type { Bed, Garden, Item, Supply } from './types.ts'

// Fictional products. Package grades follow the US N–P₂O₅–K₂O convention.
// All restrictions and observation windows are game rules, never use directions.
export const productsForPlots = {
  balanced: {
    name: 'Complete fertilizer',
    price: 14,
    grade: '10-10-10',
    ingredient: 'Mixed mineral nutrients',
    description: 'Adds all three nutrients to one plot. Extra nutrients can briefly slow growth.',
  },
  potash: {
    name: 'Sulfate of potash',
    price: 11,
    grade: '0-0-50',
    ingredient: 'Potassium sulfate',
    description: 'Adds potassium alone. Check a sample first to see which nutrients the bed needs.',
  },
  soap: {
    name: 'Insecticidal soap',
    price: 8,
    grade: null,
    ingredient: 'Potassium salts of fatty acids',
    description:
      'Reduces aphids on logged shoots. A lady beetle there can be lost on contact. Visitors can still return.',
  },
  pyrethroid: {
    name: 'Broad-spectrum spray',
    price: 16,
    grade: null,
    ingredient: 'Permethrin · synthetic pyrethroid',
    description:
      'Reduces aphids on logged shoots. Removes lady beetles from the whole plot and blocks helpful visitors for seven game days.',
  },
} as const
export const supplyKeys = Object.keys(productsForPlots) as Supply[]
export const isSupply = (item: Item): item is Supply => Object.hasOwn(productsForPlots, item)
export const FEED_INTERVAL = 14
export const CONTROL_INTERVAL = 7

export function loggedClusters(g: Garden, b: Bed) {
  return b
    .plants!.filter((p) => {
      const seen = observe(g, b, p.id)
      return seen.sign === 'clusters' && seen.logged && (!g.ecology || !!seen.scout?.aphids)
    })
    .map((p) => p.id)
}

export function supplyIssue(g: Garden, b: Bed, item: Supply) {
  if (!g.memory || !isSupply(item)) return 'Choose a garden supply.'
  if (item === 'balanced' || item === 'potash') {
    if (b.lastFeedDay !== undefined && g.day < b.lastFeedDay + FEED_INTERVAL)
      return 'Feed again from ' + dateLabel(b.lastFeedDay + FEED_INTERVAL) + '.'
  } else {
    if (b.treatment && g.day < b.treatment.day + CONTROL_INTERVAL)
      return 'Scout again. Treatments reopen on ' + dateLabel(b.treatment.day + CONTROL_INTERVAL) + '.'
    if (b.mesh) return 'Remove insect mesh before treating this bed.'
    if (bloomCount(b)) return 'Flowers are open. Leave visiting insects undisturbed.'
    if (!loggedClusters(g, b).length)
      return g.ecology
        ? 'Use Log plot first. Only aphids seen on a radish today qualify.'
        : 'Use Log plot first. Only today’s visible insect clusters qualify.'
  }
  return ''
}
export function useSupply(g: Garden, b: Bed, item: Supply) {
  const issue = supplyIssue(g, b, item)
  if (issue) throw new Error(issue)
  if (item === 'balanced' || item === 'potash') {
    fertilize(b, item)
    b.lastFeedDay = g.day
    return 'Added ' + productsForPlots[item].name + '. ' + productsForPlots[item].grade + ' grade.'
  }
  const targets = loggedClusters(g, b)
  b.treatment = { item, targets, day: g.day }
  if (g.ecology) {
    treatColonies(b, item, targets)
    return (
      productsForPlots[item].name +
      ' · Treated ' +
      targets.length +
      ' logged plant' +
      (targets.length === 1 ? '.' : 's.') +
      (item === 'pyrethroid'
        ? ' Helpful visitors stay away for seven days.'
        : ' Check shoots again tomorrow.')
    )
  }
  return (
    'Practice treatment · ' +
    productsForPlots[item].name +
    ' on ' +
    targets.length +
    ' logged ' +
    (targets.length === 1 ? 'plant.' : 'plants.') +
    (item === 'pyrethroid' ? ' Visitors avoid this bed for a week.' : ' Check again tomorrow.')
  )
}
