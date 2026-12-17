import { developmentalStage } from '../core/development.ts'
import type { Placed, ScoutReading } from '../core/types.ts'

export type CareTarget = { id: string; x: number; y: number; r: number }
export type CarePlate = { svg: string; width: number; height: number; targets: CareTarget[] }
type Cuts = ReadonlySet<string>

const width = 180,
  height = 126
const ink = '#193d36'
const mature = [ink, '#2f6342', '#4e8945', '#79ae43', '#b0ce59']
const fresh = ['#254831', '#4d7a37', '#79a93c', '#abcd48', '#e6ed81']

// A continuous gesture and the drawing share a coordinate system. The caller
// can paint again with just its current cuts, without moving the other targets.
function plate() {
  const pixels: string[] = []
  const targets: CareTarget[] = []
  function dot(x: number, y: number, fill: string) {
    x = Math.round(x)
    y = Math.round(y)
    if (x >= 0 && y >= 0 && x < width && y < height) pixels[y * width + x] = fill
  }
  function line(x: number, y: number, a: number, b: number, fill: string) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x - a), Math.abs(y - b))))
    for (let i = 0; i <= n; i++) dot(x + ((a - x) * i) / n, y + ((b - y) * i) / n, fill)
  }
  function oval(x: number, y: number, w: number, h: number, fill: string) {
    for (let i = -h; i <= h; i++) {
      const k = Math.round(w * Math.sqrt(1 - (i * i) / (h * h)))
      line(x - k, y + i, x + k, y + i, fill)
    }
  }
  function stem(x: number, y: number, a: number, b: number, thickness = 2) {
    const vertical = Math.abs(x - a) < Math.abs(y - b)
    for (let i = -thickness; i <= thickness; i++) {
      const u = vertical ? i : 0,
        v = vertical ? 0 : i
      line(
        x + u,
        y + v,
        a + u,
        b + v,
        Math.abs(i) === thickness ? ink : i < 0 ? '#c7dd61' : i === 0 ? '#8ab443' : '#507a35',
      )
    }
  }
  // Width and edge differ between a smooth cotyledon, a lobed radish
  // leaf and a serrated leaflet. Secondary veins angle toward the tip.
  function leaf(
    x: number,
    y: number,
    a: number,
    b: number,
    r: number,
    colors: string[],
    shape: 'smooth' | 'radish' | 'tomato' = 'smooth',
  ) {
    const l = Math.hypot(a - x, b - y),
      dx = (a - x) / l,
      dy = (b - y) / l
    for (let j = Math.floor(Math.min(y, b) - r - 2); j <= Math.max(y, b) + r + 2; j++) {
      for (let i = Math.floor(Math.min(x, a) - r - 2); i <= Math.max(x, a) + r + 2; i++) {
        const t = ((i - x) * dx + (j - y) * dy) / l
        if (t < 0 || t > 1) continue
        const h = ((j - y) * dx - (i - x) * dy) * (dx < 0 ? -1 : 1)
        const edge =
          shape === 'tomato'
            ? 0.78 + 0.22 * Math.sin(t * 28)
            : shape === 'radish' && t < 0.58
              ? 0.7 + 0.28 * Math.cos(t * 22)
              : 1
        const w =
          r *
          Math.sin(Math.PI * t) ** (shape === 'tomato' ? 0.68 : 0.48) *
          edge *
          (shape === 'radish' ? 0.57 + 0.76 * t : 1)
        const inset = w - Math.abs(h)
        if (inset < 0) continue
        const vein = Math.abs(h) < 0.85 || (r > 5 && (t * l - Math.abs(h) * 0.72 + l * 10) % 6 < 0.85)
        const tone = inset < 1.15 ? 0 : vein ? 4 : inset < 2.5 ? 1 : h < 0 ? 3 : 2
        dot(i, j, colors[tone])
      }
    }
    line(x, y, a, b, colors[4])
  }
  function drawing() {
    const paths = new Map<string, string>()
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; ) {
        const fill = pixels[y * width + x]
        let end = x + 1
        while (end < width && pixels[y * width + end] === fill) end++
        if (fill) paths.set(fill, (paths.get(fill) ?? '') + `M${x} ${y}h${end - x}v1H${x}z`)
        x = end
      }
    }
    return [...paths].map(([fill, d]) => `<path fill="${fill}" d="${d}"/>`).join('')
  }
  function background() {
    const ground = drawing()
    pixels.length = 0
    return ground
  }
  function finish(ground = ''): CarePlate {
    const body = ground ? ground + `<g data-lift>${drawing()}</g>` : drawing()
    return {
      svg: `<svg class="care-plate" viewBox="0 0 ${width} ${height}" aria-hidden="true" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg">${body}</svg>`,
      width,
      height,
      targets,
    }
  }
  return { dot, line, oval, stem, leaf, targets, background, finish }
}
type Plate = ReturnType<typeof plate>

