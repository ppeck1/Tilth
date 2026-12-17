import {
  MAX_PLANTS,
  MAX_SEEDS_PER_HOLE,
  dayPartName,
  plantingLimit,
  mm,
  stageName,
  depthNote,
  depthRule,
  plantLabel,
  plantsIn,
  positionLabel,
  productFor,
  seedbedMinimum,
  seedbedTemperature,
  siblings,
  spacingFor,
  type Bed,
  type DayPart,
  type Garden,
  type Lot,
  type Placed,
  type Spot,
} from '../core/index.ts'
import { drawPlaced, drawPlant } from '../art/index.ts'
import { button, show } from './controls.ts'
import { bindTiming, plantTime, readTime } from './daylight.ts'
import { byId } from './references.ts'
import { inchesLabel as inches, plantingContext } from './plantingNotes.ts'
import { inSquare, plotFrame, squareAt, squareAtPointer, squareNames } from './plotZoom.ts'
export { inSquare } from './plotZoom.ts'
import './bedmap.css'
import './plotZoom.css'

type Point = Pick<Spot, 'xIn' | 'yIn'>
const directions = [
  { name: 'Right', dx: 1, dy: 0 },
  { name: 'Down', dx: 0, dy: 1 },
  { name: 'Left', dx: -1, dy: 0 },
  { name: 'Up', dx: 0, dy: -1 },
]
const distance = (a: Point, b: Point) => Math.hypot(a.xIn - b.xIn, a.yIn - b.yIn)
const shifted = (a: Point, gap: number, direction: (typeof directions)[number]) => ({
  xIn: a.xIn + gap * direction.dx,
  yIn: a.yIn + gap * direction.dy,
})

function plantOptions(plants: Placed[], selected?: string, holes = false) {
  return plants
    .map(
      (p, i) =>
        `<option value="${i}" ${p.id === selected ? 'selected' : ''}>${holes ? positionLabel(p) : plantLabel(p)} · ${productFor(p.productId).name}</option>`,
    )
    .join('')
}

function zoomControls(bed: Bed, plants: Placed[], choose: (square?: string) => void) {
  const bar = document.createElement('div')
  bar.className = 'square-zoom'
  const field = document.createElement('select')
  field.name = 'plotSquare'
  field.setAttribute('aria-label', 'Zoom to a one-foot square')
  field.add(new Option('Whole plot', 'all'))
  for (const name of squareNames(bed)) {
    const count = plants.filter((p) => inSquare(p, name)).length
    field.add(
      new Option(
        name + (count ? ' · ' + count + (count === 1 ? ' plant' : ' plants') : ' · Empty'),
        name,
      ),
    )
  }
  field.onchange = () => choose(field.value === 'all' ? undefined : field.value)
  const toggle = document.createElement('button')
  toggle.type = 'button'
  toggle.dataset.mapZoom = ''
  const details = document.createElement('small')
  details.setAttribute('role', 'status')
  bar.append(field, toggle, details)
  let last = ''
  function update(point: Point, square?: string) {
    const anchor = squareAt(point)
    const key = square ?? 'all-' + anchor
    if (last === key) return
    last = key
    field.value = square ?? 'all'
    toggle.textContent = square ? 'Whole plot' : 'Zoom to ' + anchor
    toggle.onclick = () => choose(square ? undefined : anchor)
    if (square) {
      const box = plotFrame(bed, square)
      details.textContent = `${square} · 1″ grid · Left ${box.minX}–${box.maxX}″ · Top ${box.minY}–${box.maxY}″`
    } else {
      details.textContent = 'Choose a 1 ft square for a closer look.'
    }
  }
  return { bar, update }
}

