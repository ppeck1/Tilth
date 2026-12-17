import {
  canDeadhead,
  deadheadCount,
  inShed,
  pendingItem,
  zinniaColor,
  plantLabel,
  type FlowerHead,
  type Bed,
  type Placed,
  type Garden,
  type GameAction,
} from '../core/index.ts'
import { headPoints } from '../art/zinnia.ts'
import { button, show, type Actions, type Play } from './controls.ts'
import { wholePlant } from './wholePlant.ts'
import { handFrame, workSurface, toolButton, type Tool as HandTool } from './hands.ts'
import './zinnia.css'

const stageName = (h: FlowerHead) =>
  h.stage === 'removed'
    ? h.removal === 'collect'
      ? 'Seed collected'
      : h.removal === 'cut'
        ? 'Cut flower'
        : 'Deadheaded'
    : { bud: 'Bud', open: 'Open bloom', faded: 'Faded bloom', dry: 'Dry head' }[h.stage]
const protectedHead = (h: FlowerHead) => h.tagged || h.bagged
function describe(h: FlowerHead) {
  if (h.stage === 'bud') return 'Wait until the petals open.'
  if (h.stage === 'removed')
    return h.removal === 'collect'
      ? 'This stem has finished. Look in Shed → Seeds.'
      : 'This stem may grow another bud.'
  if (h.stage === 'dry')
    return h.bagged
      ? 'Gather the dry seeds into their own labeled packet.'
      : 'Gather now or leave overnight. Loose seed can sprout in this plot.'
  if (h.bagged) return 'The bag catches loose seeds as this head dries.'
  if (h.tagged) return 'The ribbon marks this head for seed. Leave it to dry.'
  return h.stage === 'faded'
    ? 'Snip for another chance at flowers or leave this head for seed.'
    : 'Leave it for visitors or cut it for the house vase.'
}
type Tool = Exclude<HandTool, 'fork' | 'brush'>
type Choice = Extract<GameAction, { type: 'flower' }>['care']
export function zinniaPanel(
  g: Garden,
  b: Bed,
  p: Placed,
  play: Play,
  back: (next: Garden) => void,
  tool: Tool = 'look',
  selected?: number,
  message = '',
) {
  const heads = p.heads ?? []
  if (!heads.length) return back(g)
  const plant = { bedId: b.id, plantingId: p.id }
  const head =
    heads.find((h) => h.id === selected) ??
    heads.find((h) => h.stage === 'dry') ??
    heads.find((h) => h.stage !== 'removed' && h.stage !== 'bud') ??
    heads[0]
  const bags = inShed(g, 'seedBag')
  const count = deadheadCount(p)
  const tools: [Tool, string][] = [['look', 'Look']]
  if (heads.some((h) => h.stage === 'open' || h.stage === 'faded')) tools.push(['snips', 'Snip'])
  if (heads.some((h) => h.stage === 'open' || h.stage === 'faded' || h.tagged))
    tools.push(['ribbon', 'Ribbon'])
  if (heads.some((h) => h.stage === 'faded' && !h.bagged)) tools.push(['bag', 'Bag ×' + bags])
  if (heads.some((h) => h.stage === 'dry')) tools.push(['hand', 'Gather'])
  if (!tools.some((t) => t[0] === tool)) tool = 'look'
  const hints = {
    look: 'Select a head to see its stage. Choose a tool to tend it.',
    snips:
      'Sweep across faded heads or through one open bloom for the vase. Group cuts skip protected heads.',
    ribbon: 'Drag a ribbon onto a head to mark it for seed or remove its ribbon.',
    bag: bags
      ? 'Drag Bag onto a faded head to catch loose seed as it dries. An unbagged head can still produce seed.'
      : pendingItem(g, 'seedBag')
        ? 'Seed bags arrive tomorrow. You can save seed without one.'
        : 'Optional · Order seed bags from the hardware store to catch loose seed.',
    hand: 'Drag the hand onto a dry, brown head to collect its seeds. The plant stays.',
  }
  const again = (next: Garden, mode: Tool, id: number, note = '') => {
    const bed = next.beds.find((row) => row.id === b.id)!
    const stem = bed.plants!.find((item) => item.id === p.id)
    if (!stem) return back(next)
    zinniaPanel(next, bed, stem, play, back, mode, id, note)
  }
  const actions: Actions = { back: () => back(g) }
  const buttons = tools
    .map(([key, name]) => {
      actions[key] = () => again(g, key, head.id)
      return toolButton(key, key, name, key === tool)
    })
    .join('')
  const tagged = heads.filter((h) => h.tagged).length,
    bagged = heads.filter((h) => h.bagged).length
  const section = show(
    'Tend flowers',
    `<div class="hand-caption"><b>Garden Zinnia · ${zinniaColor(p)}</b><small>Plot ${g.beds.indexOf(b) + 1} · ${plantLabel(p)}</small></div>
 <div class="hand-tools">${buttons}</div>
 <small class="z-prompt">${hints[tool]}</small>
 ${handFrame('Flower heads')}
 <div class="hand-result" role="status"><b>Head ${head.id} · ${stageName(head)}${head.bagged ? ' · Bagged' : ''}${head.tagged ? ' · Tagged' : ''}</b><small>${message || describe(head)}</small></div>
 <footer><small>${count} to trim · ${tagged} tagged · ${bagged} bagged</small>${button('back', 'Done', 'check', 'primary')}</footer>`,
    actions,
    'hands zinnia',
    'flower',
  )
  const svg = wholePlant(p, 'clear')
  const plate = {
    width: 132,
    height: 106,
    svg,
    targets: heads.map((h, i) => ({ id: String(h.id), x: headPoints[i][0], y: headPoints[i][1], r: 14 })),
  }
  function find(id: string) {
    return heads!.find((h) => String(h.id) === id)!
  }
  function single(h: FlowerHead, care: Choice) {
    const command = { type: 'flower', ...plant, headId: h.id, care } as const
    const submit = (override = false) =>
      play({ ...command, ...(override ? { override: true as const } : {}) }, (next) => {
        const lot = next.lots.find((l) => l.parentId === p.id && l.headId === h.id)
        const copy = {
          cut: 'This flower lasts a week in the house vase.',
          deadhead: 'A new bud may grow if conditions allow.',
          tag: 'Marked for seed. A group cut will skip this head.',
          untag: 'Seed ribbon removed.',
          collect: `${lot?.remaining} seeds in the shed.${h.bagged ? ' The bag caught loose seeds.' : ''}`,
          bag: 'Bag fitted. Leave this head on the plant until it dries.',
        }
        again(next, tool, h.id, copy[care])
      })
    if ((care === 'cut' || care === 'deadhead') && protectedHead(h)) {
      show(
        'Remove a protected head?',
        `<p>Head ${h.id} was marked for seed. Cutting now loses the seeds${h.bagged ? ' and the bag' : ''}.</p><footer>${button('cancel', 'Cancel')}${button('confirm', 'Cut head ' + h.id, undefined, 'primary')}</footer>`,
        { cancel: () => again(g, tool, h.id), confirm: () => submit(true) },
        '',
        'flower',
      )
    } else submit()
  }
  function bindTool() {
    const start = workSurface(section, {
      plate,
      tool,
      motion: tool === 'snips' ? 'sweep' : tool === 'look' ? 'look' : 'place',
      miss: () => {
        if (tool !== 'look')
          section.querySelector('.hand-result small')!.textContent =
            tool === 'snips'
              ? 'Drag across the head to snip.'
              : 'Start away from the head and drag the tool onto it.'
      },
      label: (id) =>
        `Head ${id} · ${stageName(find(id))}${find(id).tagged ? ' · tagged' : ''}${find(id).bagged ? ' · bagged' : ''}`,
      badges: (id) => `<span>${id}</span>`,
      act: (ids) => {
        const h = find(ids[0])
        const hint = (text?: string) => again(g, tool, h.id, text)
        switch (tool) {
          case 'snips': {
            if (ids.length === 1 && (h.stage === 'faded' || h.stage === 'open'))
              return single(h, h.stage === 'faded' ? 'deadhead' : 'cut')
            const selected = ids
              .map(find)
              .filter(canDeadhead)
              .map((v) => v.id)
            if (!selected.length)
              return hint('No heads cut. Sweep unprotected faded heads or one open bloom.')
            return play({ type: 'deadhead', ...plant, headIds: selected }, (next) =>
              again(
                next,
                tool,
                selected[0],
                'Deadheaded ' +
                  selected.map((i) => '#' + i).join(', ') +
                  '. Other heads stayed in place.',
              ),
            )
          }
          case 'bag':
            if (!bags) return hint(hints.bag)
            if (h.stage !== 'faded' || h.bagged) return hint('Choose a faded head without a bag.')
            return single(h, 'bag')
          case 'ribbon':
            if (h.stage === 'bud' || h.stage === 'removed') return hint()
            return single(h, h.tagged ? 'untag' : 'tag')
          case 'hand':
            return h.stage === 'dry' ? single(h, 'collect') : hint('Wait for a dry, brown head.')
          default:
            return hint()
        }
      },
    })
    const points = section.querySelectorAll<HTMLButtonElement>('[data-point]')
    points.forEach((el, i) => {
      const h = heads[i]
      el.dataset.stage = h.stage
      el.setAttribute('aria-pressed', String(h === head))
      el.classList.toggle(
        'eligible',
        tool === 'snips'
          ? canDeadhead(h) || (h.stage === 'open' && !protectedHead(h))
          : tool === 'bag'
            ? h.stage === 'faded' && !h.bagged
            : tool === 'hand'
              ? h.stage === 'dry'
              : false,
      )
    })
    return { start, points }
  }
  let binding = bindTool()
  // A tool can be dropped straight onto a head or armed with a tap.
  for (const el of section.querySelectorAll<HTMLButtonElement>('.hand-tools button')) {
    const mode = el.dataset.do as Tool
    if (!['ribbon', 'bag', 'hand'].includes(mode)) continue
    el.style.touchAction = 'none'
    el.onpointerdown = (e) => {
      if (e.button !== 0 || !e.isPrimary) return
      if (tool !== mode) {
        tool = mode
        binding = bindTool()
        section
          .querySelectorAll('.hand-tools button')
          .forEach((b) => b.setAttribute('aria-pressed', String(b === el)))
        section.querySelector<HTMLElement>('.z-prompt')!.textContent = hints[mode]
      }
      binding.start(e)
    }
  }
  if (selected !== undefined)
    queueMicrotask(() => binding.points[heads.indexOf(head)].focus({ preventScroll: true }))
}
