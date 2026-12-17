import type { Garden, Product, ProductId } from './types.ts'
import { packets } from './cultivars.ts'

export const CATALOG_VERSION = '2.0.0'

// The game store only contributes transaction terms. Growth cannot
// read these terms, and the visual packet view never sets them.
const offers: Record<ProductId, Pick<Product, 'price' | 'units' | 'stock'>> = {
  'cherry-belle-seed': { price: 4, units: 12, stock: 8 },
  'italian-roma-bush-seed': { price: 6, units: 6, stock: 8 },
  'italian-roma-bush-start': { price: 14, units: 1, stock: 4 },
  'garden-zinnia-seed': { price: 6, units: 8, stock: 8 },
}

export const products: readonly Product[] = packets.map((packet) => ({ ...packet, ...offers[packet.id] }))

// The original catalog also powers the accelerated demo. Keep its order and
// packet text intact so earlier backups verify against their own fingerprint.
export const demoProducts: readonly Product[] = [
  productFor('cherry-belle-seed'),
  productFor('italian-roma-bush-seed'),
  productFor('italian-roma-bush-start'),
]
export const availableProducts = (g: Garden) => (g.flowers ? products : demoProducts)

export function productFor(id: ProductId): Product {
  const item = products.find((product) => product.id === id)
  if (!item) throw new Error('Unknown nursery item.')
  return item
}
