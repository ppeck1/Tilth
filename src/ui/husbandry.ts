import { paleLeaves } from '../core/nutrients.ts'
import { LAB_FEE } from '../core/hardware.ts'
import {
  equipment,
  supplyKeys,
  supplyIssue,
  productsForPlots,
  dateLabel,
  FEED_INTERVAL,
  CONTROL_INTERVAL,
  installations,
  inShed,
  type Bed,
  type Garden,
  type Placed,
  type GameAction,
  productFor,
  plantLabel,
  plantsIn,
  soilRecovery,
  spent,
} from '../core/index.ts'
import { button, show, type Play, type Actions } from './controls.ts'
import { soilReports } from './reports.ts'
import { itemArt, packageLabel } from './market.ts'
import { clearingPoint } from './directCare.ts'
import { handFrame, workSurface } from './hands.ts'
import './husbandry.css'

type ReturnToPlot = (garden: Garden) => void
function tillByHand(i: number, cancel: () => void, turn: () => void) {
  const section = show(
    'Till plot ' + (i + 1),
    `<p>Pull the fork across the bed or down each strip.</p>
    ${handFrame('Turn over the soil')}
    <div class="hand-result" role="status"></div>
    <small>Mixing helps plant remains break down at first. Soil fungi need time to recover, slowing compost breakdown. Tilling also buries loose seed.</small>
    <footer>${button('cancel', 'Cancel')}${button('finish-till', 'Finish tilling', 'shovel', 'primary', true)}</footer>`,
    { cancel, 'finish-till': turn },
    'hands',
    'shovel',
  )
  const strips = Array.from({ length: 4 }, (_, i) => ({ id: String(i), x: 19 + i * 30, y: 34, r: 14 }))
  const done = new Set<string>()
  const render = (
    hits?: ReadonlySet<string>,
  ) => `<svg viewBox="0 0 128 68" shape-rendering="crispEdges" aria-hidden="true"><path fill="#73402c" d="M0 0h128v68H0z"/>
    ${strips
      .map(
        ({ id, x }) =>
          `<g transform="translate(${x - 15} 4)">${
            hits?.has(id) || done.has(id)
              ? '<path fill="#673621" d="M0 0h30v60H0z"/><path fill="#a25e37" d="M1 0h11v60H1zM16 0h10v60H16z"/><path fill="#d99255" d="M1 0h3v60H1zM16 0h2v60H16z"/><path fill="#ce804c" d="M4 12h7v3H4zM17 45h8v4h-8zM19 5h5v2h-5z"/>'
              : '<path fill="#be814d" d="M0 0h30v60H0z"/><path fill="#8a4e2c" d="M1 3h4v2H1zM13 52h5v3h-5zM20 15h5v4h-5z"/><path fill="#ecc481" d="M5 42h6v3H5zM11 9h5v4h-5zM24 54h4v3h-4z"/>'
          }</g>`,
      )
      .join('')}</svg>`
  const draw = () => {
    const remaining = strips.filter((s) => !done.has(s.id))
    section.querySelector('.hand-result')!.textContent =
      done.size + ' of 4 strips turned · ' + (remaining.length ? 'Preview' : 'Ready to finish')
    section.querySelector<HTMLButtonElement>('[data-do=finish-till]')!.disabled = !!remaining.length
    workSurface(section, {
      plate: { width: 128, height: 68, targets: remaining, svg: render() },
      tool: 'fork',
      motion: 'till',
      label: (id) => 'Turn strip ' + (Number(id) + 1),
      preview: render,
      miss: () => {
        section.querySelector('.hand-result')!.textContent =
          done.size + ' of 4 strips turned · Pull farther through the soil.'
      },
      act: (ids) => {
        ids.forEach((id) => done.add(id))
        draw()
      },
    })
  }
  draw()
}
type Guide = (back: () => void, card?: string) => void
export function soilRecord(g: Garden, i: number, play: Play, returnToPlot: ReturnToPlot, guide: Guide) {
  const b = g.beds[i]
  const n = b.nutrition!
  const plants = plantsIn(b)
  const held = plants.reduce((sum, p) => sum + p.heldN, 0)
  const pools = [
    ['Available', n.available],
    ['In plants', held],
    ['In roots left', n.roots],
    ['In tops left', n.tops],
    ['Removed', n.exported],
    ['Compost added', n.added],
    ['In compost', n.compost ?? 0],
  ]
  const rate = Math.max(0, (n.tilledDay ?? -10) + 3 - g.day)
  const refresh = (next: Garden) => soilRecord(next, i, play, returnToPlot, guide)
  const actions: Actions = {
    'guide-soil': () => guide(() => refresh(g), 'tilth.soil'),
    sample: () => play({ type: 'sample', bedId: b.id }, refresh),
    lab: () => play({ type: 'sample', bedId: b.id, lab: true }, refresh),
    castings: () => play({ type: 'castings', bedId: b.id }, refresh),
  }
  const waiting = g.samples?.some((s) => s.bedId === b.id && s.dueDay > g.day)
  const kits = inShed(g, 'kit')
  const supplies = supplyKeys
    .map((item) => {
      const stock = inShed(g, item)
      if (!stock) return ''
      const product = productsForPlots[item]
      const key = 'label-' + item
      const issue = supplyIssue(g, b, item)
      const label = () =>
        show(
          'Plot ' + (i + 1) + ' · ' + (product.grade ? 'Plant food' : 'Pest control'),
          `${packageLabel(item)}<p>${issue || 'Use one on plot ' + (i + 1) + '?'} </p><footer>${button('back', 'Cancel')}${button('learn', 'Guide', 'book')}${button('use', 'Apply', 'sprout', 'primary', !!issue)}</footer>`,
          {
            back: () => refresh(g),
            learn: () => guide(label, product.grade ? 'tilth.npk' : 'tilth.control'),
            use: () => play({ type: 'applyProduct', item, bedId: b.id }, refresh),
          },
          'wide',
          'shovel',
        )
      actions[key] = label
      return `<article>${itemArt(item)}<div><b>${product.name}</b><small>${product.grade ?? 'Pest control'} · ${stock} in shed</small></div>${button(key, 'Read label')}</article>`
    })
    .join('')
  const lastFeed =
    b.lastFeedDay !== undefined && g.day < b.lastFeedDay + FEED_INTERVAL
      ? `<small>Mineral feed applied ${dateLabel(b.lastFeedDay)} · Next from ${dateLabel(b.lastFeedDay + FEED_INTERVAL)}</small>`
      : ''
  const treated =
    b.treatment && g.day < b.treatment.day + CONTROL_INTERVAL
      ? `<small>${productsForPlots[b.treatment.item].name} · ${dateLabel(b.treatment.day)} · Scout again before treating.</small>`
      : ''
  actions.npk = () => guide(() => refresh(g), 'tilth.npk')
  const castings = inShed(g, 'castings')
  const dressed = g.journal.some((e) => e.type === 'castings' && e.day === g.day && e.bedId === b.id)
  const struggling = g.stewardship && b.plants?.some((p) => p.exhaustionDays || paleLeaves(p))
  const urgent = b.plants?.some((p) => p.exhaustionDays)
  const soilAdvice = struggling
    ? `<p class="soil-advice"><b>${urgent ? 'Growth has stalled' : 'Pale leaves'}</b> · Check for dry or waterlogged soil. ${n.compost ? 'Compost is already breaking down. Keep the soil moist and check again tomorrow.' : urgent ? 'Check past tests. A feed can act today. Compost and slow soil reserves release after growth, so they may come too late.' : 'A basic test can help narrow down the cause. Compost adds nutrients over several moist days.'}</p>`
    : ''
  const gear = installations.map((item) => {
    if (item !== 'sensor' && item !== 'mesh') return ''
    if (!b[item] && !inShed(g, item)) return ''
    actions['equip-' + item] = () =>
      play({ type: 'equip', bedId: b.id, item, install: !b[item] }, refresh)
    return `<article><div><b>${equipment[item].name}</b><small>${b[item] ? 'Installed here' : inShed(g, item) + ' available'}</small></div>${button('equip-' + item, b[item] ? 'Return to shed' : 'Install')}</article>`
  })
  function change(care: Extract<GameAction, { type: 'soil' }>['care']) {
    play({ type: 'soil', bedId: b.id, care }, refresh)
  }
  show(
    `Soil · Plot ${i + 1}`,
    `${
      g.living
        ? `<h3>Soil care</h3>${soilAdvice}
    ${soilReports(g, b)}
    <div class="inline">${kits ? button('sample', waiting ? 'Sample pending' : g.stewardship ? 'Basic · 1 kit' : 'Send sample · 1 kit', 'shovel', 'primary', waiting) : ''}${kits && !waiting && g.stewardship ? button('lab', 'Lab · 1 kit + ' + LAB_FEE + ' coins', 'shovel', '', g.coins < LAB_FEE) : ''}</div>${kits && !waiting && g.stewardship ? '<small>Basic gives approximate pH and nutrient bands in two mornings. Lab adds a detailed soil breakdown in four mornings.</small>' : ''}<details class="garden-extra"><summary>Soil guide</summary><div class="inline">${button('guide-soil', 'Reading the soil', 'book')}${g.memory ? button('npk', 'Understanding NPK', 'book') : ''}</div></details>
    ${lastFeed}${treated}${supplies}${gear.join('')}`
        : `<h3>Nitrogen record</h3>
  <p>The plot began with 120 N points. Seeds use reserves. ${g.seasonal ? 'As plants develop, they take up nitrogen at intervals. A root or fruit harvest carries some of it away.' : 'After emergence a growth day costs 1 for radish or 3 for tomato. Partial uptake counts toward the next growth day.'}</p>
  <dl class="soil-pools">${pools.map(([label, amount]) => `<div><dt>${label}</dt><dd>${amount}</dd></div>`).join('')}</dl>
  <small>Game units only. On moist nights each residue pile returns up to ${rate ? 2 : 1} points per night. ${rate ? `Faster breakdown for ${rate} more night${rate === 1 ? '' : 's'}.` : ''}</small>`
    }
  <article><div><b>${b.mulch ? 'Sheet mulch in place' : 'Uncovered ground'}</b><small>Cover bare soil around the plants.</small></div>
  ${b.mulch ? button('uncover', 'Uncover') : button('mulch', 'Sheet mulch', 'sprout')}</article>
  <article><div><b>Mature compost</b><small>${n.compost ? 'A batch is breaking down.' : 'Spread one batch on the plot.'}</small></div>${button('compost', n.compostDay === g.day ? 'Added today' : n.compost ? 'Breaking down' : 'Add compost', undefined, '', !!n.compost)}</article>
  ${castings || dressed ? `<article><div><b>Vermicompost</b><small>${castings} bags of worm castings in shed</small></div>${button('castings', dressed ? 'Added today' : 'Top-dress · 1 bag', undefined, '', dressed || !castings)}</article>` : ''}
  <article><div><b>Whole-bed tillage</b><small>${plants.length || b.mulch ? 'Clear plants and uncover first. ' : ''}${g.flowers ? 'Turns under weeds and loose seed. Disturbs soil fungi.' : ''}</small>
  ${soilRecovery(b, g.day) ? '<small>Fungal networks recovering · Slower compost breakdown. Tilling again extends recovery.</small>' : ''}</div>${button('till', n.tilledDay === g.day ? 'Tilled today' : 'Till bed', 'shovel', '', !!plants.length || !!b.squash || b.mulch || n.tilledDay === g.day)}</article>
  <footer>${button('back', 'Back to plot', undefined, 'primary')}</footer>`,
    {
      ...actions,
      back: () => returnToPlot(g),
      uncover: () => change('uncover'),
      mulch: () => change('mulch'),
      till: () =>
        tillByHand(
          i,
          () => refresh(g),
          () => change('till'),
        ),
      compost: () => change('compost'),
    },
    'wide',
    'shovel',
  )
}

