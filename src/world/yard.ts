import Phaser from 'phaser'
import { installLighting } from './seasonLight.ts'
import { drawBarrel, shower } from '../art/rain.ts'
import { weather, barrelState } from '../core/index.ts'
import { fallLeaves, seasonDrift } from '../art/season.ts'
import './seasonLight.css'
import { drawGardener, drawPlaced, type Facing } from '../art/index.ts'
import { miniPoints } from '../art/zinnia.ts'
import {
  waterState,
  isTomato,
  isZinnia,
  plantsIn,
  groundCover,
  visitors,
  accessibleBlooms,
  developmentalStage,
  type Bed,
  type Garden,
} from '../core/index.ts'

const width = 480,
  height = 270
type Point = { x: number; y: number }
type Destination = 'nursery' | 'tools' | 'beds' | 'barrel' | number

// This projection is the only translation between the plan grid and the lawn.
type Footprint = Pick<Bed, 'x' | 'y' | 'width' | 'height' | 'kind'>
function project(bed: Footprint) {
  return { x: 94 + 23 * bed.x, y: 135 + 14 * bed.y, w: 23 * bed.width - 4, h: 14 * bed.height - 3 }
}
// The labels share the painted bed's projection, including the raised rim.
export function bedAnchor(bed: Footprint, corner = false) {
  const p = project(bed)
  return {
    left: (100 * (p.x + (corner ? 0 : p.w / 2))) / width,
    top: (100 * (p.y - (bed.kind === 'raised' ? 5 : 0))) / height,
  }
}
const clamp = Phaser.Math.Clamp
function sceneAt(x: number, y: number, beds: Bed[]): Destination | null {
  if (x >= 372 && x < 456 && y > 33 && y < 137) return 'nursery'
  if (x > 47 && x < 137 && y > 57 && y <= 131) return 'tools'
  const plot = beds.findIndex((b) => {
    const p = project(b)
    return x >= p.x && y >= p.y - 5 && x < p.x + p.w && y < p.y + p.h
  })
  return plot >= 0 ? plot : null
}

