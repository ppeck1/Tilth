import type { GardenerLook } from './look.ts'
import type { TopicId } from './neighbors.ts'
export type Soil = 'sand' | 'loam' | 'clay'
export type Region = 'columbus' | 'orlando'
export type Cultivar = 'cherry-belle' | 'italian-roma-bush' | 'garden-zinnia'
export type ProductId =
  | 'cherry-belle-seed'
  | 'italian-roma-bush-seed'
  | 'italian-roma-bush-start'
  | 'garden-zinnia-seed'
export type BedKind = 'native' | 'raised'
export type Stage = 'sown' | 'sprout' | 'growing' | 'ready'
export type DayPart = 'morning' | 'midday' | 'evening'

export interface Product {
  id: ProductId
  cultivar: Cultivar
  name: string
  crop: string
  botanical: string
  form: 'seed' | 'start'
  price: number
  units: number
  stock: number
  description: string
  guidance: string
  spacing: string
  maturity: string
  growthDays: number
}

export interface Planting {
  id: string
  lotId: string
  productId: ProductId
  plantedDay: number
  progress: number
  stage: Stage
}
export interface Spot {
  xIn: number
  yIn: number
  depthIn: number
}
export type Shoot = 'lower' | 'upper'
/** Visible on one shoot. A historical reading never includes internal stress counters. */
export interface ScoutReading {
  larvae?: number
  aphids: number
  beetles: number
  curled: boolean
}
export type ZinniaColor = 'coral' | 'gold' | 'pink'
export interface FlowerHead {
  id: number
  stage: 'bud' | 'open' | 'faded' | 'dry' | 'removed'
  tagged: boolean
  bagged?: true
  removal?: 'cut' | 'deadhead' | 'collect'
  days: number
  visited?: true
}
export interface Placed extends Planting, Spot {
  gaps?: [number, number, number]
  peakLimitation?: number
  hotFilling?: number
  waterSetbacks?: number
  hotRipeningDay?: true
  colorPauses?: number
  shortfall?: number
  exhaustionDays?: number
  welcomed?: true
  droppedPicks?: number
  finishedOn?: number
  podsReadyOn?: number
  feedingDamage?: number
  trusses?: import('./trusses.ts').Trusses
  vigor?: number
  exhausted?: true
  trayStress?: number
  volunteer?: true
  droppedSeed?: true
  heads?: FlowerHead[]
  colony?: { broodDay?: number; aphids: number; beetles: number; pressure: number }
  seedStage?: 'bolting' | 'bloom' | 'green-pods' | 'dry-pods'
  seedDays?: number
  pollination?: number
  seedParent?: string
  when?: DayPart
  heldP?: number
  heldK?: number
  wetStress?: number
  inferred?: true
  seasonal?: true
  holeId?: string
  seedIndex?: number
  seedCount?: number
  lightDebt?: number
  heatDays?: number
  readyDay?: number
  quality?: 'small' | 'woody' | 'small and woody'
  creditN?: number
  establishment: 'waiting' | 'germinated' | 'emerged' | 'established'
  stressed: number
  delay: number
  lower: boolean
  upper: boolean
  picks: number
  heldN: number
  lastReason?: string
  stillDays?: number
  stressDays?: number
  nutrientLag?: number
  pauses: number
}
export interface Rooting {
  id: string
  shoot?: Shoot
  parentId: string
  bedId: string
  started: number
  refreshed: number
  status: 'rooting' | 'rooted' | 'lost'
}
export interface Tray {
  autoHarden?: true
  recoverUntil?: number
  dormant?: true
  lag?: number
  manual?: true
  moisture?: number
  dim?: true
  weakLight?: number
  stalled?: number
  stress?: number
  largerPot?: true
  cell: number
  id: string
  lotId: string
  started: number
  outings: number
  lastOuting?: number
}

export interface Nutrition {
  initialReserve?: number
  reserve?: number
  releaseTicks?: number
  recoveryUntil?: number
  available: number
  roots: number
  tops: number
  exported: number
  added: number
  compost?: number
  tilledDay?: number
  compostDay?: number
}

export type Routine = { when?: DayPart } & (
  | { mode: 'manual' }
  | { mode: 'threshold'; below: number }
  | { mode: 'interval'; every: number; firstDay: number }
  | { mode: 'assisted' }
)