function garden({ line, oval, dot }: Plate, ground: number) {
  const sky = ['#83cdc7', '#a2e2cf', '#bfedcf', '#d7f3c1', '#fff3bc']
  for (let j = 0; j < ground; j++) line(0, j, width - 1, j, sky[Math.floor((j * sky.length) / ground)])
  oval(152, 19, 16, 16, '#c9efc3')
  oval(152, 19, 13, 13, '#fffbd2')
  oval(152, 19, 11, 11, '#ffe580')
  for (const [x, y] of [
    [15, 16],
    [50, 23],
    [141, 33],
    [174, 28],
  ]) {
    oval(x, y, 17, 2, '#e7f8d6')
    oval(x - 3, y - 3, 7, 4, '#e7f8d6')
    line(x - 9, y - 2, x + 10, y - 2, '#fffddf')
  }
  for (let x = 0; x <= width + 6; x += 9)
    oval(x, ground, 14, 23 + Math.round(6 * Math.sin(x / 13)), '#aedaa3')
  for (let x = 0; x <= width + 6; x += 7) {
    oval(x + 3, ground, 10, 13 + (x % 6), '#8dbc89')
    oval(x, ground - 6, 6, 4 + (x % 5), '#8dbc89')
  }
  for (let x = 1; x < width; x += 6) {
    const y = ground - 4 - ((x * 11) % 7)
    line(x, y, x + 2, y - 2, '#6ea476')
    if (x % 5 < 2) {
      line(x + 1, y - 2, x + 3, y - 2, '#fff4ac')
      line(x + 2, y - 3, x + 2, y - 1, '#ffde83')
    }
  }
  for (let x = 0; x < width; x++) {
    for (let y = ground - Number((x * 11) % 17 < 5); y < height; y++) {
      const d = y - ground
      dot(
        x,
        y,
        d <= 0
          ? '#593131'
          : d < 3
            ? '#eea955'
            : d < 6
              ? '#b8663a'
              : d < 16 + 3 * Math.sin(x / 7)
                ? '#8c482e'
                : '#65312d',
      )
    }
    if (x % 11 === 0) line(x, ground - 1, x + 1, ground - 3 - (x % 4), '#528054')
  }
  for (let i = 0; i < width; i++) {
    const x = (i * 43) % width,
      y = ground + 4 + ((i * i * 7 + i * 5) % Math.max(1, height - ground - 4))
    line(x, y, x + (i % 4), y, ['#552e27', '#ca8140', '#a5623b'][i % 3])
  }
}

