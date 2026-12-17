import { seedlingPlate, suckerPlate, aphidPlate, weedPlate, type CarePlate } from '../art/handCare.ts'
import {
  productFor,
  plantLabel,
  thinnable,
  siblings,
  shootReading,
  handPickIssue,
  rootingDays,
  isTomato,
  isZinnia,
  developmentalStage,
  type Garden,
  type Placed,
  type Bed,
  type Shoot,
  type GameAction,
  type ScoutReading,
} from '../core/index.ts'
import { button, show, type Play, type Actions } from './controls.ts'
import { handFrame, workSurface, toolArt, toolButton, type Tool } from './hands.ts'
import { tomatoCut, wholePlant } from './wholePlant.ts'
type Back = (next: Garden, id?: string) => void
type Session = {
  title: string
  name: string
  location: string
  hint: string
  result: string
  note: string
  plate: CarePlate
  back: () => void
  tool: Tool
  actions?: Actions
  tools?: string
  warning?: boolean
}
function open(s: Session) {
  const section = show(
    s.title,
    `<div class="hand-caption"><b>${s.name}</b><small>${s.location}</small></div>
 <div class="hand-hint">${toolArt(s.tool)}<span>${s.hint}</span></div>
 ${handFrame(s.title)}
 ${s.tools ? `<div class="hand-tools">${s.tools}</div>` : ''}
 <div class="hand-result" role="status" ${s.warning ? 'data-warning' : ''}>${s.result}</div>
 <footer><small>${s.note}</small>${button('back', 'Done', 'check', 'primary')}</footer>`,
    { back: s.back, ...s.actions },
    'hands',
    'sprout',
  )
  if (!s.plate.targets.length)
    queueMicrotask(() =>
      section.querySelector<HTMLElement>('[data-do=back]')?.focus({ preventScroll: true }),
    )
  return section
}
function location(g: Garden, b: Bed, p: Placed) {
  return 'Plot ' + (g.beds.indexOf(b) + 1) + ' · ' + plantLabel(p).split(' · ')[0]
}
const nameOf = (p: Placed) => productFor(p.productId).name
function feedback(section: HTMLElement, message: string) {
  section.querySelector<HTMLElement>('.hand-result')!.textContent = message
}
export function thinning(
  g: Garden,
  i: number,
  p: Placed,
  play: Play,
  back: Back,
  group = thinnable(g.beds[i], p),
) {
  const b = g.beds[i],
    current = siblings(b, p)
  const removed = new Set(group.filter((q) => !current.some((r) => r.id === q.id)).map((q) => q.id))
  const left = group.filter((q) => !removed.has(q.id))
  const below = current.length - left.length
  const name = (id: string) => '#' + (group.find((q) => q.id === id)?.seedIndex ?? 1)
  const result =
    left.length === 0
      ? 'All exposed stems cut.'
      : left.length === 1
        ? 'One stem left · ' + name(left[0].id) + '.'
        : left.length + ' stems left. Aim just above the soil.'
  const risky = left.some((q) => q.heads?.some((h) => h.bagged || h.tagged || h.stage === 'dry'))
  const plate = seedlingPlate(group, removed)
  const section = open({
    title: 'Thin seedlings',
    name: nameOf(p),
    location: location(g, b, p),
    plate,
    tool: 'snips',
    hint: left.length
      ? 'Drag across the stems to snip. Every stem you touch gets cut.'
      : 'The roots stay in the soil.',
    result: result + (below ? ' Check back for late sprouts.' : ''),
    note: risky
      ? 'Snipping a stem loses its saved heads.'
      : left.length
        ? 'Snips are permanent. You can cut them all.'
        : 'Plant again when you’re ready.',
    warning: risky || left.length < 2,
    back: () => back(g, left[0]?.id),
  })
  workSurface(section, {
    plate,
    tool: 'snips',
    motion: 'sweep',
    label: (id) => 'Snip seedling ' + name(id),
    badges: (id) => '<span>' + name(id) + '</span>',
    preview: (hits) => seedlingPlate(group, new Set([...removed, ...hits])).svg,
    miss: () => feedback(section, 'No stems cut. Cross a ring near the soil.'),
    act: (plantingIds) =>
      play({ type: 'snip', bedId: b.id, plantingIds }, (next) => thinning(next, i, p, play, back, group)),
  })
}

