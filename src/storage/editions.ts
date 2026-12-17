import { SIMULATION_VERSION } from '../core/index.ts'
import { CATALOG_VERSION, demoProducts, products } from '../core/catalog.ts'

// One entry per backup schema, oldest first. IndexedDB and private files
// must replay the same generation of rules before a new copy can be made.
const original = { catalog: '1.0.0', products: demoProducts }
export const editions = [
  { ...original, simulation: '1.0.0', legacy: true },
  { ...original, simulation: '2.0.0', legacy: 'v2' },
  { ...original, simulation: '3.0.0', legacy: 'v3' },
  { ...original, simulation: '4.0.0', legacy: 'v4' },
  { ...original, simulation: '5.0.0', legacy: 'v5' },
  { ...original, simulation: '6.0.0', legacy: 'v6' },
  { ...original, simulation: '7.0.0', legacy: 'v7' },
  { ...original, simulation: '8.0.0', legacy: 'v8' },
  { catalog: CATALOG_VERSION, products, simulation: SIMULATION_VERSION, legacy: false },
] as const
