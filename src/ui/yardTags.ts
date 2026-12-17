import { bedSize, plantsIn, spent, isZinnia, openHeads, type Bed, type Garden } from '../core/index.ts'
import { bedAnchor } from '../world/yard.ts'
import type { Actions } from './controls.ts'
import type { tending } from './tending.ts'
import { icon } from './icons.ts'
import './yardTags.css'

function plotStatus(bed: Bed) {
  if (bed.squash)
    return bed.squash.stage === 'open' ? 'In bloom' : bed.squash.stage === 'ready' ? 'Ready' : 'Squash'
  const plants = plantsIn(bed)
  if (!plants.length) return bed.mulch ? 'Mulched' : 'Empty'
  const ready = plants.filter(
    (p) => !isZinnia(p) && !p.seedStage && p.stage === 'ready' && !spent(p),
  ).length
  const heads = plants.flatMap((p) => p.heads ?? [])
  if (heads.some((h) => h.stage === 'dry')) return ready ? 'Food + seed' : 'Dry heads'
  const seeds = plants.filter((p) => p.seedStage === 'dry-pods').length
  if (seeds && ready) return 'Food + seed'
  if (seeds) return 'Dry pods'
  if (ready) return ready === 1 ? 'Ready' : `${ready} ready`
  if (plants.some((p) => p.seedStage === 'bloom' || openHeads(p))) return 'In bloom'
  if (heads.some((h) => h.stage === 'faded')) return 'Faded'
  if (heads.some((h) => h.stage === 'bud')) return 'Buds'
  if (plants.some((p) => p.seedStage === 'green-pods')) return 'Green pods'
  if (plants.some((p) => p.seedStage === 'bolting')) return 'Bolting'
  if (plants.every(spent)) return 'Picked'
  if (plants.length > 1) return `${plants.length} plants`
  return plants[0].stage === 'sown' ? 'Sown' : plants[0].stage === 'sprout' ? 'Sprout' : 'Growing'
}

function at({ left, top }: ReturnType<typeof bedAnchor>) {
  return `style="left:${left}%;top:${top}%"`
}

export function yardTags(garden: Garden, tools: ReturnType<typeof tending>) {
  const actions: Actions = {
    'yard-house': tools.inside,
    'yard-shed': tools.drawer,
    'yard-plan': tools.plan,
  }
  const { beds } = garden
  const plots = beds.map((bed, i) => {
    const key = `yard-bed-${i}`
    actions[key] = () => tools.bed(i)
    // In tight rows, a numbered corner stake leaves the soil and adjoining beds free.
    const compact =
      beds.length > 3 ||
      beds.some(
        (other) =>
          other !== bed &&
          Math.abs(other.x + other.width / 2 - bed.x - bed.width / 2) < 5 &&
          Math.abs(other.y - bed.y) < 4,
      )
    const status = plotStatus(bed)
    const label = `Plot ${i + 1} · ${status}`
    return `<div class="yard-pin plot-tag${compact ? ' stake' : ''}" ${at(bedAnchor(bed, compact))}>
      <button type="button" data-do="${key}" aria-label="${label}" title="${label}">
        <span><span class="prefix">Plot </span>${i + 1}<small>${status}</small></span>
      </button></div>`
  })
  if (!beds.length) {
    // The planner opens on the first available in-ground footprint.
    const first = bedAnchor({ kind: 'native', x: 0, y: 0, ...bedSize(false) })
    plots.push(`<div class="yard-pin plan-tag" ${at(first)}>
      <button type="button" data-do="yard-plan" aria-label="Plan a bed · Free in-ground option">${icon('shovel')}Plan a bed<small>Free</small></button></div>`)
  }
  const markup = `<div class="yard-tags" role="group" aria-label="In the yard">
    <div class="yard-pin house-tag"><button type="button" data-do="yard-house" aria-label="Enter the house">${icon('house')}House</button></div>
    <div class="yard-pin shed-tag"><button type="button" data-do="yard-shed" aria-label="Open the shed">${icon('shed')}Shed</button></div>
    ${plots.join('')}
  </div>`
  return { markup, actions }
}
