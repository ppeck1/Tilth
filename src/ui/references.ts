import type { Card } from '../../library/card'
// Vite only packs published references. Drafts, schemas and authoring files
// never become game actions. A reference edit cannot alter a replay.
export const cards = Object.values(
  import.meta.glob<Card>('../../library/cards/*.json', { eager: true, import: 'default' }),
)
  .filter((card) => card.status === 'reference')
  .sort((a, b) => a.name.localeCompare(b.name, 'en'))
export const byId = new Map(cards.map((c) => [c.id, c]))