// The scene uses a fixed plan space. Draw characters in square pixels even
// when the portrait view needs more vertical space between rows.
function sprite(ctx: CanvasRenderingContext2D, x: number, y: number, ratio: number, draw: () => void) {
  ctx.save()
  const size = Math.sqrt(ratio)
  ctx.setTransform(size, 0, 0, size, Math.round(x), Math.round(y * ratio))
  draw()
  ctx.restore()
}
// A cluster is spread slightly while it waits for thinning. Visitors and
// sprites need the same stem positions, even along the raised rim.
function stems(b: Bed) {
  const { x, y, w, h } = project(b)
  const raised = b.kind === 'raised'
  const edge = raised ? 3 : 1
  const plants = [...plantsIn(b)].sort((a, b) => a.yIn - b.yIn || a.xIn - b.xIn)
  return plants.map((plant) => {
    const group = plant.holeId ? plants.filter((p) => p.holeId === plant.holeId) : [plant]
    const offset = (group.indexOf(plant) - (group.length - 1) / 2) * 4
    const radish = !isTomato(plant) && !isZinnia(plant)
    return {
      plant,
      px:
        x +
        edge +
        clamp(Math.round(((w - 2 * edge) * plant.xIn) / (b.width * 24)) + offset, 0, w - 2 * edge),
      py: y + edge - (raised ? 5 : 0) + Math.round(((h - 2 * edge) * plant.yIn) / (b.height * 24)),
      scale: radish ? 0.57 : 0.9,
      radius: radish ? 4 : 7,
    }
  })
}
function plot(ctx: CanvasRenderingContext2D, b: Bed, ratio: number, g: Garden) {
  const water = waterState(g, b)
  const { x, y, w, h } = project(b)
  const rect = (left: number, top: number, a: number, c: number, color: string) => {
    ctx.fillStyle = color
    ctx.fillRect(x + left, y + top, a, c)
  }
  const raised = b.kind === 'raised',
    lift = raised ? 5 : 0
  rect(-2, 2, w + 4, h, '#2a342474')
  rect(0, -lift, w, h + lift, '#412933')
  if (raised) {
    rect(1, 1 - lift, w - 2, h + lift - 2, '#a86137')
    rect(1, 1 - lift, w - 2, h - 2, '#f2bb71')
    rect(1, h - 3, w - 2, 1, '#864128')
    for (const a of [1, w - 4]) {
      rect(a, -lift, 3, h + lift - 1, '#b77843')
      rect(a, -lift, 3, h - 2, '#ffe096')
    }
  }
  const m = raised ? 3 : 1
  rect(
    m,
    m - lift,
    w - m * 2,
    h - m * 2,
    b.mulch ? '#bd8750' : !b.waterCells && (water.surface >= 2 || b.watered) ? '#513438' : '#7f482e',
  )
  // Use the stem projection for every square-foot patch. Round its two
  // edges separately so adjacent squares meet on the pixel grid.
  if (b.waterCells) {
    const columns = b.width * 2
    const dx = (w - 2 * m) / columns
    const dy = (h - 2 * m) / (b.height * 2)
    b.waterCells.forEach(({ surface, moisture }, i) => {
      const col = i % columns
      const row = Math.floor(i / columns)
      const left = Math.round(col * dx)
      const top = Math.round(row * dy)
      const wide = Math.round((col + 1) * dx) - left
      const tall = Math.round((row + 1) * dy) - top
      if (surface >= 1)
        rect(m + left, m + top - lift, wide, tall, surface >= 2 ? '#160e2b6b' : '#160e2b38')
      if (moisture <= water.capacity) return
      const x0 = m + left + 1
      const y0 = m + top - lift + Math.floor(tall / 2)
      rect(x0, y0, wide - 2, 1, '#437581')
      rect(x0 + 1, y0 - 1, wide - 4, 3, '#618d97')
      rect(x0 + 2, y0 - 1, 2, 1, '#c1e4d8')
    })
  }
  for (let i = 0; i < (w * h) / 11; i++) {
    const u = m + ((i * 29 + Math.floor(i / 4) * 17) % (w - 2 * m - 2)),
      v = m + ((i * 7 + Math.floor(i / 3) * 5) % (h - 2 * m - 2))
    rect(
      u,
      v - lift,
      b.mulch ? 3 : 2,
      1,
      b.mulch ? (i % 2 ? '#e7b66e' : '#996331') : i % 2 ? '#2c15184d' : '#fba75855',
    )
  }
  if (b.living && !b.waterCells && water.soggy) {
    for (let i = 0; i < 4; i++) {
      const left = m + 1 + ((i * 19 + 7) % (w - 2 * m - 14))
      const top = m + 3 - lift + ((i * 7 + 1) % (h - 2 * m - 6))
      rect(left, top, 13, 2, '#437581')
      rect(left + 2, top - 1, 8, 4, '#618d97')
      rect(left + 3, top - 1, 4, 1, '#c1e4d8')
      rect(left + 8, top + 1, 3, 1, '#a2cdce')
    }
  }
  if (b.drip) {
    for (const offset of [0.27, 0.73]) {
      const top = Math.round(h * offset) - lift
      rect(m, top, w - 2 * m, 2, '#202236')
      for (let u = m + 4; u < w - m - 1; u += 12) rect(u, top, 2, 1, '#64a3ab')
    }
    rect(m, Math.round(h * 0.27) - lift, 2, Math.round(h * 0.46), '#262438')
  }
  if (b.soaker) {
    const start = m + 2 - lift
    const step = Math.floor((h - 2 * m - 6) / 2)
    for (let i = 0; i < 3; i++) {
      const top = start + i * step
      rect(m + 2, top, w - 2 * m - 4, 2, '#28392d')
      for (let u = m + 3; u < w - m - 4; u += 4) rect(u, top, 2, 1, '#879067')
      if (i < 2) rect(i ? m + 1 : w - m - 3, top + 1, 2, step, '#28392d')
    }
    rect(m, start - 1, 4, 4, '#c4863e')
    rect(m, start - 1, 4, 1, '#f3d183')
  }
  if (b.sprinkler) {
    const u = m + 5
    const v = h - m - lift - 3
    rect(u - 4, v, 9, 2, '#25383c')
    rect(u - 1, v - 6, 3, 6, '#26353b')
    rect(u, v - 4, 1, 4, '#d59b4e')
    rect(u - 3, v - 7, 7, 3, '#26353b')
    rect(u - 2, v - 6, 5, 1, '#83c0c8')
    rect(u + 2, v - 8, 2, 2, '#edb865')
  }
  const cover = groundCover(b)
  if (cover !== 'bare') {
    for (let i = 0; i < (cover === 'mat' ? 5 : 1); i++) {
      const u = 6 + ((i * 17) % (w - 14)),
        v = h - 7 - lift - ((i * 7) % (h - 11))
      rect(u, v, 6, 2, '#253923')
      rect(u + 2, v - 4, 2, 5, '#98b929')
      rect(u, v - 3, 2, 2, '#d6e465')
      rect(u + 4, v - 3, 3, 2, '#719126')
      if (i % 2) rect(u + 2, v - 5, 2, 2, '#fffae1')
    }
  }
  if (b.squash) {
    const u = Math.floor(w / 2),
      v = Math.floor(h / 2) + 4 - lift
    rect(u - 9, v + 2, 18, 3, '#49242b')
    rect(u - 7, v - 4, 14, 7, '#9f4830')
    rect(u - 9, v - 6, 18, 4, '#f09650')
    rect(u - 6, v - 2, 3, 4, '#f4ab5f')
    for (const i of [-8, 0, 8]) {
      const top = v - (i ? 12 : 16)
      rect(u + i - 5, top, 11, 6, '#174737')
      rect(u + i - 4, top - 1, 8, 5, '#4a8d3e')
      rect(u + i - 2, top - 1, 4, 2, '#a6c84b')
    }
    if (b.squash.stage === 'open')
      for (const i of [-6, 6]) {
        rect(u + i - 3, v - 17, 6, 5, '#ec8925')
        rect(u + i - 2, v - 18, 4, 5, '#ffde40')
        rect(u + i - 1, v - 16, 2, 2, '#df621d')
      }
    if (b.squash.stage === 'ready') {
      rect(u + 6, v - 13, 4, 11, '#173930')
      rect(u + 7, v - 12, 1, 8, '#bdd458')
    }
  }
  for (const { plant, px, py, scale, radius } of stems(b)) {
    rect(px - x - radius, py - y - 1, radius * 2, 2, b.mulch ? '#603931' : '#351e2777')
    sprite(ctx, px, py, ratio, () => {
      ctx.scale(scale, scale)
      drawPlaced(ctx, 0, 0, plant)
    })
    if (plant.colony?.beetles) {
      // A glint of red on an occupied shoot. The lens resolves individuals.
      const u = px - x + 1
      const v = py - y - (plant.stage === 'sprout' ? 5 : 8)
      rect(u, v, 4, 3, '#382631')
      rect(u + 1, v - 1, 2, 1, '#382631')
      rect(u + 1, v, 3, 2, '#f03b2a')
      rect(u + 1, v, 1, 1, '#ffe898')
      rect(u + 2, v + 1, 1, 1, '#45252c')
    }
  }
  if (b.mesh) {
    const start = m - lift - 4
    rect(m, start, w - 2 * m, h - 2 * m + 4, '#caead93b')
    for (let u = m; u < w - m; u += 4) rect(u, start, 1, h - 2 * m + 4, '#d5f7ec75')
    for (let v = start; v < h - m - lift; v += 4) rect(m, v, w - 2 * m, 1, '#d5f7ec75')
    for (const u of [m, w - m - 1]) rect(u, start, 1, h - 2 * m + 4, '#e6dfb9')
  }
  if (b.sensor) {
    const top = h - m - lift - 10
    rect(w - m - 7, top, 2, 10, '#253230')
    rect(w - m - 10, top - 2, 8, 7, '#133935')
    rect(w - m - 9, top - 1, 6, 5, '#81b558')
    rect(w - m - 8, top, 4, 2, '#fcf6ad')
  }
  if (b.watered) {
    rect(w - 10, 2 - lift, 4, 6, '#254256')
    rect(w - 9, 1 - lift, 2, 1, '#254256')
    rect(w - 9, 3 - lift, 2, 4, '#78d6f8')
    rect(w - 9, 5 - lift, 1, 1, '#fff')
  }
}

