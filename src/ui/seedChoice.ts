import { agingWarning } from '../core/aging.ts'
import {
  accessibleBlooms,
  isTomato,
  isZinnia,
  openHeads,
  REBLOOM_DAYS,
  spent,
  tomatoSeedReady,
  visitors,
  type Bed,
  type Garden,
  type Placed,
} from '../core/index.ts'
import { harvestByHand } from './directCare.ts'
import { button, type Actions, type Play } from './controls.ts'

// Explain only the stage the player can see. The guide carries the full life cycle.
export function harvestCue(g: Garden, b: Bed, p: Placed) {
  const warning = agingWarning(g, p)
  if (warning) return warning
  if (isZinnia(p)) {
    if (p.heads?.some((h) => h.stage === 'dry'))
      return 'Dry seed heads are ready. Collect them before clearing the plant.'
    if (p.heads?.some((h) => h.stage === 'faded'))
      return 'Tag heads to keep. Deadhead other faded flowers for a chance of new buds.'
    if (openHeads(p)) return 'Cut a bloom for the vase or leave it open for visitors.'
    if (p.heads?.some((h) => h.stage === 'bud')) return 'Flower buds are forming.'
    if (p.heads?.every((h) => h.removal === 'collect') || g.day - p.readyDay! >= REBLOOM_DAYS)
      return 'Flowering has finished. Clear this plant when you want the space.'
    return 'Watch the cut stems for new buds.'
  }
  if (spent(p))
    return g.longevity
      ? 'No fruit remains. Clear the vine or let it die back.'
      : 'All fruit picked. The stem remains until you clear it.'
  if (p.seedStage === 'bolting')
    return 'Growing a flower stalk. Leave a second radish for seed so they can bloom together.'
  if (p.seedStage === 'bloom') {
    const others = g.beds.some(
      (bed) =>
        accessibleBlooms(g, bed) > 0 && bed.plants?.some((q) => q.id !== p.id && q.seedStage === 'bloom'),
    )
    if (!accessibleBlooms(g, b))
      return b.mesh
        ? 'Mesh keeps bees away from these flowers.'
        : 'No visitors here while the treatment is active.'
    if (!others)
      return 'Waiting for another uncovered radish to flower. One plant cannot set pods here alone.'
    return visitors(g).bees
      ? 'Bees can carry pollen between these flowers. Look for pods next.'
      : 'Two plants are flowering. Watch for bees on a warmer, drier day.'
  }
  if (p.seedStage === 'green-pods') return 'Pods are green and filling. Leave them until brown and dry.'
  if (p.seedStage === 'dry-pods')
    return 'Seed harvest · Dry, brittle pods. Collect seed and clear the stalk.'
  if (p.stage !== 'ready')
    return p.stage === 'sown' ? 'Waiting for a shoot above the soil.' : 'Still growing · No harvest yet.'
  if (isTomato(p))
    return tomatoSeedReady(g, p)
      ? 'Pick for food or save this fruit for seed.'
      : 'Food harvest · Pick ripe fruit now, or let it ripen further for seed.'
  return 'Food harvest · Pull the root now or leave it in the ground for flowering and seed.'
}
export function seedChoice(
  g: Garden,
  b: Bed,
  p: Placed,
  actions: Actions,
  play: Play,
  back: (next: Garden) => void,
) {
  if (!g.memory || isZinnia(p) || p.stage !== 'ready' || spent(p)) return ''
  const reserve = !isTomato(p) && !p.seedStage
  if (!reserve && p.seedStage !== 'dry-pods' && !tomatoSeedReady(g, p)) return ''
  actions['choose-seed'] = () => harvestByHand(g, b, p, play, back, true)
  return button('choose-seed', reserve ? 'Keep for seed' : 'Collect seed', 'seeds')
}