// One map shared by the picker and the planting editor. A rotated bed uses
// the same top-left origin and screen axes as the yard, at both scales.
export function plotSurface(
  bed: Bed,
  plants: Placed[],
  selected?: string,
  select?: (id: string) => void,
) {
  const map = document.createElement('div')
  const width = bed.width * 24
  const height = bed.height * 24
  map.className = 'plot-surface' + (bed.kind === 'raised' ? ' raised' : '')
  let frame = plotFrame(bed)
  const ground = document.createElement('canvas')
  ground.width = width * 2
  ground.height = height * 2
  ground.setAttribute('aria-hidden', 'true')
  const ctx = ground.getContext('2d')!
  ctx.fillStyle = bed.mulch
    ? '#97612f'
    : bed.living
      ? (bed.surface ?? 0) > 2
        ? '#543436'
        : '#824c31'
      : '#6c3e26'
  ctx.fillRect(0, 0, ground.width, ground.height)
  // The can, planting editor and zoomed picker all show the same one-foot wet patches.
  bed.waterCells?.forEach(({ surface }, i) => {
    const columns = bed.width * 2
    ctx.fillStyle = bed.mulch ? '#97612f' : '#824c31'
    const x = (i % columns) * 24,
      y = Math.floor(i / columns) * 24
    ctx.fillRect(x, y, 24, 24)
    ctx.fillStyle = `rgba(29,17,36,${Math.min(0.62, surface * 0.13)})`
    ctx.fillRect(x, y, 24, 24)
  })
  for (let i = 0; i < 1800; i++) {
    ctx.fillStyle = i % 3 ? '#efb67840' : '#36142070'
    ctx.fillRect(
      (i * 47 + Math.floor(i / 7)) % ground.width,
      (i * 13 + Math.floor(i / 21)) % ground.height,
      bed.mulch ? 4 : 1 + (i % 2),
      1,
    )
  }
  const halos = document.createElement('div')
  halos.className = 'plot-halos'
  halos.setAttribute('aria-hidden', 'true')
  const texture = document.createElement('canvas')
  texture.setAttribute('aria-hidden', 'true')
  const axes = document.createElement('div')
  axes.className = 'plot-axes'
  axes.setAttribute('aria-hidden', 'true')
  for (let col = 0; col < bed.width * 2; col++) {
    const tick = document.createElement('span')
    tick.textContent = String.fromCharCode(65 + col)
    tick.style.left = ((col + 0.5) * 100) / (bed.width * 2) + '%'
    axes.append(tick)
  }
  for (let row = 0; row < bed.height * 2; row++) {
    const tick = document.createElement('span')
    tick.className = 'row-label'
    tick.textContent = String(row + 1)
    tick.style.top = ((row + 0.5) * 100) / (bed.height * 2) + '%'
    axes.append(tick)
  }
  map.append(texture, halos, axes)
  function position(point: Point) {
    const { left, top } = frame.position(point)
    return `left:${left * 100}%;top:${top * 100}%`
  }
  const rings: { ring: HTMLElement; point: Point; spacing: number }[] = []
  const markers: { marker: HTMLElement; point: Point }[] = []
  function halo(point: Point, spacing: number) {
    const ring = document.createElement('i')
    rings.push({ ring, point, spacing })
    halos.append(ring)
    return ring
  }
  function project(square?: string) {
    frame = plotFrame(bed, square)
    map.classList.toggle('zoomed', frame.zoomed)
    map.classList.toggle('tall', !frame.zoomed && bed.rotated)
    map.style.aspectRatio = frame.width + '/' + frame.height
    const grid = frame.zoomed ? 1 : 12
    map.style.backgroundSize = `${(grid * 100) / frame.width}% ${(grid * 100) / frame.height}%`
    texture.width = frame.width * 2
    texture.height = frame.height * 2
    texture.getContext('2d')!.drawImage(ground, -frame.x * 2, -frame.y * 2)
    for (const { ring, point, spacing } of rings) {
      ring.style.cssText =
        position(point) +
        `;width:${(spacing * 100) / frame.width}%;height:${(spacing * 100) / frame.height}%`
    }
    for (const { marker, point } of markers) {
      marker.hidden = !inSquare(point, square)
      marker.style.cssText = position(point)
      marker.querySelector('b')?.classList.toggle('place-left', frame.position(point).left > 0.5)
    }
  }
  // Draw one marker and spacing ring per hole. The dropdown keeps every
  // planting accessible, even when sibling seedlings share identical coordinates.
  const holes = plants.filter((p) => siblings(bed, p)[0].id === p.id)
  const numbered = holes.filter((hole) => siblings(bed, hole).length > 1)
  const cycle = (hole: Placed) => {
    const group = siblings(bed, hole)
    const current = group.findIndex((p) => p.id === selected)
    select?.(group[(current + 1) % group.length].id)
  }
  holes.forEach((hole) => {
    const group = siblings(bed, hole)
    const p = group.find((plant) => plant.id === selected) ?? hole
    const i = plants.indexOf(p)
    const product = productFor(p.productId)
    const marker = document.createElement(select ? 'button' : 'span')
    marker.className = 'plot-marker'
    markers.push({ marker, point: p })
    const ring = halo(p, spacingFor(p.productId).spacingIn)
    const sprite = document.createElement('canvas')
    sprite.width = 24
    sprite.height = 30
    sprite.setAttribute('aria-hidden', 'true')
    drawPlaced(sprite.getContext('2d')!, 12, 29, p)
    marker.append(sprite)
    if (
      group.length > 1 &&
      (p.id === selected || numbered.every((other) => other === hole || distance(other, p) >= 10))
    ) {
      const count = document.createElement('b')
      count.textContent = '×' + group.length
      marker.append(count)
    }
    if (marker instanceof HTMLButtonElement && select) {
      marker.type = 'button'
      marker.dataset.plantIndex = String(i)
      marker.title =
        `${product.name}, ${bed.living && p.stage === 'sown' ? 'Waiting to emerge' : stageName(p)}, ${p.xIn} in from left, ${p.yIn} in from top` +
        (group.length > 1 ? `. ${group.length} in this hole. Select again to cycle.` : '')
      marker.setAttribute('aria-label', marker.title)
      marker.setAttribute('aria-pressed', String(selected === p.id))
      marker.onclick = (event) => {
        // A pair of radishes can be closer than one hit target. Pointer
        // users get the nearest stem, while keyboard clicks use focus.
        if (!event.detail || event.target === sprite) return cycle(hole)
        const bounds = map.getBoundingClientRect()
        const point = frame.point(
          (event.clientX - bounds.left) / bounds.width,
          (event.clientY - bounds.top) / bounds.height,
        )
        const candidates = frame.zoomed ? holes.filter((h) => squareAt(h) === squareAt(hole)) : holes
        cycle(candidates.reduce((a, b) => (distance(a, point) < distance(b, point) ? a : b)))
      }
      if (selected === p.id) ring.className = 'current'
    }
    map.append(marker)
  })
  return {
    map,
    width,
    height,
    halo,
    position,
    holes,
    project,
    snap: (left: number, top: number) => frame.snap(left, top),
  }
}