export function seedlingPlate(plants: readonly Placed[], removed?: Cuts): CarePlate {
  const p = plate(),
    ground = 90,
    cut = 82
  garden(p, ground)
  plants.forEach((plant, i) => {
    const x = 90 + Math.round((i - (plants.length - 1) / 2) * 57)
    const index = plant.seedIndex ?? 1
    const radish = plant.productId === 'cherry-belle-seed'
    const tomato = plant.productId.startsWith('italian-roma')
    const shade = radish ? '#992d44' : '#47662d',
      light = radish ? '#ff956b' : '#d9e974'
    p.oval(x, ground, 15, 2, '#472629')
    // The snipped stem and fine roots stay in the same hole.
    for (const d of [-1, 1]) {
      for (let j = 0; j < 3; j++) {
        const depth = ground + 5 + 7 * j + ((index + j + d) % 4),
          reach = d * (16 - 3 * j - ((index + d) % 5))
        p.line(x + 1, depth, x + reach, depth + 5, '#ffd58b')
        p.line(x + reach, depth + 5, x + reach + d * 2, depth + 8, '#e89659')
        p.line(x + reach / 2, depth + 3, x + reach / 2 - d, depth + 6, '#e89659')
      }
    }
    p.line(x, ground + 1, x + 2, ground + 21, '#ffedb5')
    p.line(x + 2, ground + 21, x - 2, ground + 32, '#ffc974')
    p.oval(x, ground + 5, 2, 6, '#ffcb86')
    const gone = removed?.has(plant.id)
    const crown = gone ? cut + 2 : 51 + ((index * 5) % 7)
    const tilt = (index % 3) - 1
    const stalk = [ink, light, radish ? '#f16255' : '#a9d44a', shade, ink]
    for (let y = ground; y >= crown; y--) {
      const offset =
        y > cut ? 0 : Math.round((tilt || 1) * 2 * Math.sin((Math.PI * (y - crown)) / (cut - crown)))
      for (let j = 0; j < stalk.length; j++) p.dot(x + j - 2 + offset, y, stalk[j])
    }
    if (gone) {
      p.oval(x, crown, 2, 1, '#fff0a2')
      return
    }
    p.targets.push({ id: plant.id, x, y: cut, r: 10 })
    const droop = plant.wetStress || plant.stressed ? 19 : 0
    for (const d of [-1, 1]) {
      const y = crown - 6 + tilt * d * 3
      p.stem(x, crown, x + d * 7, y, 1)
      const tip = y - 14 + droop
      p.leaf(x + d * 5, y + 1, x + d * 26, tip, tomato ? 5 : 9, d < 0 ? mature : fresh)
      if (radish) {
        p.leaf(x + d * 6, y, x + d * 16, tip - 6, 8, d < 0 ? mature : fresh)
        p.line(x + d * 8, y - 4, x + d * 17, tip + 2, d < 0 ? mature[3] : fresh[3])
      }
    }
    if (plant.establishment === 'established' || plant.stage === 'growing' || plant.stage === 'ready') {
      p.stem(x, crown, x + tilt * 2, 34)
      const shape = tomato ? 'tomato' : radish ? 'radish' : 'smooth'
      for (const d of [-1, 1])
        p.leaf(
          x + tilt * 2,
          37,
          x + d * 14,
          10 + (d === 1 ? 4 : 0) + droop / 2,
          9,
          d < 0 ? fresh : mature,
          shape,
        )
    } else p.leaf(x, crown, x + tilt * 3, crown - 10, 3, fresh)
  })
  return p.finish()
}