export type Irrigation = 'drip' | 'soaker' | 'sprinkler'
export type Installation = 'sensor' | Irrigation | 'mesh'
export type WaterSource = 'tap' | 'barrel'
export interface WaterCell {
  moisture: number
  surface: number
  wetDays: number
}
export type Feed = 'balanced' | 'potash'
export type Control = 'soap' | 'pyrethroid'
export type Supply = Feed | Control
export type Item = Installation | 'meter' | 'kit' | 'castings' | 'seedBag' | 'rainBarrel' | Supply
export interface Purchase {
  id: string
  item: Item
  cost: number
  day: number
  dueDay: number
  status: Order['status']
}
export interface SoilLife {
  ph: number
  organic: number
  activity: number
}
export interface SoilSample {
  basic?: true
  lab?: true
  life?: SoilLife
  id: string
  bedId: string
  day: number
  dueDay: number
  soil: Soil
  depthIn: 6
  nutrition: Nutrition
  phosphorus?: Nutrition
  potassium?: Nutrition
  heldP?: number
  heldK?: number
  held: number
  mulch: boolean
}
export type SquashTrial = {
  opened: number
  stage: 'bud' | 'open' | 'set' | 'ready' | 'picked' | 'failed'
  pollen?: 'brush' | 'bees'
  loss?: 'missed' | 'frost' | 'overgrown'
}

export interface Bed {
  life?: SoilLife
  squash?: SquashTrial
  fallen?: FallenSeed[]
  phosphorus?: Nutrition
  potassium?: Nutrition
  lastFeedDay?: number
  treatment?: { item: Control; day: number; targets: string[] }
  living?: true
  sensor?: true
  drip?: true
  soaker?: true
  sprinkler?: true
  waterCells?: WaterCell[]
  pouredTicks?: number
  mesh?: true
  meshDay?: number
  wetDays?: number
  surface?: number
  waterings?: number
  routine?: Routine
  seasonal?: true
  id: string
  kind: BedKind
  x: number
  y: number
  rotated: boolean
  width: number
  height: number
  watered: boolean
  moisture?: number
  coverDays?: number
  plant: Planting | null
  plants?: Placed[]
  nutrition?: Nutrition
  mulch?: boolean
  fieldDay?: number
  seedbed?: true
  mulchedDay?: number
}

export interface Order {
  id: string
  productId: ProductId
  quantity: number
  cost: number
  orderedDay: number
  dueDay: number
  status: 'pending' | 'delivered' | 'cancelled'
}

export interface Lot {
  cool?: boolean
  agedDays?: number
  movedDay?: number
  trayStress?: number
  headId?: number
  label?: string
  id: string
  productId: ProductId
  source: 'nursery' | 'community' | 'cutting' | 'tray' | 'saved' | 'volunteer'
  pollenId?: string
  drying?: number
  parentId?: string
  receivedDay: number
  remaining: number
}

export interface FallenSeed extends Spot {
  wakes?: number
  roll?: number
  parentId: string
  headId?: number
  productId: ProductId
  day: number
  nights: number
}

