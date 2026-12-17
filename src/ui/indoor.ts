import { drawGardener, type Facing } from '../art/index.ts'
import type { GardenerLook } from '../core/look.ts'
import { panel } from './controls.ts'

interface Room {
  background: HTMLCanvasElement
  startX: number
  left: number
  right: number
  actionAt: (x: number) => string
}

// Each room uses one drawing pixel per gardener pixel. Furniture sits behind
// the clear strip where the player can walk or tap their destination.
export function walkIndoors(section: HTMLElement, look: GardenerLook, room: Room) {
  const canvas = section.querySelector('canvas')!
  const ctx = canvas.getContext('2d')!
  const { background, actionAt } = room
  const reduced = document.getElementById('game')?.classList.contains('reduced')
  let x = room.startX,
    y = 90
  let facing: Facing = 'right'
  const held = new Set<string>()
  let goal: { x: number; y: number } | null = null
  let running = false,
    last = 0

  function draw(frame: number) {
    ctx.drawImage(background, 0, 0)
    ctx.fillStyle = '#2f182e71'
    ctx.fillRect(Math.round(x) - 12, Math.round(y) - 3, 24, 4)
    ctx.fillRect(Math.round(x) - 9, Math.round(y) - 4, 18, 6)
    drawGardener(ctx, x, y, facing, frame, look)
    const near = actionAt(x)
    if (section.dataset.near !== near) section.dataset.near = near
  }

  const floorX = (px: number) => Math.min(room.right, Math.max(room.left, px))
  const floorY = (py: number) => Math.min(96, Math.max(81, py))

  // Schedule only while moving, and release the entire scene when a panel replaces it.
  function update(time: number) {
    if (!section.isConnected || !panel.open) return
    const key = (letter: string, arrow: string) => Number(held.has(letter) || held.has(arrow))
    const dx = goal ? goal.x - x : key('d', 'arrowright') - key('a', 'arrowleft')
    const dy = goal ? goal.y - y : key('s', 'arrowdown') - key('w', 'arrowup')
    const distance = Math.hypot(dx, dy)
    running = distance > 0.01
    if (!running) {
      draw(0)
      return
    }
    facing = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down'
    const step = Math.max(0, Math.min(60, time - last)) * 0.048
    const stride = (goal ? Math.min(step, distance) : step) / distance
    x = floorX(x + dx * stride)
    y = floorY(y + dy * stride)
    last = time
    if (goal && distance <= step) goal = null
    draw(reduced ? 0 : 1 + (Math.floor(time / 115) % 4))
    requestAnimationFrame(update)
  }

  function start() {
    if (running) return
    running = true
    last = performance.now()
    requestAnimationFrame(update)
  }
  canvas.onclick = (event) => {
    const rect = canvas.getBoundingClientRect()
    const px = ((event.clientX - rect.left) / rect.width) * canvas.width
    const py = ((event.clientY - rect.top) / rect.height) * canvas.height
    if (py < 70) return
    section.focus({ preventScroll: true })
    goal = { x: floorX(px), y: floorY(py) }
    start()
  }
  section.onkeydown = (event) => {
    if (event.ctrlKey || event.altKey || event.metaKey) return
    const key = event.key.toLowerCase()
    if (key === 'e' && !event.repeat) {
      const which = (event.target as HTMLElement).closest('button')?.dataset.do ?? actionAt(x)
      section.querySelector<HTMLButtonElement>(`[data-do="${which}"]`)?.click()
    }
    if (['a', 's', 'd', 'w', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown'].includes(key)) {
      event.preventDefault()
      if (document.activeElement !== section) section.focus({ preventScroll: true })
      held.add(key)
      goal = null
      start()
    }
  }
  section.onkeyup = (event) => held.delete(event.key.toLowerCase())
  section.addEventListener('focusout', () => held.clear())
  section.tabIndex = -1
  section.setAttribute('aria-labelledby', 'panel-title')
  queueMicrotask(() => section.focus({ preventScroll: true }))
  draw(0)
}