export function bedMap(
  bed: Bed,
  selected: string | undefined,
  select: (id?: string, square?: string) => void,
  container: HTMLElement,
  square?: string,
) {
  const plants = plantsIn(bed)
  const local = plants.filter((p) => inSquare(p, square))
  const current = local.find((p) => p.id === selected) ?? local[0]
  const chooseSquare = (target?: string) => {
    const focus = current && inSquare(current, target) ? current : plants.find((p) => inSquare(p, target))
    select(focus?.id, target)
  }
  const zoom = zoomControls(bed, plants, chooseSquare)
  const { map, holes, project } = plotSurface(bed, plants, current?.id, (id) => select(id, square))
  zoom.update(current ?? { xIn: 6, yIn: 6 }, square)
  project(square)
  if (!square)
    map.onclick = (e) => {
      if ((e.target as Element).closest('.plot-marker')) return
      const bounds = map.getBoundingClientRect()
      chooseSquare(
        squareAtPointer(
          bed,
          (e.clientX - bounds.left) / bounds.width,
          (e.clientY - bounds.top) / bounds.height,
        ),
      )
    }
  map.setAttribute('role', 'group')
  map.setAttribute('aria-label', 'Choose a plant in this plot')
  const picker = document.createElement('div')
  picker.className = 'plot-picker'
  picker.append(zoom.bar, map)
  if (local.length) {
    const field = document.createElement('select')
    field.dataset.plantPicker = ''
    field.setAttribute('aria-label', 'Selected plant and location in inches')
    field.innerHTML = plantOptions(local, current?.id)
    field.onchange = () => select(local[field.selectedIndex].id, square)
    picker.append(field)
    if (holes.filter((p) => inSquare(p, square)).length < local.length) {
      const hint = document.createElement('small')
      hint.textContent = 'Tap a shared hole again to switch plants.'
      picker.append(hint)
    }
  }
  container.replaceChildren(picker)
}

// The side view shares one fixed scale across all options. Keep the text in
// HTML so small fractions stay crisp at both desktop and handheld sizes.
const surface = 24
const pixelsPerInch = 16
const diagramHeight = 108
const level = (depth: number) => surface + depth * pixelsPerInch
const offset = (depth: number) => (100 * level(depth)) / diagramHeight + '%'

