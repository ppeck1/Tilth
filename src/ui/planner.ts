import { BED_COST, GRID_HEIGHT, GRID_WIDTH, bedSize, canPlace } from '../core/index.ts'
import type { GameAction, Garden } from '../core/index.ts'
import { icon } from './icons.ts'
import './planner.css'

type Build = Extract<GameAction, { type: 'build' }>

function firstSpot(garden: Garden): Build | undefined {
  for (const rotated of [false, true]) {
    for (let y = 0; y < GRID_HEIGHT; y++) {
      for (let x = 0; x < GRID_WIDTH; x++) {
        if (canPlace(garden, x, y, rotated)) return { type: 'build', kind: 'native', x, y, rotated }
      }
    }
  }
}

// Bake a small grass texture once per opening. Moving a stake only moves the overlay.
function lawn(canvas: HTMLCanvasElement) {
  canvas.width = GRID_WIDTH * 16
  canvas.height = GRID_HEIGHT * 16
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#96b656'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  const shades = ['#8bac4a', '#a8c35a', '#86a751', '#afc956']
  for (let i = 0; i < 1120; i++) {
    const x = (i * 139 + i * i) % canvas.width
    const y = (i * 31 + Math.floor(i / 7)) % canvas.height
    ctx.fillStyle = shades[i % shades.length]
    ctx.fillRect(x, y, 1 + (i % 5), 1 + (i % 2))
    if (i % 9 === 0) {
      ctx.fillStyle = '#708f40'
      ctx.fillRect(x, y, 3, 1)
      ctx.fillRect(x + 1, y - 1, 1, 1)
      ctx.fillStyle = '#c5d966'
      ctx.fillRect(x, y - 1, 1, 1)
      ctx.fillRect(x + 2, y - 2, 1, 2)
    }
  }
}

function position(plot: HTMLElement, x: number, y: number, width: number, height: number) {
  plot.style.left = `${(100 * x) / GRID_WIDTH}%`
  plot.style.top = `${(100 * y) / GRID_HEIGHT}%`
  plot.style.width = `${(100 * width) / GRID_WIDTH}%`
  plot.style.height = `${(100 * height) / GRID_HEIGHT}%`
}