type Visitor = Point & { kind: 'bee' | 'butterfly'; lift: number; offset?: number }

// Pick destinations once per garden change. The display clock only animates a
// visit. Staying in the yard longer cannot change pollination or crop history.
function destinations(g: Garden | null): Visitor[] {
  if (!g?.memory)
    return [
      { x: 90, y: 150, kind: 'butterfly', lift: 0 },
      { x: 327, y: 183, kind: 'butterfly', lift: 0 },
    ]
  const { bees, butterflies } = visitors(g)
  if (!bees && !butterflies) return []
  const flowers = g.beds.flatMap((b) => {
    if (!accessibleBlooms(g, b)) return []
    if (b.squash?.stage === 'open') {
      const { x, y, w, h } = project(b)
      return [-6, 6].map((offset) => ({
        x: x + w / 2,
        y: y + h / 2 + 4,
        offset,
        nectar: false,
        lift: b.kind === 'raised' ? 21 : 16,
      }))
    }
    return stems(b).flatMap(({ plant: p, px: x, py: y, scale }) => {
      if (isZinnia(p))
        return (p.heads ?? []).flatMap((head, i) =>
          head.stage !== 'open'
            ? []
            : [{ x, y, offset: miniPoints[i][0] * scale, nectar: true, lift: miniPoints[i][1] * scale }],
        )
      const nectar = p.seedStage === 'bloom'
      return nectar || developmentalStage(p) === 'flowering'
        ? [{ x, y, offset: 0, nectar, lift: nectar ? 13 : 18 }]
        : []
    })
  })
  function spread(kind: Visitor['kind'], count: number, stops: typeof flowers) {
    if (!stops.length) return []
    return Array.from({ length: count }, (_, i) => {
      const at = stops[Math.floor(((i + (kind === 'bee' ? 0 : 0.5)) * stops.length) / count)]
      return { kind, x: at.x, y: at.y, lift: at.lift, offset: at.offset }
    })
  }
  return [
    ...spread('bee', bees, flowers),
    ...spread(
      'butterfly',
      butterflies,
      flowers.filter((f) => f.nectar),
    ),
  ]
}