function profile(
  canvas: HTMLCanvasElement,
  depth: number,
  seed: boolean,
  reference: number,
  count: number,
) {
  const c = canvas.getContext('2d')!
  const y = level(depth)
  const rect = (x: number, y: number, w: number, h: number, fill: string) => {
    c.fillStyle = fill
    c.fillRect(x, y, w, h)
  }
  rect(0, 0, 176, surface, '#b8e2db')
  rect(0, surface - 6, 176, 6, '#d4f0df')
  rect(0, surface, 176, 84, '#75432d')
  rect(0, surface, 176, 4, '#bc793e')
  rect(0, surface + 4, 176, 12, '#8a502c')
  rect(0, 89, 176, 19, '#64382b')
  for (let i = 0; i < 350; i++) {
    const x = (i * 41 + Math.floor(i / 11)) % 176
    const v = surface + ((i * 13 + Math.floor(i / 7)) % 84)
    rect(x, v, i % 5 ? 2 : 4, 1, i % 2 ? '#e59c5666' : '#4d251c99')
  }

  // Ruler on the left. The pale dotted line is the packet or game reference.
  rect(0, surface, 31, 84, '#48251e99')
  for (let i = 0; i <= 10; i++) {
    const tick = i % 2 === 0 ? 9 : 4
    rect(31 - tick, level(i / 2), tick, 1, '#fff1c4')
  }
  rect(31, surface, 1, 84, '#ffdf96')
  rect(31, surface, 145, 1, '#ffefb9')
  for (let x = 33; x < 85; x += 6) rect(x, level(reference), 3, 1, '#c1facf')

  if (seed) {
    for (let i = 0; i < count; i++) {
      const x = 54 - (count - i - 1) * 10
      const w = count === 1 ? 14 : 8
      rect(x, y - 2, w, 5, '#371d22')
      rect(x + 2, y - 4, w - 4, 9, '#371d22')
      rect(x + 1, y - 1, w - 2, 3, '#e8a338')
      rect(x + 2, y - 2, w - 4, 5, '#ffc951')
      rect(x + 2, y - 1, 3, 1, '#fffbca')
    }
  } else {
    rect(59, 14, 4, y - 14, '#2f542d')
    rect(60, 14, 1, y - 14, '#a1c953')
    rect(53, y, 16, 9, '#432723')
    rect(55, y + 9, 12, 6, '#432723')
    rect(56, y + 2, 10, 1, '#d8a660')
    rect(60, y + 2, 1, 11, '#ffe1a5')
    rect(57, y + 5, 3, 1, '#ffe1a5')
    rect(61, y + 8, 4, 1, '#ffe1a5')
    rect(58, y + 11, 2, 1, '#ffe1a5')
    drawPlant(c, 61, surface - 1, 'tomato', 'growing')
  }
  const gold = '#ffda52'
  // Measure to the seed center or the top edge of the root plug.
  rect(80, surface, 13, 1, gold)
  rect(86, surface, 1, y - surface, gold)
  rect(count > 1 ? 64 : 70, y, count > 1 ? 56 : 50, 1, gold)
  if (depth >= 0.5) {
    rect(84, surface + 1, 5, 1, gold)
    rect(85, surface + 2, 3, 1, gold)
    rect(84, y - 1, 5, 1, gold)
    rect(85, y - 2, 3, 1, gold)
  }
}

// Only the next preview depends on this short-lived state. Every confirmed
// hole goes through the same command and save path as a single planting.
export interface Continuation {
  when?: DayPart
  square?: string
  saved: number
  units: number
  count: number
  depthIn: number
  gapIn: number
  direction: number
  expanded: boolean
  scrollTop: number
}

