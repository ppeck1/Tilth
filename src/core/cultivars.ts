import type { Product, ProductId } from './types.ts'

// A form has its own planting guidance and starting stage. The original
// vegetable packets come from §03. The zinnia mix is a fictional game packet.
type Packet = Omit<Product, 'price' | 'units' | 'stock'>
const roma = {
  cultivar: 'italian-roma-bush',
  name: 'Italian Roma Bush',
  crop: 'Tomato',
  botanical: 'Solanum lycopersicum',
  maturity: 'About 80 days from transplant. Look for deep red fruit with a little give.',
} as const

export const packets: readonly Packet[] = [
  {
    id: 'cherry-belle-seed',
    cultivar: 'cherry-belle',
    name: 'Cherry Belle',
    crop: 'Radish',
    botanical: 'Raphanus sativus',
    form: 'seed',
    growthDays: 3,
    description: 'Round scarlet roots with crisp white flesh. A quick crop for a small patch.',
    guidance:
      'Sow outdoors in full sun or part shade when the soil is above 40°F. Watch for shoots in 5–10 days.',
    spacing: 'Sow ½ inch deep and 1 inch apart. Thin to 2 inches.',
    maturity: 'About 24 days from sowing. Check the roots before they reach 1½ inches across.',
  },
  {
    ...roma,
    id: 'italian-roma-bush-seed',
    form: 'seed',
    growthDays: 6,
    description: 'A compact determinate bush with a concentrated crop of rich red sauce tomatoes.',
    guidance:
      'Start indoors 4–6 weeks before transplanting. Watch for shoots in 5–10 days. Choose a sunny spot after frost.',
    spacing: 'Sow ¼ inch deep. Leave 24 inches between plants in the garden.',
  },
  {
    ...roma,
    id: 'italian-roma-bush-start',
    form: 'start',
    growthDays: 4,
    description: 'One young tomato plant with true leaves. Give this compact bush a sunny home.',
    guidance:
      'Acclimate the seedling gradually to outdoor light. Wait until frost risk has passed before transplanting.',
    spacing: 'Leave 24 inches between plants in full sun.',
  },
  {
    id: 'garden-zinnia-seed',
    cultivar: 'garden-zinnia',
    name: 'Garden Zinnia',
    crop: 'Zinnia',
    botanical: 'Zinnia elegans',
    form: 'seed',
    growthDays: 60,
    description: 'A fictional open-pollinated mix for summer color. Saved seed can vary from the parent.',
    guidance: 'Sow outdoors after frost in full sun and well-drained soil. Wait for soil at least 70°F.',
    spacing: 'Sow 1–3 seeds ¼ inch deep every 12 inches in rows 12 inches apart. Thin to one per spot.',
    maturity:
      'First flowers after about 60 suitable days in Tilth. Leave heads to turn brown and dry for seed.',
  },
]

export function packetFor(id: ProductId): Packet {
  const packet = packets.find((entry) => entry.id === id)
  if (!packet) throw new Error('Unknown planting form.')
  return packet
}