export function clearPlant(g: Garden, b: Bed, p: Placed, play: Play, back: ReturnToPlot) {
  const valuable = p.heads?.some((h) => h.stage === 'dry' || h.tagged || h.bagged)
  const section = show(
    'Clear one plant',
    `<div class="hand-caption"><b>${productFor(p.productId).name}</b><small>${plantLabel(p)}</small></div>
 <div class="clear-options"><label>Roots<select name="roots"><option value="cut">Leave roots</option><option value="pull">Pull roots</option></select></label>
 <label>Tops<select name="tops"><option value="remove">Remove tops</option><option value="leave">Leave to decay</option></select></label></div>
 ${handFrame('Clear this plant')}
 <div role="status" class="hand-result" data-warning></div>
 <footer><small>${valuable ? 'Tagged, bagged and dry heads will be lost.' : spent(p) ? 'All fruit has been picked.' : 'Any unpicked crop will be lost.'}</small>${button('back', 'Cancel')}</footer>`,
    { back: () => back(g) },
    'hands clearing',
    'shovel',
  )
  const roots = section.querySelector<HTMLSelectElement>('[name=roots]')!
  const tops = section.querySelector<HTMLSelectElement>('[name=tops]')!
  function explain() {
    const choice = { roots: roots.value as 'cut' | 'pull', tops: tops.value as 'remove' | 'leave' }
    const pull = choice.roots === 'pull'
    const text =
      p.stage === 'sown'
        ? pull
          ? 'Hold the mound and pull upward to remove this planting.'
          : 'Drag across the mound to clear the planting.'
        : pull
          ? 'Hold the base and pull upward to lift the roots.'
          : 'Drag the snips through the base. Roots stay in the bed.'
    const seeds =
      g.flowers &&
      !p.droppedSeed &&
      (p.seedStage === 'dry-pods' || p.heads?.some((h) => h.stage === 'dry' && !h.bagged))
    section.querySelector('.hand-result')!.textContent =
      text + (seeds && choice.tops === 'leave' ? ' Loose seed can sprout here later.' : '')
    workSurface(section, {
      plate: clearingPoint(p, pull),
      tool: pull ? 'hand' : 'snips',
      motion: pull ? 'pull' : 'sweep',
      label: () => text,
      miss: () => {
        section.querySelector('.hand-result')!.textContent = pull
          ? 'Still rooted. Start at the short bar and pull up the full arrow.'
          : 'Still in place. Sweep through the ring at the base.'
      },
      act: () => play({ type: 'clear', bedId: b.id, plantingId: p.id, ...choice }, back),
    })
  }
  section.onchange = explain
  explain()
}