export type GameAction =
  | { type: 'squash'; bedId: string; step: 'start' | 'brush' | 'cut' | 'finish' }
  | { type: 'lifelike' }
  | { type: 'longevity' }
  | { type: 'stewardship' }
  | { type: 'resilient' }
  | { type: 'storeSeeds'; lotId: string }
  | { type: 'sell'; source: 'harvest' | 'lot'; stockId: string; quantity: number }
  | { type: 'flowers' }
  | {
      type: 'flower'
      bedId: string
      plantingId: string
      headId: number
      care: 'tag' | 'untag' | 'cut' | 'deadhead' | 'collect' | 'bag'
      override?: true
    }
  | { type: 'deadhead'; bedId: string; plantingId: string; headIds?: number[] }
  | { type: 'ecology' }
  | { type: 'memory' }
  | { type: 'reserveSeed'; bedId: string; plantingId: string }
  | { type: 'saveSeed'; bedId: string; plantingId: string }
  | { type: 'logPlot'; bedId: string; note?: string }
  | { type: 'applyProduct'; bedId: string; item: Supply }
  | { type: 'living' }
  | { type: 'purchase'; item: Item }
  | { type: 'refund'; orderId: string }
  | { type: 'equip'; bedId: string; item: Installation; install: boolean }
  | { type: 'sample'; bedId: string; lab?: true }
  | { type: 'welcome'; bedId: string; plantingId: string }
  | { type: 'castings'; bedId: string }
  | { type: 'build'; kind: BedKind; x: number; y: number; rotated: boolean }
  | { type: 'order'; productId: ProductId; quantity: number; dueDay?: number }
  | { type: 'cancel'; orderId: string }
  | { type: 'claimSeeds' }
  | { type: 'plant'; bedId: string; lotId: string; spot?: Spot; count?: number; when?: DayPart }
  | { type: 'adopt' }
  | { type: 'season' }
  | { type: 'routine'; bedId: string; routine: Routine }
  | { type: 'thin'; bedId: string; plantingId: string }
  | { type: 'snip'; bedId: string; plantingIds: string[] }
  | { type: 'snipShoots'; bedId: string; plantingId: string; shoots: Shoot[]; root: boolean }
  | { type: 'handPick'; bedId: string; plantingId: string; count: number }
  | { type: 'startTray'; lotId: string; cell?: number }
  | { type: 'harden'; trayId: string; hours?: number; light?: 'shade' | 'morning' | 'sun' }
  | {
      type: 'trayCare'
      trayId: string
      care:
        | 'assistHardening'
        | 'manualHardening'
        | 'manual'
        | 'assist'
        | 'water'
        | 'drain'
        | 'lamp'
        | 'shade'
        | 'repot'
    }
  | { type: 'water'; bedId: string; when?: DayPart }
  | { type: 'pour'; bedId: string; when?: DayPart; doses: number[]; source: WaterSource }
  | { type: 'harvest'; bedId: string; plantingId?: string }
  | { type: 'expand'; manual: boolean }
  | { type: 'prune'; bedId: string; plantingId: string; shoot: Shoot; root: boolean }
  | { type: 'refresh'; cuttingId: string }
  | {
      type: 'clear'
      bedId: string
      plantingId: string
      roots: 'cut' | 'pull'
      tops: 'leave' | 'remove'
      wild?: true
    }
  | { type: 'soil'; bedId: string; care: 'mulch' | 'uncover' | 'till' | 'compost'; wild?: true }
  | { type: 'inspect'; bedId: string; plantingId: string }
  | { type: 'outfit'; look: GardenerLook }
  | { type: 'message'; topic: TopicId }
  | { type: 'weed'; bedId: string }
  | { type: 'endDay'; wild?: true }

export type Command = GameAction & { id: string }

export interface JournalEntry {
  harvestQuality?: 'prime' | 'small' | 'woody' | 'small and woody' | 'soft'
  dropped?: true
  fruitCount?: number
  harvestGrams?: number
  usableGrams?: number
  spot?: Spot
  headId?: number
  color?: ZinniaColor
  scout?: ScoutReading
  when?: DayPart
  delivered?: number
  day: number
  type:
    | GameAction['type']
    | 'report'
    | 'seedStage'
    | 'flowerStage'
    | 'aging'
    | 'delivery'
    | 'growth'
    | 'progress'
    | 'allowance'
    | 'conditions'
    | 'cover'
    | 'loss'
    | 'establish'
    | 'rooting'
  text: string
  commandId: string
  applied?: number
  automatic?: true
  seedIndex?: number
  seedCount?: number
  unknownGermination?: true
  fieldLoss?: 'exhaustion' | 'dry' | 'wet' | 'freeze' | 'seed'
  milestone?: 'germination' | 'emergence' | 'establishment' | 'seedReady' | 'bloom'
  bedId?: string
  plantingId?: string
  lotId?: string
  productId?: ProductId
}

export interface GardenOptions {
  lifelike?: true
  longevity?: true
  stewardship?: true
  resilient?: true
  flowers?: true
  ecology?: true
  memory?: true
  living?: true
  worldId: string
  name: string
  region: Region
  soil?: Soil
  look?: GardenerLook
  layout?: 'plots'
  seedbeds?: true
  seasonal?: true
}

export interface Garden extends GardenOptions {
  seasonStart?: number
  biologyStart?: number
  stewardshipStart?: number
  barrelLitres?: number
  purchases?: Purchase[]
  samples?: SoilSample[]
  stock?: Partial<Record<Item, number>>
  cuttings?: Rooting[]
  trays?: Tray[]
  revision: number
  day: number
  phase: 'morning'
  coins: number
  beds: Bed[]
  orders: Order[]
  lots: Lot[]
  journal: JournalEntry[]
  commands: Command[]
}
