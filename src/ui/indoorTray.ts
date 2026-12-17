import { drawPacketArt, drawPlant } from '../art/index.ts'
import {
  TRAY_CELLS,
  developmentalStage,
  trayStatus,
  trayOutings,
  trayDays,
  rootingDays,
  stageName,
  dateLabel,
  gardenYear,
  type Garden,
  type Placed,
  type Tray,
} from '../core/index.ts'
import { button, safe, show, perform, type Actions, type Play } from './controls.ts'
import { type OutdoorLight } from '../core/hardening.ts'
import { assistance, harden } from './trayOuting.ts'
import { trayPortrait } from './trayPortrait.ts'
import { trayPlant } from './wholePlant.ts'
import './indoorTray.css'

// Each button paints one pane of the same window. Numbers are HTML so
// selection, focus and large type still work on small touch screens.
function drawPot(canvas: HTMLCanvasElement, cell: number, plant?: Placed, light?: OutdoorLight) {
  const ctx = canvas.getContext('2d')!
  const paint = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color
    ctx.fillRect(x, y, w, h)
  }
  paint(0, 0, 28, 36, '#a4d7d8')
  paint(0, 12, 28, 10, '#c6ecda')
  for (let i = 0; i < 28; i++) {
    const x = i + cell * 28
    const top = 17 + Math.floor(2 * Math.sin(x / 4))
    paint(i, top, 1, 10, '#95c494')
    paint(i, top + 3, 1, 7, '#739e70')
  }
  if (light) {
    // The same pot on three parts of the garden bench.
    if (light !== 'shade') {
      const x = light === 'morning' ? 4 : 22
      const y = light === 'morning' ? 10 : 4
      paint(x - 3, y - 2, 7, 5, '#ffe478')
      paint(x - 2, y - 3, 5, 7, '#fff39b')
      paint(x - 2, y - 2, 5, 5, '#ffffd1')
    }
    if (light !== 'sun') {
      const edge = light === 'shade' ? 0 : 17
      paint(edge, 0, 28, 5, '#417151')
      for (let i = edge; i < 28; i += 4) paint(i, 4, 5, 2 + (i % 3), '#57975a')
    }
  } else {
    const bar = cell % 2 === 0 ? 24 : 0
    paint(bar, 0, 4, 25, '#ad633a')
    paint(bar + 1, 0, 2, 25, '#edac64')
    paint(0, 4, 28, 3, '#aa6037')
    paint(0, 4, 28, 2, '#ffde95')
  }
  paint(0, 25, 28, 11, '#ce834d')
  paint(0, 25, 28, 2, '#f6bc6a')
  const x = 14
  paint(x - 8, 32, 18, 2, '#865033')
  paint(x - 7, 24, 14, 9, '#632f2c')
  paint(x - 6, 26, 12, 6, '#ad5736')
  paint(x - 5, 27, 7, 5, '#e6814b')
  paint(x - 9, 22, 18, 5, '#733f2f')
  paint(x - 8, 23, 16, 3, '#ef9656')
  paint(x - 7, 22, 14, 2, '#583534')
  paint(x - 7, 25, 8, 1, '#ffd38c')
  if (plant) {
    if (developmentalStage(plant) === 'true-leaves') {
      ctx.translate(x, 23)
      ctx.scale(0.75, 0.75)
      drawPlant(ctx, 0, 0, 'tomato', plant.stage)
    } else drawPlant(ctx, x, 23, 'tomato', plant.stage)
  } else {
    paint(x - 4, 14, 9, 3, '#44785b')
    paint(x - 1, 11, 3, 9, '#44785b')
    paint(x - 3, 15, 7, 1, '#fff9ba')
    paint(x, 12, 1, 7, '#fff9ba')
  }
  if (light === 'shade') paint(0, 0, 28, 36, '#20394045')
}

