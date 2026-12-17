import { packetFor } from './cultivars.ts'
import { plantsIn, isZinnia } from './placement.ts'
import { zinniaStatus } from './flowers.ts'
import { groundCover } from './weeds.ts'
import { shootReading, sighting, recheck } from './ecology.ts'
import type { Garden, Bed } from './types.ts'
import type { RecordEvent } from './journal.ts'

// Playtest observation scenes, not a disease occurrence model. Only the visible
// sign enters history. The reference library may change independently of saves.
const signs = {
  seed: 'A small mound of soil. No leaves are visible yet.',
  clear: 'No obvious marks or insects on the leaves today.',
  clusters: 'Small pear-shaped insects cluster under a leaf.',
  spots: 'A lower leaf has brown spots with rings inside them.',
  volunteer: 'A low plant with paired leaves and a line of hairs grows beside the crop.',
}
export function observe(g: Garden, bed: Bed, id?: string) {
  const plant = id ? plantsIn(bed).find((p) => p.id === id) : plantsIn(bed)[0]
  if (!plant) throw new Error('Choose a planted plot.')
  const ground = groundCover(bed) === 'bare' ? '' : signs.volunteer
  let logged = false
  for (let i = g.journal.length - 1; i >= 0 && g.journal[i].day === g.day; i--) {
    const e = g.journal[i]
    if (e.type === 'inspect' && e.plantingId === plant.id) {
      logged = true
      break
    }
  }
  const previous = g.journal.findLast(
    (e) => e.type === 'inspect' && e.plantingId === plant.id && e.day < g.day,
  )
  const scout = shootReading(g, plant)
  if (isZinnia(plant)) {
    const sign = plant.stage === 'sown' ? 'seed' : 'clear'
    const tags = plant.heads?.filter((h) => h.tagged).map((h) => '#' + h.id)
    const bags = plant.heads?.filter((h) => h.bagged).map((h) => '#' + h.id)
    const stress = plant.wetStress
      ? ' Leaves look limp despite wet soil.'
      : plant.stressed
        ? ' Leaves look droopy.'
        : ''
    const text =
      sign === 'seed'
        ? signs.seed
        : zinniaStatus(plant) +
          (tags?.length ? ' · Tagged ' + tags.join(', ') : '') +
          (bags?.length ? ' · Bagged ' + bags.join(', ') : '') +
          '.' +
          stress
    return { sign, text, logged, ground, followUp: '', scout } as const
  }
  if (scout) {
    const sign = scout.aphids ? 'clusters' : 'clear'
    return {
      sign,
      text: sighting(scout),
      logged,
      ground,
      followUp: recheck(g, bed, plant, scout, previous),
      scout,
    } as const
  }
  if (g.ecology && plant.productId === 'cherry-belle-seed') {
    const sign = plant.stage === 'sown' ? 'seed' : 'clear'
    return {
      sign,
      text: sign === 'seed' ? signs.seed : 'Dry stalk · No tender shoots to check.',
      logged,
      ground,
      followUp: '',
      scout,
    } as const
  }
  const crop = packetFor(plant.productId)
  const age = g.day - plant.plantedDay
  // Each cohort keeps its practice case. A seed bed has no inspectable foliage.
  const example = (plant.plantedDay + g.beds.indexOf(bed)) % 3
  // The mesh can exclude new arrivals. It cannot undo a prior encounter.
  const emerged = bed.mesh
    ? g.journal.find((e) => e.plantingId === plant.id && e.milestone === 'emergence')?.day
    : undefined
  const excluded = bed.mesh && bed.meshDay! < Math.max(plant.plantedDay + 2, emerged ?? 0)
  const treatment = bed.treatment
  const treated =
    !!treatment &&
    treatment.targets.includes(plant.id) &&
    g.day - treatment.day < (treatment.item === 'soap' ? 1 : 3)
  const absent = treatment?.item === 'pyrethroid' && g.day - treatment.day < 7
  const sign =
    plant.stage === 'sown'
      ? 'seed'
      : age < 2
        ? 'clear'
        : crop.cultivar === 'italian-roma-bush' && example === 0 && plant.stage !== 'sprout'
          ? 'spots'
          : example === 2
            ? excluded || treated
              ? 'clear'
              : 'clusters'
            : 'clear'
  const followUp = treated
    ? 'Practice comparison · The treated leaves look clear today. Check them again later.'
    : absent && sign === 'clusters'
      ? 'Practice comparison · The clusters are visible again. There are no lady beetles visiting yet.'
      : bed.mesh && sign !== 'seed' && example === 2
        ? sign === 'clusters'
          ? 'Practice comparison · Insects already inside the mesh remain on the leaves. New visitors cannot get through.'
          : 'Practice comparison · Mesh covers the plant. No new insect visitors are visible beneath it.'
        : !g.seedbeds || !previous
          ? ''
          : sign === 'clusters'
            ? age >= 6
              ? 'Practice comparison · Fewer clusters remain. A lady beetle is still visible. A change alone cannot establish its cause.'
              : age >= 4
                ? 'Practice comparison · A lady beetle has appeared near the clusters. Watch both before intervening.'
                : 'Practice comparison · Insects are still present. Check again for predators.'
            : sign === 'spots'
              ? 'Practice comparison · Check the lower leaves again for new spots and compare lookalikes. The marks alone cannot confirm disease.'
              : 'Compare this view with the earlier observation in your plot history.'
  return { sign, text: signs[sign], logged, ground, followUp, scout } as const
}

export function inspect(g: Garden, bedId: string, plantingId: string, record: RecordEvent) {
  const bed = g.beds.find((b) => b.id === bedId)
  const plant = bed && plantsIn(bed).find((p) => p.id === plantingId)
  if (!bed || !plant) throw new Error('This plant is no longer in the plot.')
  const view = observe(g, bed, plantingId)
  if (view.logged) throw new Error('Already logged this plant today.')
  const { productId, lotId } = plant
  if (isZinnia(plant) || (g.ecology && productId === 'cherry-belle-seed')) {
    record(
      'inspect',
      `Plot ${g.beds.indexOf(bed) + 1} · ${packetFor(productId).name} · ${view.text} ${view.ground}`.trim(),
      { bedId, plantingId, productId, lotId, ...(view.scout ? { scout: view.scout } : {}) },
    )
    return
  }
  record(
    'inspect',
    `Plot ${g.beds.indexOf(bed) + 1} · ${packetFor(productId).name} · Practice observation. ${view.text} ${view.ground}${view.followUp ? ' ' + view.followUp : ''}`.trim(),
    { bedId, plantingId, productId, lotId },
  )
}