function bee(ctx: CanvasRenderingContext2D, t: number) {
  const lift = Math.sin(t * 42) > 0 ? 1 : 0
  ctx.scale(Math.cos(t) < 0 ? -1 : 1, 1)
  ctx.fillStyle = '#462b24'
  ctx.fillRect(-3, -1, 7, 3)
  ctx.fillRect(-2, -2, 5, 5)
  ctx.fillStyle = '#ffbc2c'
  ctx.fillRect(-2, -1, 1, 3)
  ctx.fillRect(0, -1, 2, 3)
  ctx.fillStyle = '#fff291'
  ctx.fillRect(0, -1, 2, 1)
  ctx.fillRect(3, -1, 1, 1)
  ctx.fillStyle = '#508594'
  ctx.fillRect(-3, -3 - lift, 5, 2 + lift)
  ctx.fillStyle = '#d9fcff'
  ctx.fillRect(-3, -3 - lift, 2, 1 + lift)
  ctx.fillRect(0, -3 - lift, 2, 1 + lift)
}
function flight(ctx: CanvasRenderingContext2D, guests: Visitor[], time: number, ratio: number) {
  for (const [i, base] of guests.entries()) {
    const buzzing = base.kind === 'bee'
    const t = time / (buzzing ? 530 : 1100) + i * 2.4
    const reach = buzzing ? 9 : 21
    const x =
      base.x +
      (base.offset ?? 0) * Math.sqrt(ratio) +
      reach * Math.sin(t) +
      reach * 0.23 * Math.sin(2.3 * t)
    const y =
      base.y -
      (base.lift + (buzzing ? 3 : 6) * Math.sin(1.7 * t) + 4 * Math.cos(t * 2)) / Math.sqrt(ratio)
    if (buzzing) {
      sprite(ctx, x, y, ratio, () => bee(ctx, t))
      continue
    }
    const wing = Math.sin(t * 12) > 0.2 ? 2 : 4
    sprite(ctx, x, y, ratio, () => {
      ctx.fillStyle = '#4f3030'
      ctx.fillRect(0, -1, 1, 4)
      for (const side of [-1, 1]) {
        ctx.save()
        ctx.scale(side, 1)
        ctx.fillStyle = '#4f3030'
        ctx.fillRect(1, -2, wing, 4)
        ctx.fillRect(2, -3, wing - 1, 2)
        ctx.fillStyle = i % 2 ? '#ffad27' : '#fff4b0'
        ctx.fillRect(1, -1, wing - 1, 2)
        ctx.fillRect(1, 1, Math.min(wing - 1, 2), 2)
        ctx.fillRect(2, -2, wing - 1, 1)
        ctx.fillStyle = '#fffde2'
        ctx.fillRect(wing - 1, -2, 1, 1)
        ctx.restore()
      }
    })
  }
}