type Visit = (next: Garden) => void
export function indoorTray(
  g: Garden,
  play: Play,
  back: Visit,
  seeds: Visit,
  selected?: number,
  expanded = false,
) {
  const trays = g.trays ?? []
  const rooting = (g.cuttings ?? []).filter((j) => j.status === 'rooting')
  const due = rooting.some((j) => g.day - j.refreshed >= 2)
  const lots = g.lots.filter((l) => l.productId === 'italian-roma-bush-seed' && l.remaining)
  const starts = g.lots.filter(
    (l) => (l.source === 'tray' || l.source === 'cutting') && l.remaining,
  ).length
  const cells = Array.from({ length: TRAY_CELLS }, (_, i) => {
    const cell = i + 1
    const tray = trays.find((t) => t.cell === cell)
    const plant = tray && trayPortrait(g, tray)
    const status = tray && trayStatus(g, tray)
    const attention = status?.dry ? 'Dry' : status?.wet ? 'Waterlogged' : ''
    return { cell, tray, plant, attention, ready: status && !status.wait && !tray?.autoHarden }
  })
  let active =
    selected ??
    cells.find((c) => c.attention)?.cell ??
    cells.find((c) => c.ready)?.cell ??
    trays[0]?.cell ??
    1
  const actions: Actions = {
    back: () => back(g),
    seeds: () => seeds(g),
    cuttings: () => cuttingTray(g, play, refresh, seeds),
    out0: () => {
      const { tray, plant } = cells[active - 1]
      if (tray && g.stewardship)
        return harden(g, tray, play, refresh, seeds, (canvas, light) =>
          drawPot(canvas, active, plant, light),
        )
      if (tray) return play({ type: 'harden', trayId: tray.id }, refresh)
    },
    start0: () => {
      const lot = lots[detail.querySelector('select')?.selectedIndex ?? 0]
      if (lot) return play({ type: 'startTray', cell: active, lotId: lot.id }, refresh)
    },
  }
  for (const care of [
    'manual',
    'assist',
    'lamp',
    'shade',
    'drain',
    'repot',
    'water',
    'assistHardening',
    'manualHardening',
  ] as const) {
    actions[care] = () => {
      const tray = cells[active - 1].tray
      if (tray) return play({ type: 'trayCare', trayId: tray.id, care }, refresh)
    }
  }
  function refresh(next: Garden) {
    indoorTray(next, play, back, seeds, active, carePanel.open)
  }
  const pots = cells
    .map(({ cell, plant, ready, attention }) => {
      actions['cell' + cell] = () => inspect(cell)
      const label = plant
        ? 'Roma · ' +
          stageName(plant) +
          (ready ? ' · Ready to harden off' : attention ? ' · ' + attention : '')
        : 'Empty'
      return `<button type="button" data-do="cell${cell}" class="tray-cell" aria-controls="tray-inspect" aria-label="Cell ${cell} · ${label}" aria-pressed="${cell === active}">
      <canvas width="28" height="36" aria-hidden="true"></canvas><span>${cell}</span>${ready || attention ? '<b aria-hidden="true">' + (attention ? '!' : '☀') + '</b>' : ''}</button>`
    })
    .join('')
  const panel = show(
    'Indoor seed tray',
    `<div class="tray-heading"><h3>Italian Roma Bush</h3><small>${trays.length} / ${TRAY_CELLS} cells</small></div>
      <div class="tray-window" role="group" aria-label="Choose a tray cell">${pots}</div>
      <div id="tray-inspect" aria-live="polite"></div>
      <details class="tray-care"${expanded ? ' open' : ''}><summary>Tray care</summary>
        <div class="pot-options"></div>
        <small>${g.lifelike ? 'Check hand-watered pots daily. Weak light can stretch stems. Pot up before roots circle.' : 'Tilth waters each cell and assumes emergence.'} ${g.stewardship ? 'After four weeks of growth, harden off on ten suitable days. Assistance handles outings for this pot only. Watering is separate.' : g.seasonal ? 'After four weeks of growth, start each hardening step on a mild day at least a week apart.' : 'In accelerated practice, allow four nights indoors and three mild days for hardening.'} Move hardened starts outside after frost risk passes.</small>
      </details>
      <footer>${button('back', 'Shed', 'shed')}${button('cuttings', 'Cuttings' + (due ? ' · Change water' : rooting.length ? ' · ' + rooting.length : ''), 'sprout')}${button('seeds', starts ? 'Seeds · ' + starts + ' ready' : 'Seeds', 'seeds')}</footer>`,
    actions,
    'wide indoor-tray',
    'sprout',
  )
  const detail = panel.querySelector<HTMLElement>('#tray-inspect')!
  const carePanel = panel.querySelector<HTMLDetailsElement>('.tray-care')!
  const options = panel.querySelector<HTMLElement>('.pot-options')!
  const buttons = panel.querySelectorAll<HTMLButtonElement>('.tray-cell')
  buttons.forEach((b, i) => drawPot(b.querySelector('canvas')!, i + 1, cells[i].plant))
  inspect(active)

  function inspect(cell: number) {
    active = cell
    buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(i + 1 === cell)))
    const { tray, plant } = cells[cell - 1]
    options.innerHTML = ''
    if (tray && plant) {
      detail.innerHTML = study(g, tray, plant)
      if (g.lifelike) {
        options.innerHTML = `${tray.manual ? button('assist', 'Auto-water', 'water') : button('manual', 'Water by hand', 'water')}
          ${tray.dim ? button('lamp', 'Use grow light', 'sun') : button('shade', 'Move to dim shelf')}
          ${trayStatus(g, tray).repot ? button('repot', 'Pot up', 'sprout') : ''}
          ${g.stewardship ? assistance(tray) : ''}`
        const pour = detail.querySelector<HTMLButtonElement>('[data-pour]')
        if (pour) holdToPour(pour, actions.water)
      }
    } else {
      const options = lots
        .map(
          (l, i) =>
            `<option value="${i}">${l.label ? safe(l.label) + ' · ' : ''}${dateLabel(l.receivedDay)} · Year ${gardenYear(l.receivedDay)} · ${l.remaining} left</option>`,
        )
        .join('')
      const packet =
        lots.length > 1
          ? `<select aria-label="Seed packet">${options}</select>`
          : lots[0]?.label
            ? `<small>${safe(lots[0].label)}</small>`
            : ''
      detail.innerHTML = `<canvas width="80" height="80" aria-hidden="true"></canvas>
       <div><h3>Cell ${cell} · Empty</h3>${lots.length ? `<small>1 seed · ¼ in deep${lots.length === 1 ? ' · ' + lots[0].remaining + ' left' : ''}</small>${packet}${button('start0', 'Sow Roma', 'seeds', 'primary')}` : '<small>Order Roma seeds on the house computer.</small>'}</div>`
      drawPacketArt(detail.querySelector('canvas')!.getContext('2d')!, 'tomato')
    }
  }
}