// The plot records one volunteer patch. Several runners can fan out
// from the same crown, so even a dense mat has one place to pull.
export function weedPlate(stage: 'sprig' | 'mat'): CarePlate {
  const p = plate(),
    ground = 86
  garden(p, ground)
  p.oval(90, ground, 19, 3, '#472629')
  const background = p.background()
  p.targets.push({ id: 'patch', x: 90, y: 78, r: 16 })
  for (const d of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const a = 90 + d * (6 + 6 * i),
        b = ground + 32 - 5 * i + (d === 1 ? 2 : 0)
      p.line(90, ground, a, b, '#ffe09b')
      p.line(a, b, a + d * 3, b + 5, '#e09250')
      p.line((a + 90) / 2, (b + ground) / 2, (a + 90) / 2 + 7 * d, (b + ground) / 2 + 9, '#ffcc7f')
    }
    if (stage === 'mat') {
      for (let i = 0; i < 2; i++) {
        const y = 55 + 25 * i
        p.stem(90, ground - 2, 49 * d + 90, y)
        p.stem(49 * d + 90, y, 59 * d + 90, y - 13)
        for (let j = 1; j <= 3; j++) {
          const x = 90 + 16 * d * j
          const base = ground + ((y - ground) * j) / 3
          p.leaf(x, base, x - d * 2, base - 19, 7, mature)
          p.leaf(x, base, x + d * 20, base + 2, 7, mature)
        }
        p.leaf(90 + 56 * d, y - 9, 90 + 72 * d, y - 24, 8, fresh)
        p.leaf(90 + 58 * d, y - 11, 90 + 80 * d, y - 10, 6, mature)
      }
    }
  }
  p.stem(90, ground, 86, 53, 3)
  p.stem(86, 53, 93, stage === 'mat' ? 21 : 37)
  for (let y = 80; y >= 54; y -= 3) {
    const edge = 93 - Math.round(((ground - y) * 4) / (ground - 53))
    p.line(edge, y, edge + 2, y - 1, '#f0ef98')
  }
  for (const d of [-1, 1]) {
    p.leaf(88, 61, 88 + d * 30, 48 + d * 5, 11, mature)
    p.leaf(90, 40, 90 + d * 23, 24 - d * 4, 9, fresh)
  }
  if (stage === 'mat') {
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5
      const x = 93 + Math.round(7 * Math.cos(a)),
        y = 17 + Math.round(7 * Math.sin(a))
      p.oval(x, y, 4, 4, '#bc8b45')
      p.oval(x, y, 3, 3, '#fffee9')
    }
    p.oval(93, 17, 5, 5, '#fff7c5')
    p.oval(93, 17, 3, 3, '#df8527')
    p.oval(93, 16, 2, 2, '#ffdc48')
  }
  return p.finish(background)
}

function cluster(p: Plate, plant: Placed) {
  p.stem(91, 75, 61, 71)
  const stage = developmentalStage(plant)
  const fruit = ['fruit-set', 'filling', 'ripening', 'ready'].includes(stage)
  for (const [x, y] of [
    [40, 78],
    [60, 86],
  ]) {
    p.stem(63, 71, x, y, 1)
    if (fruit) {
      const size = stage === 'fruit-set' ? 4 : 8
      p.oval(x, y + size + 1, size, size + 2, stage === 'ready' ? '#7d282b' : ink)
      const [shade, skin, light] =
        stage === 'ready'
          ? ['#b22f2c', '#e74530', '#ff7939']
          : stage === 'ripening'
            ? ['#d66628', '#f79439', '#ffbd43']
            : ['#658d37', '#99ba45', '#c7d955']
      p.oval(x, y + size + 1, size - 1, size + 1, shade)
      p.oval(x - 1, y + size, size - 2, size, skin)
      p.line(x - 1, y + 2, x - size + 3, y + size, light)
      p.dot(x - 2, y + 3, '#ffefba')
      for (const dir of [-1, 1]) {
        p.line(x, y, x + 6 * dir, y + 1, '#285437')
        p.line(x, y - 1, x + 3 * dir, y + 3, '#39743b')
      }
      p.line(x, y - 2, x, y + 1, '#6dac3d')
    } else {
      for (let j = 0; j < 5; j++) {
        const theta = (j * Math.PI * 2) / 5
        const a = x + Math.round(10 * Math.sin(theta)),
          b = y + Math.round(10 * Math.cos(theta))
        p.leaf(x, y, a, b, 3, ['#a45f2c', '#e49724', '#ffd336', '#ffe35a', '#fff5a7'])
      }
      p.oval(x, y, 3, 3, '#b56a23')
      p.oval(x, y - 1, 2, 2, '#ffb527')
    }
  }
}