export function prune(g: Garden, b: Bed, p: Placed, play: Play, back: Back, root = true, notice = '') {
  const plate = suckerPlate(p)
  const again = (root: boolean) => prune(g, b, p, play, back, root, notice)
  const section = open({
    title: 'Tomato side shoots',
    name: nameOf(p),
    location: location(g, b, p),
    plate,
    tool: 'snips',
    hint: plate.targets.length
      ? 'Drag the snips across a side shoot where it meets the stem.'
      : 'Both side shoots have been cut.',
    result: notice || 'Choose where the shoots will go before cutting.',
    tools: plate.targets.length
      ? toolButton('jar', 'hand', 'Root in tray', root) + toolButton('discard', 'snips', 'Discard', !root)
      : '',
    actions: { jar: () => again(true), discard: () => again(false) },
    note: p.trusses
      ? p.trusses.early === undefined
        ? 'These shoots carry flowers. Cutting them can reduce your crop.'
        : 'Developing fruit on each shoot · Lower ' +
          (p.lower ? p.trusses.side : 0) +
          ' · Upper ' +
          (p.upper ? p.trusses.later : 0)
      : p.upper
        ? 'In Tilth, cutting the upper shoot costs the second fruit cluster.'
        : root
          ? 'Change the water every two mornings in Shed → Seed tray → Cuttings.'
          : 'This plant will have one cluster.',
    back: () => back(g),
  })
  const label = (id: string) => (id === 'upper' ? 'Upper' : 'Lower')
  workSurface(section, {
    plate,
    tool: 'snips',
    motion: 'sweep',
    label: (id) => 'Snip ' + id + ' sucker',
    badges: (id) => '<span>' + label(id) + '</span>',
    preview: (hits) => suckerPlate(p, hits).svg,
    miss: () => feedback(section, 'The shoot is still attached. Snip through the ring.'),
    act: (ids) =>
      play(
        { type: 'snipShoots', bedId: b.id, plantingId: p.id, shoots: ids as Shoot[], root },
        (next) => {
          const bed = next.beds.find((r) => r.id === b.id)!
          const stem = bed.plants!.find((q) => q.id === p.id)!
          const shoot = ids.length === 2 ? 'Both shoots' : label(ids[0]) + ' shoot'
          prune(
            next,
            bed,
            stem,
            play,
            back,
            root,
            root
              ? shoot + ' in the shed · Allow ' + rootingDays(g) + ' nights for roots.'
              : shoot + ' discarded.',
          )
        },
      ),
  })
}
export function pickAphids(
  g: Garden,
  i: number,
  id: string,
  play: Play,
  back: Back,
  first?: ScoutReading,
  removed = new Set<string>(),
) {
  const b = g.beds[i],
    p = b.plants!.find((q) => q.id === id)!
  const live = shootReading(g, p)
  if (!live || (!first && handPickIssue(g, b, p))) return back(g)
  const initial = first ?? live
  const plate = aphidPlate(initial, removed)
  const section = open({
    title: 'Brush off aphids',
    name: nameOf(p),
    location: location(g, b, p),
    plate,
    tool: 'hand',
    hint: live.aphids
      ? 'Run your finger or cursor across the aphids. Lady beetles stay on the leaf.'
      : 'No visible aphids on this shoot. Look again in a few days.',
    result: live.aphids + ' on the shoot · ' + removed.size + ' brushed off',
    note: 'Aphids can return. Earlier observations stay in your log.',
    back: () => back(g),
  })
  section.classList.add('bugs')
  workSurface(section, {
    plate,
    tool: 'hand',
    motion: 'sweep',
    label: (key) => 'Brush off aphid ' + (Number(key.slice(6)) + 1),
    preview: (hits) => aphidPlate(initial, new Set([...removed, ...hits])).svg,
    miss: () => feedback(section, 'Brush across the small pale insects to remove them.'),
    act: (ids) =>
      play({ type: 'handPick', bedId: b.id, plantingId: p.id, count: ids.length }, (next) =>
        pickAphids(next, i, id, play, back, initial, new Set([...removed, ...ids])),
      ),
  })
}