export function showPlanner(container: HTMLElement, garden: Garden, onBuild: (action: Build) => void) {
  const first = firstSpot(garden)
  const draft: Build = first ?? { type: 'build', x: 0, y: 0, rotated: false, kind: 'native' }
  const panel = document.createElement('div')
  panel.className = 'planner'
  panel.innerHTML = `
    <div class="plan-material" role="group" aria-label="Bed type">
      <button type="button" data-kind="native">In-ground <span>Free</span></button>
      <button type="button" data-kind="raised">Raised bed <span>${icon('coin')}${BED_COST.raised} coins</span></button>
    </div>
    <div class="plan-bar">
      <strong class="plan-size"></strong>
      <button type="button" class="plan-rotate">
        <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" fill="currentColor">
          <path d="M2 4h2v2h2V4h2V2h7v2h2v2h2v8h-2v2h-2v2H7v-3h7v-2h2V7h-2V5H9v2H7v1h3v2H2z"/>
        </svg>Rotate
      </button>
    </div>
    <div class="plan-map" role="grid" aria-label="Bed position" aria-describedby="plan-help">
      <canvas aria-hidden="true"></canvas>
    </div>
    <div class="plan-help" id="plan-help">2 ft grid · Tap, drag or use arrow keys.</div>
    <div class="plan-bar">
      <div class="plan-cost" role="status"></div>
      <button type="button" class="primary plan-place">Place bed</button>
    </div>`
  container.replaceChildren(panel)
  const map = panel.querySelector<HTMLElement>('.plan-map')!
  const size = panel.querySelector<HTMLElement>('.plan-size')!
  const price = panel.querySelector<HTMLElement>('.plan-cost')!
  const place = panel.querySelector<HTMLButtonElement>('.plan-place')!
  const materials = panel.querySelectorAll<HTMLButtonElement>('[data-kind]')
  const cells: HTMLElement[] = []
  lawn(map.querySelector('canvas')!)
  for (let y = 0; y < GRID_HEIGHT; y++) {
    const row = document.createElement('div')
    row.setAttribute('role', 'row')
    for (let x = 0; x < GRID_WIDTH; x++) {
      const cell = document.createElement('div')
      cell.setAttribute('role', 'gridcell')
      const bed = garden.beds.findIndex(
        (b) => x >= b.x && x < b.x + b.width && y >= b.y && y < b.y + b.height,
      )
      cell.setAttribute(
        'aria-label',
        `Row ${y + 1}, column ${x + 1}, ${bed < 0 ? 'lawn' : 'plot ' + (bed + 1)}`,
      )
      row.append(cell)
      cells.push(cell)
    }
    map.append(row)
  }
  garden.beds.forEach((bed, index) => {
    const plot = document.createElement('div')
    plot.className = 'plan-plot ' + bed.kind
    plot.setAttribute('aria-hidden', 'true')
    plot.textContent = String(index + 1)
    position(plot, bed.x, bed.y, bed.width, bed.height)
    map.append(plot)
  })
  const ghost = document.createElement('div')
  ghost.className = 'plan-ghost'
  ghost.setAttribute('aria-hidden', 'true')
  ghost.innerHTML = '<i></i><i></i><i></i><i></i>'
  map.append(ghost)

  function preview(focus = false) {
    const { width, height } = bedSize(draft.rotated)
    draft.x = Math.max(0, Math.min(draft.x, GRID_WIDTH - width))
    draft.y = Math.max(0, Math.min(draft.y, GRID_HEIGHT - height))
    const { x, y, kind, rotated } = draft
    position(ghost, x, y, width, height)
    size.textContent = `${width * 2} × ${height * 2} ft`
    for (const button of materials)
      button.setAttribute('aria-pressed', String(button.dataset.kind === kind))
    for (const cell of cells) cell.tabIndex = -1
    const active = cells[y * GRID_WIDTH + x]
    active.tabIndex = 0
    if (focus) active.focus({ preventScroll: true })
    const clear = canPlace(garden, x, y, rotated)
    const balance = garden.coins - BED_COST[kind]
    place.disabled = !clear || balance < 0
    ghost.classList.toggle('blocked', !clear)
    price.classList.toggle('blocked', place.disabled)
    price.textContent = !first
      ? 'No space for another bed.'
      : !clear
        ? 'Move clear of other beds.'
        : balance < 0
          ? `Need ${-balance} more coin${balance === -1 ? '' : 's'}.`
          : `${balance} coin${balance === 1 ? '' : 's'} left`
  }

  for (const button of materials)
    button.onclick = () => {
      draft.kind = button.dataset.kind === 'raised' ? 'raised' : 'native'
      preview()
    }
  panel.querySelector<HTMLButtonElement>('.plan-rotate')!.onclick = () => {
    draft.rotated = !draft.rotated
    preview()
  }
  place.onclick = () => {
    if (!place.disabled) onBuild({ ...draft })
  }
  map.onkeydown = (event) => {
    switch (event.key) {
      case 'ArrowLeft':
        draft.x--
        break
      case 'ArrowRight':
        draft.x++
        break
      case 'ArrowUp':
        draft.y--
        break
      case 'ArrowDown':
        draft.y++
        break
      default:
        return
    }
    event.preventDefault()
    event.stopPropagation()
    preview(true)
  }

  function pointerCell(event: PointerEvent) {
    const bounds = map.getBoundingClientRect()
    return {
      x: Math.floor(((event.clientX - bounds.left) / bounds.width) * GRID_WIDTH),
      y: Math.floor(((event.clientY - bounds.top) / bounds.height) * GRID_HEIGHT),
    }
  }
  let offsetX = 0,
    offsetY = 0
  map.onpointerdown = (event) => {
    if (event.button !== 0 || !event.isPrimary) return
    event.preventDefault()
    const { x, y } = pointerCell(event)
    const { width, height } = bedSize(draft.rotated)
    const inside = x >= draft.x && x < draft.x + width && y >= draft.y && y < draft.y + height
    offsetX = inside ? x - draft.x : 0
    offsetY = inside ? y - draft.y : 0
    map.setPointerCapture(event.pointerId)
    draft.x = x - offsetX
    draft.y = y - offsetY
    preview(true)
  }
  map.onpointermove = (event) => {
    if (!map.hasPointerCapture(event.pointerId)) return
    const { x, y } = pointerCell(event)
    if (draft.x === x - offsetX && draft.y === y - offsetY) return
    draft.x = x - offsetX
    draft.y = y - offsetY
    preview(true)
  }
  preview()
}