function study(g: Garden, tray: Tray, plant: Placed) {
  const { wait, step, growth, dry, wet, leggy, bound } = trayStatus(g, tray)
  const grown = growth >= trayDays(g)
  const paused = g.stewardship && wait
  const next = grown
    ? `<small>${paused || 'Next · ' + step} (${tray.outings + (paused ? 0 : 1)}/${trayOutings(g)})</small>`
    : ''
  const outside =
    g.stewardship && grown
      ? button(
          'out0',
          tray.autoHarden ? 'Assisted hardening' : 'Harden off',
          'sun',
          !wait && !tray.autoHarden ? 'primary' : '',
        )
      : button('out0', wait || 'Harden off', 'sun', 'primary', !!wait)
  const moisture = !tray.manual
    ? 'Auto-water'
    : dry
      ? 'Dry'
      : wet
        ? 'Waterlogged'
        : tray.moisture === 1
          ? 'Drying'
          : 'Moist'
  const notes = [
    moisture,
    tray.dim ? 'Dim shelf' : 'Grow light',
    !grown && tray.autoHarden && 'Outings planned',
    leggy && 'Leggy',
    bound ? 'Circling roots' : tray.largerPot && 'Large pot',
  ]
    .filter(Boolean)
    .join(' · ')
  const water = wet
    ? button('drain', 'Drain excess', 'water')
    : tray.manual
      ? '<button type="button" data-pour>Hold to water</button>'
      : ''
  return `${trayPlant(plant, { leggy, bound, largerPot: tray.largerPot, dim: tray.dim })}<div>
    <small>Cell ${tray.cell} · Sown ${dateLabel(tray.started)}</small>
    <h3>${stageName(plant)}</h3>
    ${g.lifelike ? '<small>' + notes + '</small>' + water : ''}
    ${next}
    ${outside}
   </div>`
}

// A quick tap only selects a pot. Commit a pour on release after the fill.
function holdToPour(b: HTMLButtonElement, water: () => unknown) {
  let start = 0
  let poured = false
  const press = () => {
    if (b.classList.contains('pouring')) return
    poured = false
    start = performance.now()
    b.classList.add('pouring')
  }
  const release = () => {
    if (!b.classList.contains('pouring')) return false
    b.classList.remove('pouring')
    return performance.now() - start >= 350
  }
  b.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) return
    b.setPointerCapture(e.pointerId)
    press()
  }
  b.onpointerup = (e) => {
    if (e.isPrimary) poured = release() && document.elementFromPoint(e.clientX, e.clientY) === b
  }
  // Wait for the touch-generated click before replacing this control.
  // Otherwise the same tap can land on Drain in the refreshed panel.
  b.onclick = () => {
    if (poured) void perform(water)
    poured = false
  }
  b.onpointercancel = b.onblur = () => {
    release()
    poured = false
  }
  b.onkeydown = (e) => {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault()
      press()
    }
  }
  b.onkeyup = (e) => {
    if ((e.key === ' ' || e.key === 'Enter') && release()) void perform(water)
  }
}

function cuttingTray(g: Garden, play: Play, back: Visit, seeds: Visit) {
  const actions: Actions = { tray: () => back(g), seeds: () => seeds(g) }
  const cuttings = (g.cuttings ?? [])
    .filter((j) => j.status === 'rooting')
    .map((j, i) => {
      actions['refresh' + i] = () =>
        play({ type: 'refresh', cuttingId: j.id }, (next) => cuttingTray(next, play, back, seeds))
      return `<article><div><b>Roma · Plot ${g.beds.findIndex((b) => b.id === j.bedId) + 1}${j.shoot ? ' · ' + j.shoot + ' shoot' : ''}</b><small>Started ${dateLabel(j.started)} · Water changed ${dateLabel(j.refreshed)}${g.day - j.refreshed >= 2 ? ' · Change today' : ''}</small></div>${button('refresh' + i, j.refreshed === g.day ? 'Fresh today' : 'Change water', 'water', '', j.refreshed === g.day)}</article>`
    })
  const rooted = g.lots.filter((l) => l.source === 'cutting' && l.remaining).length
  show(
    'Seed tray · Cuttings',
    (cuttings.join('') || '<p>Snip a side shoot from a flowering tomato to start a cutting here.</p>') +
      (cuttings.length
        ? `<small>Change the water every two days for ${rootingDays(g)} nights.</small>`
        : '') +
      `<footer>${button('tray', 'Seed tray', 'sprout')}${button('seeds', rooted ? 'Seeds · ' + rooted + ' rooted' : 'Seeds', 'seeds')}</footer>`,
    actions,
    'wide',
    'sprout',
  )
}