function plantPlate(
  p: Placed,
  id: string,
  x: number,
  y: number,
  r: number,
  moving?: 'plant' | 'cluster',
): CarePlate {
  return {
    width: 132,
    height: 106,
    svg: wholePlant(p, 'clear', undefined, moving),
    targets: [{ id, x, y, r }],
  }
}

export function harvestByHand(g: Garden, b: Bed, p: Placed, play: Play, back: Back, seed = false) {
  const tomato = isTomato(p),
    reserve = seed && !tomato && !p.seedStage
  const dry = p.seedStage === 'dry-pods'
  const action: GameAction = {
    type: reserve ? 'reserveSeed' : seed ? 'saveSeed' : 'harvest',
    bedId: b.id,
    plantingId: p.id,
  }
  const stem = tomatoCut(p)
  const plate = tomato
    ? plantPlate(p, 'cluster', stem.x, stem.y, 9, 'cluster')
    : dry
      ? plantPlate(p, 'pods', 63, 45, 11)
      : plantPlate(p, 'root', 66, reserve ? 53 : 62, 15, reserve ? undefined : 'plant')
  const hint = reserve
    ? 'Drag a ribbon onto the crown to leave this radish for seed.'
    : tomato
      ? 'Slide the snips up or down through the stem above the ripe tomatoes.'
      : dry
        ? 'Drag the snips across the stalk below the dry pods.'
        : 'Hold the radish at the soil line and pull upward.'
  const tool = reserve ? 'ribbon' : tomato || dry ? 'snips' : 'hand'
  const section = open({
    title: reserve ? 'Keep for seed' : seed ? 'Collect seed' : tomato ? 'Pick fruit' : 'Harvest radish',
    name: nameOf(p),
    location: location(g, b, p),
    tool,
    plate,
    hint,
    result: reserve
      ? 'In Tilth, keep a second radish for pollen. Real seed saving needs a larger group.'
      : seed && tomato
        ? 'One ripe pick goes to the shed for five mornings of cleaning and drying.'
        : tomato
          ? 'The plant stays in the bed.'
          : dry
            ? 'The seeds go to the shed.'
            : 'Pulling the root ends this planting.',
    note: reserve
      ? 'Release on the crown to tie.'
      : tomato || dry
        ? 'Release to finish the cut.'
        : 'Lower it again to let go.',
    back: () => back(g),
  })
  workSurface(section, {
    plate,
    tool,
    motion: reserve ? 'place' : tomato ? 'cut' : dry ? 'sweep' : 'pull',
    label: () => hint,
    miss: () =>
      feedback(
        section,
        reserve
          ? 'Start away from the crown and drag onto it.'
          : tomato
            ? 'Still attached. Drag along the arrow through the stem.'
            : dry
              ? 'Still attached. Sweep through the ring below the pods.'
              : 'Still rooted. Start at the short bar and pull up the full arrow.',
      ),
    act: () => play(action, seed ? back : undefined),
  })
}

export function clearingPoint(p: Placed, pull: boolean) {
  const stage = developmentalStage(p)
  const young = ['sprout', 'true-leaves', 'transplant'].includes(stage)
  const ground =
    p.stage === 'sown' ? 62 : young ? 68 : isZinnia(p) ? 82 : isTomato(p) ? 78 : p.seedStage ? 74 : 65
  return plantPlate(p, 'base', 66, ground + (pull ? 0 : -4), 12, pull ? 'plant' : undefined)
}

export function pullWeeds(g: Garden, b: Bed, stage: 'sprig' | 'mat', play: Play, back: Back) {
  const plate = weedPlate(stage)
  const section = open({
    title: 'Pull weeds',
    name: stage === 'mat' ? 'Weed patch' : 'Young volunteer',
    location: 'Plot ' + (g.beds.indexOf(b) + 1),
    plate,
    tool: 'hand',
    hint: 'Hold the stems near the soil and pull the patch upward.',
    result: 'This clears the current patch. Seeds in the soil may sprout later.',
    note: 'The crop stays in place.',
    back: () => back(g),
  })
  workSurface(section, {
    plate,
    tool: 'hand',
    motion: 'pull',
    label: () => 'Pull patch at the crown',
    miss: () => feedback(section, 'Still rooted. Start at the short bar and pull up the full arrow.'),
    act: () => play({ type: 'weed', bedId: b.id }, back),
  })
}