export function suckerPlate(plant: Placed, removed?: Cuts): CarePlate {
  const p = plate()
  garden(p, 121)
  p.oval(90, 121, 19, 2, '#492b27')
  // Each sucker originates in a leaf axil. Keep its cut point in the gap
  // between the main stem and the compound leaf that will remain attached.
  for (const [d, y] of [
    [-1, 54],
    [1, 102],
  ]) {
    const id = d < 0 ? 'upper' : 'lower'
    p.stem(90, y, 90 + 56 * d, y - 9)
    for (const dir of [-1, 1]) {
      p.leaf(90 + 29 * d, y - 5, 90 + 48 * d, y - 5 + dir * 13, 7, mature, 'tomato')
      p.leaf(90 + 46 * d, y - 7, 90 + 65 * d, y - 7 + dir * 17, 8, mature, 'tomato')
    }
    p.leaf(90 + 52 * d, y - 9, 90 + 83 * d, y - 12, 9, mature, 'tomato')
    if (plant[id] && !removed?.has(id)) {
      p.stem(90, y, 90 + 29 * d, y - 34)
      p.leaf(90 + 26 * d, y - 30, 90 + 49 * d, y - 30, 7, fresh, 'tomato')
      p.leaf(90 + 28 * d, y - 31, 90 + 40 * d, y - 49, 7, fresh, 'tomato')
      p.leaf(90 + 27 * d, y - 31, 90 + 18 * d, y - 47, 5, mature, 'tomato')
      p.targets.push({ id, x: 90 + d * 13, y: y - 15, r: 9 })
    } else {
      p.stem(90, y, 90 + 7 * d, y - 8)
      p.oval(90 + 7 * d, y - 8, 2, 1, '#fff2a4')
    }
  }
  cluster(p, plant)
  // The thicker stem tapers toward the growing tip. Short hairs and
  // slightly swollen joints keep it distinct from the removable shoots.
  for (let y = 121; y >= 13; y--) {
    const x = 90 + Math.round(1.5 * Math.sin(y / 9))
    const node = [35, 54, 75, 102].some((v) => Math.abs(y - v) < 3)
    const w = (y > 54 ? 4 : 3) + Number(node)
    p.line(x - w, y, x + w, y, ink)
    p.line(x - w + 1, y, x + w - 1, y, node ? '#527d36' : '#62903a')
    p.line(x - w + 1, y, x + 1, y, node ? '#99bc49' : '#8bad40')
    p.dot(x - w + 2, y, node ? '#e6ec7a' : '#c8da5b')
    if (y % 6 === 1 && !node) {
      const side = y % 12 === 1 ? 1 : -1
      p.line(x + side * w, y, x + side * (w + 2), y - 2, '#5a8d44')
    }
  }
  p.stem(90, 35, 111, 24)
  p.leaf(107, 26, 133, 16, 9, mature, 'tomato')
  p.leaf(104, 28, 123, 36, 6, mature, 'tomato')
  p.leaf(90, 20, 78, 3, 6, fresh, 'tomato')
  p.leaf(90, 18, 103, 3, 5, fresh, 'tomato')
  return p.finish()
}

