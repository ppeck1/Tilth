import {
  canTicks,
  cellWater,
  barrelState,
  hasMeter,
  waterState,
  waterIndex,
  canDeliveryFraction,
  distributeWater,
  CAN_TICKS,
  dayPartName,
  productFor,
  plantsIn,
  mm,
  type Garden,
  type Bed,
  type WaterSource,
  type DayPart,
  type Placed,
} from '../core/index.ts'
import { plotSurface } from './bedmap.ts'
import { squareAt, squareNames } from './plotZoom.ts'
import { button, show, type Play } from './controls.ts'
import './wateringCan.css'

export function plotSign(g: Garden, b: Bed, square?: string) {
  if (square) return square + ' · ' + cellWater(g, b, squareNames(b).indexOf(square)).sign
  const full = waterState(g, b)
  if (b.waterCells) {
    const signs = b.waterCells.map((_, i) => cellWater(g, b, i))
    if (signs.every((s) => s.sign === signs[0].sign)) return signs[0].sign
    if (signs.some((s) => s.soggy)) return 'Water is pooling in places.'
    return 'The surface is wetter in some spots.'
  }
  return full.sign
}

const canArt = `<svg viewBox="0 0 38 27" shape-rendering="crispEdges" aria-hidden="true">
 <path fill="#243c42" d="M1 15v-5h5v2h4v2h4V8h2V4h3V2h8v2h3v4h5v2h2v9h-2v2h-5v4H14v-5h-2v-2H9v-2H6v2H1z"/>
 <path fill="#fff0b9" d="M18 8V5h2V4h6v1h2v3zm13 3h3v7h-3z"/>
 <path fill="#66c1b7" d="M15 10h14v13H15v-4h-2v-2h-3v-2H7v-2h2v1h3v2h3z"/>
 <path fill="#358784" d="M25 10h4v13H15v-3h10zM31 9h4v2h-4z"/>
 <path fill="#b9f3cb" d="M17 11h6v2h-6zm0 3h2v5h-2z"/>
 <path fill="#efae48" d="M2 11h3v6H2zm13-2h14v2H15zm0 13h14v2H15z"/>
</svg>`

