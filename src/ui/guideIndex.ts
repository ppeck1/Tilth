import type { Card } from '../../library/card'

// A card's authoring kind remains stable for links and older player notes.
// Guide sections are editorial. New, unclassified references remain findable.
export const categories = {
  plant: 'Plants',
  pest: 'Pests',
  disease: 'Diseases',
}
export const sections = {
  roots: 'Root vegetables',
  tomatoes: 'Tomatoes',
  lettuce: 'Leafy greens · Lettuce',
  asian: 'Asian greens',
  greens: 'Other leafy greens',
  squash: 'Squash',
  corn: 'Corn',
  flowers: 'Flowers',
  herbs: 'Herbs',
  weed: 'Volunteers & weeds',
  sap: 'Sap feeders',
  chewing: 'Leaf chewers',
  spots: 'Leaf spots',
  coatings: 'Powdery coatings',
  plant: 'Other plants',
  pest: 'Other pests',
  disease: 'Other diseases',
}
const index: Partial<Record<string, keyof typeof sections>> = {
  'pest.aphids': 'sap',
  'pest.tomato-hornworm': 'chewing',
  'disease.early-blight': 'spots',
  'disease.powdery-mildew': 'coatings',
}
export const categoryOf = (card: Card) => (card.kind === 'weed' ? 'plant' : card.kind)
export const sectionOf = (card: Card) =>
  (card.kind === 'plant' ? card.plant.catalog?.section : undefined) ?? index[card.id] ?? card.kind
