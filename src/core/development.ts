import { maxPicks } from './trusses.ts'
import { packetFor } from './cultivars.ts'
import type { Garden, Placed, ProductId } from './types.ts'

// The packet anchors maturity and an emergence window. Intermediate stage
// boundaries and uptake dates are fixed game settings for replay, independent
// of the editable reference cards. Count only days with suitable conditions.
const labels = {
  sown: 'Sown',
  germinated: 'Germinated below the surface',
  sprout: 'First sprout',
  'true-leaves': 'True leaves',
  enlargement: 'Root enlargement',
  transplant: 'Settling in',
  vegetative: 'Vegetative growth',
  buds: 'Flower buds',
  flowering: 'Flowering',
  'fruit-set': 'Fruit set',
  filling: 'Fruit development',
  ripening: 'Ripening',
  ready: 'Ready for harvest',
  finished: 'Finished',
} as const

export type DevelopmentStage = keyof typeof labels
type Step = readonly [day: number, stage: DevelopmentStage]
interface Profile {
  stages: readonly Step[]
  ready: number
  // Each entry transfers one N point on the way into that growth day.
  nitrogen: readonly number[]
  // Approximate stage equivalents when adopting a previously accelerated crop.
  legacy: readonly number[]
}

const roma: Profile = {
  stages: [
    [0, 'transplant'],
    [5, 'vegetative'],
    [21, 'flowering'],
    [28, 'fruit-set'],
    [35, 'filling'],
    [66, 'ripening'],
  ],
  ready: 80,
  nitrogen: [5, 12, 18, 21, 28, 35, 42, 49, 56, 61, 66, 73],
  legacy: [0, 5, 21, 66, 80],
}
const seedlingDays = 35
const profiles: Record<ProductId, Profile> = {
  'garden-zinnia-seed': {
    stages: [
      [0, 'sown'],
      [4, 'germinated'],
      [7, 'sprout'],
      [14, 'true-leaves'],
      [24, 'vegetative'],
      [50, 'buds'],
    ],
    ready: 60,
    nitrogen: [14, 24, 32, 40, 50, 56],
    legacy: [],
  },
  'cherry-belle-seed': {
    stages: [
      [0, 'sown'],
      [3, 'germinated'],
      [6, 'sprout'],
      [10, 'true-leaves'],
      [14, 'enlargement'],
    ],
    ready: 24,
    nitrogen: [10, 14, 20],
    legacy: [0, 6, 14, 24],
  },
  'italian-roma-bush-start': roma,
  'italian-roma-bush-seed': {
    stages: [
      [0, 'sown'],
      [4, 'germinated'],
      [7, 'sprout'],
      [14, 'true-leaves'],
      [seedlingDays, 'vegetative'],
      ...roma.stages.slice(2).map(([day, stage]): Step => [day + seedlingDays, stage]),
    ],
    ready: seedlingDays + roma.ready,
    nitrogen: [14, 28, ...roma.nitrogen.map((day) => day + seedlingDays)],
    legacy: [0, 7, 14, seedlingDays, seedlingDays + 21, seedlingDays + 66, seedlingDays + 80],
  },
}

export const rootingDays = (g: Garden) => (g.seasonal ? 10 : 3)
export const targetDays = (p: Placed) =>
  p.seasonal ? profiles[p.productId].ready : packetFor(p.productId).growthDays
export const nitrogenDemand = (id: ProductId) => profiles[id].nitrogen.length
export const nitrogenDue = (p: Placed) =>
  !p.picks && profiles[p.productId].nitrogen.includes(p.progress + 1) ? 1 : 0

function stageAt(p: Placed, progress: number): DevelopmentStage {
  const { stages, ready } = profiles[p.productId]
  if (progress >= ready) return 'ready'
  return stages.findLast(([day]) => progress >= day)![1]
}

export const nextStage = (p: Placed) => stageAt(p, p.progress + 1)
export function developmentalStage(p: Placed): DevelopmentStage {
  if (p.picks >= maxPicks(p)) return 'finished'
  if (p.seasonal) return stageAt(p, p.progress)
  if (p.stage === 'growing') return p.productId === 'cherry-belle-seed' ? 'enlargement' : 'vegetative'
  if (p.establishment === 'germinated') return 'germinated'
  return p.stage
}
export const seedStages = {
  bolting: 'Flower stalk rising',
  bloom: 'Open flowers',
  'green-pods': 'Green pods',
  'dry-pods': 'Dry seed pods',
}
export const stageName = (p: Placed) =>
  p.seedStage
    ? seedStages[p.seedStage]
    : p.productId === 'garden-zinnia-seed' && p.stage === 'ready'
      ? 'Flowering'
      : labels[developmentalStage(p)]
export const settingFruit = (p: Placed) =>
  stageAt(p, p.progress) === 'flowering' && stageAt(p, p.progress + 1) === 'fruit-set'
export const pastFirstFlower = (p: Placed) =>
  ['flowering', 'fruit-set', 'filling', 'ripening', 'ready'].includes(developmentalStage(p))

// A too-deep (but viable) seed germinates on schedule and spends the extra
// moist days reaching the surface. Transplant delays apply as soon as planted.
export function delaying(p: Placed) {
  return p.delay > 0 && (!p.seasonal || p.stage !== 'sown' || stageAt(p, p.progress + 1) === 'sprout')
}

// Keep positions, existing nutrient transfers, harvests and past observations.
// A pre-existing first pick represents an already ripening second cluster.
export function convertPlant(p: Placed) {
  if (p.seasonal) return
  const profile = profiles[p.productId]
  p.seasonal = true
  if (p.stage === 'ready') p.progress = profile.ready
  else if (p.picks) p.progress = profile.ready - 10
  else if (p.establishment === 'germinated')
    p.progress = profile.stages.find(([, name]) => name === 'germinated')![0]
  else p.progress = profile.legacy[p.progress]
  // Previously paid partial points remain part of the plant's held pool.
  delete p.creditN
}

// Mutate only the advancing plant. The field resolver still owns the shared
// snapshot, resource ledger and journal receipts.
export function growOneDay(p: Placed, morning: number) {
  const before = developmentalStage(p)
  p.progress++
  const next = developmentalStage(p)
  if (next === before) return
  switch (next) {
    case 'germinated':
      p.establishment = 'germinated'
      return {
        type: 'establish',
        milestone: 'germination',
        text: 'Germinated below the surface.',
      } as const
    case 'sprout':
      p.establishment = 'emerged'
      p.stage = 'sprout'
      return { type: 'growth', milestone: 'emergence', text: 'Emerged above the soil.' } as const
    case 'true-leaves':
      p.establishment = 'established'
      p.stage = 'growing'
      return {
        type: 'establish',
        milestone: 'establishment',
        text: 'Seedling established. True leaves visible.',
      } as const
    case 'vegetative':
      if (before === 'transplant') {
        p.establishment = 'established'
        return {
          type: 'establish',
          milestone: 'establishment',
          text: 'Transplant established. Vegetative growth.',
        } as const
      }
      break
    case 'ready':
      p.stage = 'ready'
      p.readyDay = morning
      break
  }
  return { type: 'growth', text: stageName(p) + '.' } as const
}