export function mountYard(host: HTMLElement, visit: (destination: Destination) => void) {
  const light = installLighting(host)
  let season = light(null)
  let guests = destinations(null)
  let rain = 0
  let barrel: number | undefined
  let garden: Garden | null = null,
    reduce = false,
    paused = false,
    goal: Point | null = null
  let avatar: Point = { x: 229, y: 184 },
    facing: Facing = 'down'
  const keys = new Set<string>()
  function at(x: number, y: number) {
    return barrel !== undefined && x >= 437 && x < 479 && y >= 105 && y <= 136
      ? 'barrel'
      : sceneAt(x, y, garden!.beds)
  }
  function clear() {
    keys.clear()
    goal = null
  }
  const playerAt = (x: number, y: number) => ({ x: clamp(x, 66, 430), y: clamp(y, 137, 222) })
  class Yard extends Phaser.Scene {
    surface!: Phaser.Textures.CanvasTexture
    ratio = 1
    create() {
      this.surface = this.textures.createCanvas('foreground', width, height)!
      const plane = this.add.image(0, 0, 'foreground').setOrigin(0)
      const fit = () => {
        const rows = clamp(
          Math.round((width * host.clientHeight) / Math.max(1, host.clientWidth)),
          200,
          1200,
        )
        this.ratio = rows / height
        this.scale.resize(width, rows)
        this.surface.setSize(width, rows)
        plane.setSizeToFrame()
      }
      fit()
      const observer = new ResizeObserver(fit)
      observer.observe(host)
      this.events.once('shutdown', () => observer.disconnect())
      this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
        if (!garden || paused) return
        const hit = at(p.x, p.y / this.ratio)
        if (hit !== null) {
          visit(hit)
          return
        }
        goal = playerAt(p.x, p.y / this.ratio)
      })
      this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
        host.style.cursor = garden && at(p.x, p.y / this.ratio) !== null ? 'pointer' : 'default'
      })
    }
    update(time: number, delta: number) {
      const ctx = this.surface.context
      ctx.resetTransform()
      ctx.clearRect(0, 0, width, this.surface.height)
      ctx.scale(1, this.ratio)
      if (season === 'Fall') fallLeaves(ctx, garden?.region === 'orlando')
      if (garden) {
        const held = (a: string, b: string) => Number(keys.has(a) || keys.has(b))
        let dx = held('d', 'arrowright') - held('a', 'arrowleft')
        let dy = (held('s', 'arrowdown') - held('w', 'arrowup')) / this.ratio
        if (dx || dy) goal = null
        if (goal) {
          dx = goal.x - avatar.x
          dy = goal.y - avatar.y
        }
        const distance = Math.hypot(dx, dy * this.ratio)
        const moving = distance > 0.01 && !paused
        if (moving) {
          facing =
            Math.abs(dx) > Math.abs(dy * this.ratio)
              ? dx < 0
                ? 'left'
                : 'right'
              : dy < 0
                ? 'up'
                : 'down'
          const step = Math.min(delta, 64) * 0.089 * Math.sqrt(this.ratio)
          const fraction = (goal ? Math.min(distance, step) : step) / distance
          avatar = playerAt(avatar.x + dx * fraction, avatar.y + dy * fraction)
          if (goal && distance <= step) goal = null
        }
        const x = Math.round(avatar.x),
          y = Math.round(avatar.y)
        const drawPlayer = () => {
          sprite(ctx, x, y, this.ratio, () => {
            ctx.fillStyle = '#24352c63'
            ctx.fillRect(-11, -3, 22, 4)
            ctx.fillRect(-8, -4, 16, 6)
            drawGardener(
              ctx,
              0,
              0,
              facing,
              moving && !reduce ? 1 + (Math.floor(time / 115) % 4) : 0,
              garden?.look,
            )
          })
        }
        const layers = garden.beds.map((b) => ({
          // Sort the soil at the rear edge. Drawing a whole plot at its front
          // edge hid the gardener when every square of lawn had a bed.
          y: project(b).y,
          draw: () => plot(ctx, b, this.ratio, garden!),
        }))
        if (barrel !== undefined) sprite(ctx, 457, 133, this.ratio, () => drawBarrel(ctx, barrel!))
        layers.push({ y, draw: drawPlayer })
        layers.sort((a, b) => a.y - b.y).forEach((layer) => layer.draw())
      }
      if (!reduce) seasonDrift(ctx, time, season, garden?.region === 'orlando')
      if (!reduce || garden?.memory) flight(ctx, guests, reduce ? 0 : time, this.ratio)
      shower(ctx, time, rain, reduce || paused)
      this.surface.refresh()
    }
  }
  new Phaser.Game({
    type: Phaser.AUTO,
    parent: host,
    width,
    height,
    transparent: true,
    banner: false,
    pixelArt: true,
    scene: Yard,
    fps: { target: 30, forceSetTimeOut: true },
    input: { keyboard: false },
    audio: { noAudio: true },
  })
  window.addEventListener('keydown', (e) => {
    if (!garden || paused || e.altKey || e.metaKey || e.ctrlKey) return
    const key = e.key.toLowerCase()
    if (['a', 's', 'd', 'w', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
      keys.add(key)
      e.preventDefault()
    }
    if (key === 'e' && !e.repeat) {
      const { x, y } = avatar
      visit(
        sceneAt(x, y, garden.beds) ??
          (y < 157 && x > 371 ? 'nursery' : y < 157 && x < 137 ? 'tools' : 'beds'),
      )
    }
  })
  window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()))
  window.addEventListener('blur', clear)
  return {
    setGarden(next: Garden | null, reset = false) {
      garden = next
      season = light(next)
      guests = destinations(next)
      rain = next?.soil ? weather(next, next.day).rain : 0
      const tank = next && barrelState(next)
      barrel = tank?.capacity ? tank.litres / tank.capacity : undefined
      if (reset) {
        clear()
        avatar = { x: 229, y: 184 }
        facing = 'down'
      }
    },
    pause(value: boolean) {
      paused = value
      clear()
    },
    motion(reduced: boolean) {
      reduce = reduced
    },
  }
}