const pest = [
  '..#...#..',
  '...#.#...',
  '...###...',
  '#.#oow#.#',
  '.##wdv##.',
  '..#wdv#..',
  '##wdddv##',
  '.#wdddv#.',
  '.#dddvv#.',
  '#.#####.#',
  '..#...#..',
]
const beetle = [
  '.....#...#.....',
  '......###......',
  '..#..#w#w#..#..',
  '..#.#######.#..',
  '...##ww#ww##...',
  '...#oo###or#...',
  '..#owro#orrs#..',
  '.##woor#r##s##.',
  '#.#o##r#r##s#.#',
  '..#r##r#rrrs#..',
  '..#orrs#rrrs#..',
  '..#rrrs#rrrs#..',
  '.##r##s#r##s##.',
  '.#.#rrs#rss#.#.',
  '....#ss#ss#....',
  '.....#####.....',
]
const shells: Record<string, string> = {
  '#': '#282335',
  w: '#fff8cc',
  d: '#deedb5',
  v: '#76b2a2',
  r: '#f13e2b',
  s: '#a3243a',
  o: '#ff9c42',
}
function insect(p: Plate, body: string[], x: number, y: number, turn: number) {
  const u = [1, 0, -1, 0][turn],
    v = [0, 1, 0, -1][turn]
  p.oval(x + 2, y + 3, body === pest ? 4 : 6, body === pest ? 4 : 7, '#487139')
  for (const [j, row] of body.entries()) {
    for (let i = 0; i < row.length; i++) {
      if (row[i] === '.') continue
      const a = i - Math.floor(row.length / 2),
        b = j - Math.floor(body.length / 2)
      p.dot(x + u * a - v * b, y + u * b + v * a, shells[row[i]])
    }
  }
}

// Reserve three perches even when the beetles are away. Fill pockets
// along the central vein first. Holding a gesture never moves an insect.
const perches = [
  [132, 43],
  [42, 40],
  [57, 94],
]
function sites() {
  const spots: number[][] = []
  for (let row = 0; row < 6; row++)
    for (let col = 0; col < 9; col++) {
      const x = 15 + col * 18 + (row % 2) * 6 + ((row * 3 + col) % 5) - 2
      const y = 21 + row * 17 + ((col * 3 + row * 7) % 5) - 2
      if (!perches.some(([i, j]) => Math.hypot(i - x, j - y) < 17)) spots.push([x, y])
    }
  const distance = ([x, y]: number[]) => Math.hypot(x - 82, y - 65) + Math.abs(y - 106 + 0.5 * x)
  return spots.sort((a, b) => distance(a) - distance(b))
}
const positions = sites()

export function aphidPlate(scout: ScoutReading, removed?: Cuts): CarePlate {
  const p = plate()
  for (let x = 0; x < width; x++) {
    const fold = Math.round(5 + 3 * Math.sin(x / 12) + 2 * Math.cos(x / 5))
    for (let y = 0; y < height; y++) {
      const rib = y - Math.round(106 - 0.5 * x)
      const lateral = (x + Math.abs(rib) * 0.42 + 4 * Math.sin(y / 21)) % 34
      const branch = (Math.abs(rib) + lateral * 0.54) % 16
      let color = rib < 0 ? '#8db74e' : '#74a349'
      if (branch < 1.3) color = rib < 0 ? '#a0c452' : '#88b74c'
      if (lateral < 2.5) color = rib < 0 ? '#bbd661' : '#aaca59'
      if (lateral > 33) color = '#599143'
      const w = 5 - Math.floor(x / 53)
      if (Math.abs(rib) <= w)
        color = rib === w ? '#386439' : rib <= -w + 1 ? '#eff192' : rib <= 0 ? '#dce87a' : '#a9c650'
      if (scout.curled && y < fold + 6) {
        color = y > fold ? '#497537' : y === fold ? '#2f482b' : y > fold - 3 ? '#f8df71' : '#bdab48'
      }
      p.dot(x, y, color)
    }
  }
  for (const [i, [x, y]] of positions.slice(0, scout.aphids).entries()) {
    const id = 'aphid-' + i
    if (removed?.has(id)) continue
    insect(p, pest, x, y, (i * 3 + Math.floor(i / 3)) % 4)
    p.targets.push({ id, x, y, r: 7 })
  }
  for (const [i, [x, y]] of perches.slice(0, scout.beetles).entries())
    insect(p, beetle, x, y, [3, 1, 0][i])
  return p.finish()
}
