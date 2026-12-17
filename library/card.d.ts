/** Read-only field guide data. The JSON Schema and check-cards.mjs validate submitted files. */
export type Topic =
  | 'identification'
  | 'observation'
  | 'lookalike'
  | 'region'
  | 'climate'
  | 'soil'
  | 'water'
  | 'spacing'
  | 'light'
  | 'growth'
  | 'propagation'
  | 'germination'
  | 'thinning'
  | 'pollination'
  | 'scouting'
  | 'prevention'
  | 'pruning'
  | 'harvest'
  | 'impact'
  | 'interaction'
  | 'residue'
  | 'trial'
export interface Claim {
  id: string
  topic: Topic
  text: string
  source: string
  locator: string
  scope: string
}
export interface Source {
  id: string
  kind: 'extension' | 'packet' | 'research' | 'agency' | 'seed-library'
  title: string
  publisher: string
  url: string
  accessed: string
}
export interface Range {
  min: number
  max: number
  claim: string
}
export interface Context {
  regions: { id: string; claim: string }[]
  climate: string | null
  soil: {
    textures: { id: string; claim: string }[]
    ph: Range | null
    drainage: string | null
    fertility: string | null
    organicMatter: string | null
  }
}
export interface Trial {
  endpoint: 'germination' | 'emergence' | 'establishment' | 'rooting' | 'transplant-survival'
  population: string
  setting: string
  intervention: string
  days: number
  successes: number
  sampleSize: number
  uncertainty: string
  claim: string
}
export interface Seedbed {
  seedQuality: string | null
  moisture: string | null
  directSowSoilF: { value: number; comparison: 'above' | 'at-least'; claim: string } | null
  germinationDays: Range | null
}
export interface Thinning {
  cue: string | null
  heightCm: Range | null
  keepPerSpot: Range | null
  method: string | null
}
export interface Response {
  stage:
    | 'sowing'
    | 'germination'
    | 'emergence'
    | 'seedling'
    | 'transplant'
    | 'vegetative'
    | 'flowering'
    | 'fruiting'
    | 'harvest'
    | 'postharvest'
  factor:
    | 'cold'
    | 'heat'
    | 'water'
    | 'light'
    | 'crowding'
    | 'roots'
    | 'canopy'
    | 'nutrition'
    | 'pollination'
    | 'quality'
    | 'acclimation'
    | 'rotation'
    | 'residue'
    | 'mulch'
  claim: string
}
// Only the shelf is editorial. Each other value points to a claim on this card.
export interface Catalog {
  section:
    | 'roots'
    | 'tomatoes'
    | 'lettuce'
    | 'asian'
    | 'greens'
    | 'squash'
    | 'corn'
    | 'flowers'
    | 'herbs'
    | 'plant'
  type: string | null
  breeding: string | null
  heirloom: string | null
  engineering: string | null
  pollination: string | null
  seedHarvest: string | null
}
export interface Plant {
  catalog?: Catalog
  habit: string | null
  light: string | null
  water: string | null
  propagation: string | null
  pruning: string | null
  residue: string | null
  spacingCm: Range | null
  rowSpacingCm: Range | null
  seedSpacingCm: Range | null
  seedsPerSpot: Range | null
  seedDepthCm: Range | null
  seedbed: Seedbed
  thinning: Thinning
  successionDays: Range | null
  responses: Response[]
  emergenceDays: Range | null
  maturity: (Range & { from: 'sowing' | 'transplant' }) | null
}
interface BaseCard {
  version: 2
  id: string
  revision: number
  status: 'draft' | 'reference'
  name: string
  scientificName: string | null
  context: Context
  sources: Source[]
  claims: Claim[]
  links: {
    relation: 'affects' | 'intercrop' | 'competes' | 'benefits' | 'resembles' | 'preys-on'
    target: string
    claim: string
  }[]
  trials: Trial[]
  unknowns: string[]
}
interface Scouting {
  recheck: string | null
  prevention: string | null
}
export type Card = BaseCard &
  (
    | { kind: 'plant'; plant: Plant }
    | { kind: 'pest'; pest: Scouting & { feeding: string; naturalEnemies: string | null } }
    | { kind: 'disease'; disease: Scouting & { affectedPart: string; consequence: string | null } }
    | {
        kind: 'weed'
        weed: Scouting & {
          lifeCycle: string | null
          competition: string
          wildlife: string | null
          seedBank: string | null
        }
      }
  )