export function placement(
  g: Garden,
  bedIndex: number,
  lot: Lot,
  confirm: (spot: Spot, count: number, again?: Continuation, when?: DayPart, square?: string) => void,
  back: () => void,
  session?: Continuation,
  initialSquare?: string,
) {
  const bed = g.beds[bedIndex]
  const plants = plantsIn(bed)
  const { map, width, height, position, halo, holes, project, snap } = plotSurface(bed, plants)
  let square = session ? session.square : initialSquare
  const product = productFor(lot.productId)
  const seed = product.form === 'seed'
  const capacity = MAX_PLANTS - plants.length
  const limit = Math.min(MAX_SEEDS_PER_HOLE, lot.remaining, capacity)
  const card = byId.get('plant.' + product.cultivar)
  const packetCount = card?.kind === 'plant' && card.plant.seedsPerSpot
  const packetNote =
    packetCount && packetCount.min === packetCount.max ? `Packet · ${packetCount.min} per group. ` : ''
  const { sowIn, spacingIn, rowIn, depthIn, depths } = spacingFor(product.id)
  const inBounds = ({ xIn, yIn }: Point) => xIn > 0 && xIn < width && yIn > 0 && yIn < height
  const radius = (p: Placed) => (spacingIn + spacingFor(p.productId).spacingIn) / 2
  const last = holes.at(-1)
  const saved = session?.saved ?? 0
  const repeatable = seed || lot.remaining > 1 || !!session
  let step = {
    gapIn: session?.gapIn ?? spacingIn,
    direction: session?.direction ?? (height > width ? 1 : 0),
  }
  const proposed = session && last ? shifted(last, step.gapIn, directions[step.direction]) : undefined
  const order = height > width ? [directions[1], directions[3], directions[0], directions[2]] : directions
  const suggestions = holes
    .slice()
    .reverse()
    .flatMap((p) => order.map((d) => shifted(p, Math.ceil(radius(p)), d)))
  // Prefer continuing a row. In a mixed or crowded bed, find the free
  // spot with the most room relative to each neighbor's mature spacing.
  function suggest(): Point {
    const box = plotFrame(bed, square)
    const center = { xIn: box.x + box.width / 2, yIn: box.y + box.height / 2 }
    if (!holes.length) return center
    const row = suggestions.find((s) => inBounds(s) && holes.every((p) => distance(p, s) >= radius(p)))
    if (!square && row) return row
    let best = center
    let bestScore = 0
    for (let y = box.minY; y <= box.maxY; y++)
      for (let x = box.minX; x <= box.maxX; x++) {
        const next = { xIn: x, yIn: y }
        const score = Math.min(1, ...holes.map((p) => distance(p, next) / radius(p)))
        if (
          score > bestScore ||
          (score === bestScore && distance(next, center) < distance(best, center))
        ) {
          best = next
          bestScore = score
        }
      }
    return best
  }
  // At a boundary, park on the previous (occupied) hole. Never silently
  // switch the player to a different row or crop spacing.
  const endOfRow = proposed && !inBounds(proposed)
  let spot: Point = proposed ? (endOfRow ? { xIn: last!.xIn, yIn: last!.yIn } : proposed) : suggest()
  const field = show(
    `Plot ${bedIndex + 1} · ${seed ? 'Sow seeds' : 'Transplant'}`,
    `
    <div class="sow-work"><div class="sow-layout">
      <div class="sow-plan">
        <div class="sow-bar"><h3>${product.name}</h3><small>${width / 12} × ${height / 12} ft</small></div>
        <div class="sow-bed"></div>
        <small id="sow-help">1 ft grid · Tap, drag or use arrow keys.</small>
      </div>
      <div class="sow-info">
        <div class="sow-cutaway">
          <div class="sow-gauge" aria-hidden="true">
            <canvas width="176" height="${diagramHeight}"></canvas>
            ${[0, 2, 4].map((d) => `<i style="top:${offset(d)}">${d}″</i>`).join('')}
            <b class="sow-depth-value"></b>
          </div>
          <div class="sow-depth-controls">
            <label>${seed ? 'Seed depth' : 'Stem buried'}
              <select name="depthIn" aria-describedby="sow-measure sow-comparison sow-effect">
                ${depths.map((d) => `<option value="${d}" ${d === (session?.depthIn ?? depthIn) ? 'selected' : ''}>${inches(d)}</option>`).join('')}
              </select>
            </label>
            ${button('reset-depth', (seed ? 'Packet' : 'Default') + ' · ' + inches(depthIn))}
          </div>
        </div>
        <small id="sow-measure">${seed ? 'Soil surface to center of seed.' : 'Soil surface to top of root plug.'}</small>
        ${
          seed
            ? `<div class="sow-count">
           <label>Seeds per hole
             <select name="count" aria-describedby="sow-stock sow-thin">
             ${Array.from({ length: MAX_SEEDS_PER_HOLE }, (_, i) => `<option value="${i + 1}" ${i >= limit ? 'disabled' : ''}>${i + 1} ${i ? 'seeds' : 'seed'}</option>`).join('')}
             </select>
           </label>
           <div><small id="sow-stock" role="status"></small><small id="sow-thin"></small></div>
         </div>`
            : ''
        }
        ${plantTime(g, bed, seed, session?.when)}
        <div class="sow-advice" role="status" aria-atomic="true">
          <strong class="sow-comparison" id="sow-comparison"></strong>
          <small class="sow-effect" id="sow-effect"></small>
          ${seed ? '<small class="sow-temperature"></small>' : ''}
        </div>
        ${plantingContext(g, product.id)}
      </div>
      <div class="sow-adjust">
        <div class="sow-space" role="status">
          <b></b><small></small>
        </div>
        <small class="sow-rule">${sowIn ? 'Sow ' + inches(sowIn) + ' apart. Thin to ' + inches(spacingIn) + '.' : inches(spacingIn) + ' between mature plants.'} Rows · ${inches(rowIn)} apart. Rings show mature spacing.${bed.mulch ? ' An opening will be made in the sheet mulch.' : ''}</small>
        <div class="sow-xy">
          <label>From left (in)<input type="number" name="xIn" required min="1" max="${width - 1}" step="1" value="${spot.xIn}"></label>
          <label>From top (in)<input type="number" name="yIn" required min="1" max="${height - 1}" step="1" value="${spot.yIn}"></label>
        </div>
        ${
          last
            ? `<details class="sow-gap" ${session?.expanded ? 'open' : ''}>
          <summary>Set exact spacing</summary>
          <label>Measure from<select name="anchor">${plantOptions(holes, last.id, true)}</select></label>
          <div class="sow-gap-row">
            <label>Gap (in)<input type="number" name="gapIn" required min="1" max="${Math.max(width, height) - 2}" step="1" value="${session?.gapIn ?? Math.ceil(radius(last))}"></label>
            <label>Direction<select name="direction">${directions.map((d, i) => `<option ${i === step.direction ? 'selected' : ''}>${d.name}</option>`).join('')}</select></label>
            ${button('apply-gap', 'Move')}
          </div>
          <small role="status"></small>
          ${repeatable ? '<small>Move sets the gap and direction for the next holes, too.</small>' : ''}
        </details>`
            : ''
        }
      </div>
    </div></div>
    <footer>
      <div class="sow-summary" role="status" aria-atomic="true">
        <b data-sow-progress>${saved} hole${saved === 1 ? '' : 's'} saved</b>
        <strong id="sow-summary"></strong>
        <small id="sow-limit"></small>
      </div>
      ${button('back', session ? 'Done' : 'Back')}
      ${repeatable ? button('plant-next', seed ? 'Sow &amp; continue' : 'Plant &amp; continue', 'sprout', 'primary') : ''}
      ${button('confirm-plant', seed ? 'Sow &amp; finish' : repeatable ? 'Plant &amp; finish' : 'Plant', undefined, repeatable ? '' : 'primary')}
    </footer>
  `,
    {
      back,
      'apply-gap': move,
      'reset-depth': () => {
        depth.value = String(depthIn)
        cutaway()
        depth.focus()
      },
      'confirm-plant': () => commit(false),
      'plant-next': () => commit(true),
    },
    'sowing',
    'sprout',
  )
  const x = field.querySelector<HTMLInputElement>('[name=xIn]')!
  const y = field.querySelector<HTMLInputElement>('[name=yIn]')!
  const depth = field.querySelector<HTMLSelectElement>('[name=depthIn]')!
  const quantity = field.querySelector<HTMLSelectElement>('[name=count]')
  bindTiming(field)
  if (quantity && session) quantity.value = String(Math.min(session.count, limit))
  const count = () => Number(quantity?.value ?? 1)
  const action = field.querySelector<HTMLButtonElement>('[data-do=confirm-plant]')!
  const more = field.querySelector<HTMLButtonElement>('[data-do=plant-next]')
  const work = field.querySelector<HTMLElement>('.sow-work')!
  const gapEditor = field.querySelector<HTMLDetailsElement>('.sow-gap')
  const hint = field.querySelector<HTMLElement>('#sow-help')!
  for (const control of [action, more]) {
    if (!control) continue
    control.setAttribute('aria-describedby', 'sow-summary sow-limit')
  }
  const space = field.querySelector<HTMLElement>('.sow-space')!
  const pointer = document.createElement('div')
  pointer.className = 'sow-pointer'
  const ring = halo(spot, spacingIn)
  ring.className = 'current'
  map.tabIndex = 0
  map.setAttribute('role', 'group')
  map.setAttribute('aria-label', 'Planting position')
  map.setAttribute('aria-describedby', 'sow-help')
  map.append(pointer)
  const zoom = zoomControls(bed, plants, (target) => {
    square = target
    project(square)
    setPoint(inSquare(spot, square) ? spot : suggest())
  })
  project(square)
  const bedArea = field.querySelector('.sow-bed')!
  bedArea.before(zoom.bar)
  bedArea.append(map)

  function commit(again: boolean) {
    if (!preview() || (again && (!more || more.disabled))) return
    const n = count()
    const target = { ...spot, depthIn: Number(depth.value) }
    const timing = readTime(field, 'plantWhen')
    confirm(
      target,
      n,
      again
        ? {
            saved: saved + 1,
            units: (session?.units ?? 0) + n,
            count: n,
            depthIn: target.depthIn,
            square,
            ...timing,
            ...step,
            expanded: gapEditor?.open ?? false,
            scrollTop: work.scrollTop,
          }
        : undefined,
      timing.when,
      square,
    )
  }

  function preview() {
    const valid = x.validity.valid && y.validity.valid
    if (valid) spot = { xIn: x.valueAsNumber, yIn: y.valueAsNumber }
    // Keep inputs and row gaps in plot coordinates. Crossing a foot line
    // moves the view to the next square without changing the chosen spot.
    if (square && !inSquare(spot, square)) {
      square = squareAt(spot)
      project(square)
    }
    zoom.update(spot, square)
    if (!session) hint.textContent = (square ? '1 in' : '1 ft') + ' grid · Tap, drag or use arrow keys.'
    const neighbors = holes.map((p) => ({ p, gap: distance(p, spot) })).sort((a, b) => a.gap - b.gap)
    const nearest = neighbors[0]
    const crowded = neighbors.find((n) => n.gap < radius(n.p))
    const thin = !!sowIn && neighbors.some((n) => n.gap === sowIn && n.p.productId === product.id)
    const full = capacity < count()
    action.disabled = full || !valid || nearest?.gap === 0 || count() > lot.remaining
    const final = capacity <= count() || lot.remaining <= count()
    if (more) {
      more.disabled = action.disabled || final
      action.classList.toggle('primary', final)
    }
    const clamped = session && session.count > limit && count() === limit
    const location = !valid
      ? 'Check coordinates'
      : nearest?.gap === 0
        ? endOfRow && last && !distance(last, spot)
          ? 'End of row · Pick another spot'
          : 'Occupied · Pick another spot'
        : positionLabel({ ...spot, depthIn: Number(depth.value) })
    const stock =
      capacity <= lot.remaining
        ? `Room for ${capacity} more`
        : `${lot.remaining} ${seed ? 'seed' : 'start'}${lot.remaining === 1 ? '' : 's'} left`
    const note = field.querySelector<HTMLElement>('#sow-limit')!
    if (session) {
      const unit = seed ? 'seed' : 'start'
      hint.textContent = `${session.units} ${unit}${session.units === 1 ? '' : 's'} planted · Row moves ${inches(step.gapIn)} ${directions[step.direction].name.toLowerCase()}. Tap to reposition.`
    }
    note.classList.toggle('warning', !!clamped || action.disabled)
    note.textContent =
      location +
      ' · ' +
      stock +
      (clamped ? ` · Reduced to ${limit} per hole` : final && more ? ' · Last hole' : '')
    space.classList.toggle('warning', !!crowded || action.disabled)
    pointer.classList.toggle('blocked', action.disabled)
    pointer.style.cssText = position(spot)
    ring.style.left = pointer.style.left
    ring.style.top = pointer.style.top
    space.querySelector('b')!.textContent = full
      ? 'Plot full'
      : !valid
        ? 'Check coordinates'
        : nearest?.gap === 0
          ? 'Spot already taken'
          : thin
            ? 'Thin later'
            : crowded
              ? 'Close spacing'
              : 'Room to grow'
    const warning = crowded
      ? ' Allow ' +
        inches(radius(crowded.p)) +
        ' from ' +
        productFor(crowded.p.productId).name +
        ' to limit competition.'
      : ''
    space.querySelector('small')!.textContent = full
      ? 'This plot holds up to ' + MAX_PLANTS + ' plants.'
      : !valid
        ? `Use whole inches, 1–${width - 1} from the left and 1–${height - 1} from the top.`
        : nearest?.gap === 0
          ? 'Choose another spot.'
          : thin
            ? `${inches(sowIn)} is the sowing gap. Thin to ${inches(spacingIn)} as seedlings grow.`
            : nearest
              ? `${productFor(nearest.p.productId).name} is ${Number(nearest.gap.toFixed(1))} in away.${warning}`
              : 'No other plants in this plot.'
    const waterLimit =
      !g.living &&
      !action.disabled &&
      plantingLimit(g, bed, product.id, { ...spot, depthIn: Number(depth.value) })
    if (waterLimit) {
      space.classList.add('warning')
      space.querySelector('b')!.textContent = 'Too little water here'
      space.querySelector('small')!.textContent =
        `Even at full capacity this spot gets ${mm(waterLimit.received)} of ${waterLimit.need} mm in the game. Try a wider gap.`
    }
    return !action.disabled
  }
  function setPoint(p: Point) {
    x.value = String(Math.max(1, Math.min(width - 1, p.xIn)))
    y.value = String(Math.max(1, Math.min(height - 1, p.yIn)))
    preview()
  }
  function move() {
    const anchor = field.querySelector<HTMLSelectElement>('[name=anchor]')!
    const gap = field.querySelector<HTMLInputElement>('[name=gapIn]')!
    const direction = field.querySelector<HTMLSelectElement>('[name=direction]')!
    const note = field.querySelector<HTMLElement>('.sow-gap small')!
    const next = shifted(
      holes[anchor.selectedIndex],
      gap.valueAsNumber,
      directions[direction.selectedIndex],
    )
    if (!gap.validity.valid || !inBounds(next)) {
      note.textContent = 'Position unchanged. Choose a whole-inch gap and direction inside the plot.'
      return
    }
    note.textContent = ''
    step = { gapIn: gap.valueAsNumber, direction: direction.selectedIndex }
    setPoint(next)
  }
  function cutaway() {
    preview()
    const value = Number(depth.value)
    const label = inches(value)
    const n = count()
    profile(field.querySelector<HTMLCanvasElement>('.sow-cutaway canvas')!, value, seed, depthIn, n)
    if (seed) {
      field.querySelector('#sow-stock')!.textContent = `${lot.remaining - n} left after sowing`
      field.querySelector('#sow-thin')!.textContent =
        packetNote +
        (capacity < MAX_SEEDS_PER_HOLE ? `Room for ${capacity} more here. ` : '') +
        (n > 1 ? 'If several sprout, thin to one.' : '')
      const degrees = seedbedTemperature(g, bed, value)
      const min = seedbedMinimum(product.id)
      const temp = field.querySelector<HTMLElement>('.sow-temperature')!
      temp.hidden = !!g.living
      temp.classList.toggle('cold', !g.living && degrees < min)
      temp.textContent = g.living
        ? ''
        : `Estimated soil at seed depth · ${degrees}°F` +
          (degrees < min ? `. In Tilth, germination waits for ${min}°F.` : '')
    }
    const badge = field.querySelector<HTMLElement>('.sow-depth-value')!
    badge.style.top = offset(value)
    badge.textContent = label
    const reference = seed ? 'packet' : 'game default'
    const difference = value - depthIn
    const reset = field.querySelector<HTMLButtonElement>('[data-do=reset-depth]')!
    reset.disabled = difference === 0
    reset.setAttribute('aria-label', 'Use ' + reference + ' depth of ' + inches(depthIn))
    const advice = field.querySelector<HTMLElement>('.sow-advice')!
    advice.classList.toggle('changed', difference !== 0)
    advice.classList.toggle('blocked', depthRule(product.id, value).blocked)
    field.querySelector('.sow-comparison')!.textContent =
      difference === 0
        ? 'Matches the ' + reference
        : inches(Math.abs(difference)) +
          (difference > 0 ? ' deeper' : ' shallower') +
          ' than the ' +
          reference
    field.querySelector('.sow-effect')!.textContent = g.living
      ? depthRule(product.id, value).blocked
        ? 'Well beyond the packet depth. Check the field guide.'
        : value === depthIn
          ? ''
          : value > depthIn
            ? 'A longer path to the surface.'
            : seed
              ? 'Less soil covering the seed.'
              : 'Keep the root plug covered.'
      : depthNote(product.id, value).replace(/^Packet depth · /, '')
    const when = readTime(field, 'plantWhen').when
    field.querySelector('#sow-summary')!.textContent =
      (seed
        ? 'Sow ' + (n > 1 ? n + ' seeds · ' : '') + label + ' deep'
        : 'Plant · ' + label + ' of stem buried') + (when ? ' · ' + dayPartName(when) : '')
  }
  function point(event: PointerEvent) {
    const bounds = map.getBoundingClientRect()
    setPoint(
      snap((event.clientX - bounds.left) / bounds.width, (event.clientY - bounds.top) / bounds.height),
    )
  }
  map.onpointerdown = (e) => {
    if (e.button !== 0 || !e.isPrimary) return
    e.preventDefault()
    map.focus({ preventScroll: true })
    map.setPointerCapture(e.pointerId)
    point(e)
  }
  map.onpointermove = (e) => {
    if (map.hasPointerCapture(e.pointerId)) point(e)
  }
  map.onkeydown = (e) => {
    const d = directions.find((d) => e.key === 'Arrow' + d.name)
    if (!d) return
    e.preventDefault()
    setPoint(shifted(spot, e.shiftKey ? 12 : 1, d))
  }
  depth.oninput = cutaway
  field.querySelector('[name=plantWhen]')?.addEventListener('change', cutaway)
  if (quantity) quantity.oninput = cutaway
  x.oninput = y.oninput = preview
  cutaway()
  if (session?.expanded) work.scrollTop = session.scrollTop
}