// A watering session saves one command, however many times the player tips the can.
// Holding pours at a steady rate. Crossing a boundary changes where the next drop lands.
export function wateringCan(
  g: Garden,
  index: number,
  when: DayPart,
  play: Play,
  back: (next: Garden) => void,
  square?: string,
  plant?: Placed,
) {
  const b = g.beds[index],
    plants = plantsIn(b)
  const names = squareNames(b),
    columns = b.width * 2
  const crops = names.map((_, i) =>
    [
      ...new Set(
        plants.filter((p) => waterIndex(b, p.xIn, p.yIn) === i).map((p) => productFor(p.productId).name),
      ),
    ].join(', '),
  )
  const barrel = barrelState(g),
    measured = hasMeter(g)
  const fraction = canDeliveryFraction(g, b, when)
  const section = show(
    'Water · Plot ' + (index + 1),
    `
    <div class="can-work"><div class="can-top">
      <div class="can-level">${canArt}<div><b>${dayPartName(when)} · <span data-can-state></span></b>
        <progress max="${CAN_TICKS}" aria-label="Water left in can"></progress></div></div>
      ${barrel.count ? `<label><span>Fill from</span><select aria-label="Fill from" name="source"><option value="tap">Garden tap</option><option value="barrel" ${barrel.availableTicks ? '' : 'disabled'}>Rain barrel · ${mm(barrel.litres)} L</option></select></label>` : ''}
    </div>
    <small id="can-how">Hold and drag to pour. Linger to soak a spot. Each square is one foot across.</small>
    <div class="can-bed"></div>
    <div class="can-reading"><b></b><small></small></div>
    <small class="can-hint">${b.routine ? 'Any pour skips the whole plot’s routine today.' : 'Aim around each stem. Roots can reach nearby squares.'}</small></div>
    <footer>${button('back', 'Cancel')}<small role="status" data-can-count></small>${button('pour', 'Finish watering', 'check', 'primary', true)}</footer>`,
    { back: () => back(g), pour: commit },
    'can',
    'water',
  )
  const source = section.querySelector<HTMLSelectElement>('[name=source]')
  const line = section.querySelector<HTMLElement>('[data-can-state]')!
  const count = section.querySelector<HTMLElement>('[data-can-count]')!
  const level = section.querySelector('progress')!
  const finish = section.querySelector<HTMLButtonElement>('[data-do=pour]')!
  const reading = section.querySelector<HTMLElement>('.can-reading')!
  const fillFrom = () => (source?.value ?? 'tap') as WaterSource
  const { map, project } = plotSurface(b, plants, plant?.id)
  project()
  section.querySelector('.can-bed')!.append(map)
  const grid = document.createElement('div')
  grid.className = 'can-grid'
  grid.setAttribute('role', 'group')
  grid.setAttribute('aria-label', 'Watering can. Use arrow keys to move and hold Space or Enter to pour.')
  grid.setAttribute('aria-describedby', 'can-how')
  grid.style.gridTemplateColumns = 'repeat(' + columns + ',1fr)'
  grid.style.gridTemplateRows = 'repeat(' + b.height * 2 + ',1fr)'
  const cells = names.map((name) => {
    const cell = document.createElement('button')
    cell.type = 'button'
    cell.tabIndex = -1
    cell.dataset.cell = name
    grid.append(cell)
    return cell
  })
  const rose = document.createElement('div')
  rose.className = 'can-rose'
  rose.innerHTML = canArt + '<i></i><i></i><i></i>'
  rose.setAttribute('aria-hidden', 'true')
  map.append(grid, rose)
  let target = Math.max(0, names.indexOf(square ?? (plant ? squareAt(plant) : 'A1')))
  let doses = names.map(() => 0),
    before: number[] = []
  let total = 0
  let preview = b
  let pointer: number | undefined, key: string | undefined, timer: number | undefined
  let inside = true
  const room = () => canTicks(g, fillFrom(), b) - total
  const holding = () => pointer !== undefined || key !== undefined
  function commit() {
    if (!total || holding()) return
    play({ type: 'pour', bedId: b.id, source: fillFrom(), doses: [...doses], when }, back)
  }
  function paint(i: number) {
    const cell = cells[i],
      state = cellWater(g, preview, i)
    const label = names[i] + (crops[i] ? ' · ' + crops[i] : '')
    const dose = measured ? ' · ' + doses[i] + ' mm poured · ' + mm(state.total) + ' mm held' : ''
    cell.setAttribute('aria-label', label + ' · ' + state.sign + dose)
    cell.style.setProperty('--wet', String(Math.min(0.65, doses[i] * fraction * 0.105)))
    cell.classList.toggle('pool', state.soggy)
    cell.classList.toggle('poured', !!doses[i])
    if (i !== target) return
    reading.querySelector('b')!.textContent = label
    reading.querySelector('small')!.textContent = state.sign + dose
    reading.classList.toggle('pool', state.soggy)
  }
  function render() {
    const left = room()
    level.value = left
    line.textContent = !left
      ? 'Empty'
      : left === CAN_TICKS
        ? 'Full'
        : left <= CAN_TICKS / 4
          ? 'Low'
          : 'Partial'
    const n = doses.filter(Boolean).length
    count.textContent = n ? n + (n === 1 ? ' square' : ' squares') : ''
    if (source) source.disabled = total > 0
    finish.disabled = !total || holding()
    map.classList.toggle('pouring', holding() && inside && left > 0)
  }
  function aim(
    i: number,
    x = ((i % columns) + 0.5) / columns,
    y = (Math.floor(i / columns) + 0.5) / (b.height * 2),
  ) {
    cells[target].tabIndex = -1
    target = i
    cells[i].tabIndex = 0
    rose.style.left = x * 100 + '%'
    rose.style.top = y * 100 + '%'
    rose.classList.toggle('left', x > 0.72)
    paint(i)
  }
  function drop() {
    if (!inside || !room()) return
    doses[target]++
    total++
    preview = distributeWater(
      g,
      b,
      doses.map((d) => d * fraction),
    )
    paint(target)
    render()
  }
  function start() {
    before = [...doses]
    inside = true
    drop()
    render()
    timer = window.setInterval(() => {
      if (!section.isConnected || !section.closest('dialog[open]') || document.hidden) return stop(true)
      if (!room()) return clearInterval(timer)
      drop()
    }, 100)
  }
  function stop(cancel = false) {
    if (!holding()) return
    clearInterval(timer)
    pointer = key = undefined
    if (cancel) {
      doses = before
      total = doses.reduce((sum, v) => sum + v, 0)
      preview = distributeWater(
        g,
        b,
        doses.map((d) => d * fraction),
      )
      cells.forEach((_, i) => paint(i))
    }
    render()
  }
  function point(e: PointerEvent) {
    const rect = grid.getBoundingClientRect()
    const x = (e.clientX - rect.left) / rect.width,
      y = (e.clientY - rect.top) / rect.height
    inside = x >= 0 && y >= 0 && x < 1 && y < 1
    if (inside) aim(Math.floor(x * columns) + columns * Math.floor(y * b.height * 2), x, y)
    map.classList.toggle('pouring', holding() && inside && room() > 0)
  }
  grid.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0 || holding()) return
    e.preventDefault()
    grid.setPointerCapture(e.pointerId)
    pointer = e.pointerId
    point(e)
    cells[target].focus({ preventScroll: true })
    start()
  }
  grid.onpointermove = (e) => {
    if (e.isPrimary && !key && (pointer === undefined || e.pointerId === pointer)) point(e)
  }
  grid.onpointerup = (e) => {
    if (e.pointerId === pointer) stop()
  }
  grid.onpointercancel = grid.onlostpointercapture = (e) => {
    if (e.pointerId === pointer) stop(true)
  }
  grid.onkeydown = (e) => {
    if (pointer !== undefined) return
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault()
      if (!holding() && !e.repeat) {
        key = e.key
        aim(cells.indexOf(e.target as HTMLButtonElement))
        start()
      }
      return
    }
    const col = target % columns
    const offset =
      e.key === 'ArrowLeft'
        ? -Math.min(col, 1)
        : e.key === 'ArrowRight'
          ? Math.min(columns - col - 1, 1)
          : e.key === 'ArrowUp'
            ? -columns
            : e.key === 'ArrowDown'
              ? columns
              : undefined
    if (offset === undefined) return
    e.preventDefault()
    const next = target + offset
    if (next < 0 || next >= cells.length) return
    aim(next)
    cells[next].focus({ preventScroll: true })
  }
  grid.onkeyup = (e) => {
    if (e.key === key) {
      e.preventDefault()
      stop()
    }
  }
  grid.addEventListener('focusout', (e) => {
    if (key && !grid.contains(e.relatedTarget as Node | null)) stop()
  })
  // Assistive technologies can activate a button without any key or pointer events.
  grid.onclick = (e) => {
    if (e.detail || holding()) return
    const i = cells.indexOf(e.target as HTMLButtonElement)
    if (i >= 0) {
      inside = true
      aim(i)
      drop()
    }
  }
  if (source) source.onchange = render
  cells.forEach((_, i) => paint(i))
  aim(target)
  render()
}
