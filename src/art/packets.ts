import type { Crop } from './plants.ts'
import { stamp } from './pixels.ts'
import { packetBloom } from './zinnia.ts'

const greens = [
  '#202f2b',
  '#274731',
  '#3c5c26',
  '#557529',
  '#789728',
  '#9fb935',
  '#c5d655',
  '#e0e877',
  '#fff4a1',
]
const pinks = [
  '#511931',
  '#7b1832',
  '#a61e3d',
  '#d12448',
  '#ed3857',
  '#ff5269',
  '#ff7e87',
  '#ffc9aa',
  '#fff8d5',
]
const reds = [
  '#4e1425',
  '#7b201f',
  '#a6261a',
  '#ce2c13',
  '#eb3d15',
  '#ff5c1a',
  '#ff8334',
  '#ffb34e',
  '#fff1ac',
]
const clay = [
  '#421d25',
  '#692b24',
  '#8a3626',
  '#a6482d',
  '#c45d32',
  '#dc7742',
  '#ef9054',
  '#faaf6e',
  '#ffd28a',
]
const paper = ['#641e32', '#ac5047', '#d78b69', '#f5b889', '#ffe1af', '#fff8da']

type Canvas = CanvasRenderingContext2D
type Point = [number, number]

// Stable stipple, independent of the simulation and the game's random seed.
function grain(x: number, y: number) {
  return ((x * x * 3 + y * y + x * y * 5 + x + y) % 17) / 17 - 0.5
}

function dot(ctx: Canvas, x: number, y: number, colors: string[], value: number) {
  const index = Math.max(0, Math.min(colors.length - 1, Math.round(value)))
  ctx.fillStyle = colors[index]
  ctx.fillRect(x, y, 1, 1)
}

function stalk(ctx: Canvas, points: Point[], thick = 1) {
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1]
    const [dx, dy] = [points[i][0] - x0, points[i][1] - y0]
    const steps = Math.max(Math.abs(dx), Math.abs(dy))
    const horizontal = Math.abs(dy) < Math.abs(dx)
    for (let t = 0; t <= steps; t++) {
      const x = x0 + Math.round((dx * t) / steps)
      const y = y0 + Math.round((dy * t) / steps)
      for (let j = -thick; j <= thick; j++) {
        dot(
          ctx,
          horizontal ? x : x + j,
          horizontal ? y + j : y,
          greens,
          Math.abs(j) === thick ? 0 : j > 0 ? 3 : 6,
        )
      }
    }
  }
}

/** A curved midrib, alternating side veins and a scalloped edge. */
function leaf(ctx: Canvas, base: Point, tip: Point, radius: number, arc: number, light = 0) {
  const [x0, y0] = base
  const [dx, dy] = [tip[0] - x0, tip[1] - y0]
  const len = Math.hypot(dx, dy)
  const pad = radius + Math.abs(arc) + 1
  for (let y = Math.min(y0, tip[1]) - pad; y <= Math.max(y0, tip[1]) + pad; y++) {
    for (let x = Math.min(x0, tip[0]) - pad; x <= Math.max(x0, tip[0]) + pad; x++) {
      const t = ((x - x0) * dx + (y - y0) * dy) / (len * len)
      if (t <= 0 || t >= 1) continue
      const across = ((y - y0) * dx - (x - x0) * dy) / len - 4 * t * (1 - t) * arc
      const v = Math.abs(across)
      const wave = Math.sin(t * Math.PI)
      const vein = (t * 4.1 - v * 0.105 + (across > 0 ? 0 : 0.48) + 1) % 1
      const span = radius * Math.pow(wave, 0.67) * (1 - Math.max(0, vein - 0.77))
      if (v > span) continue
      let tone = 2.7 + light + t + (across > 0 ? 0.9 : -0.9) + grain(x, y)
      if (vein < 0.18) tone += 1.3
      if (span - v < 1) tone = Math.min(1, tone)
      if (v < 0.9 && t < 0.84) tone = 7.5 - t * 2 + light
      dot(ctx, x, y, greens, tone)
    }
  }
}

function vegetable(ctx: Canvas, crop: Crop, cx: number, cy: number, lean: number) {
  const round = crop === 'radish'
  const colors = round ? pinks : reds
  const height = round ? 10 : 14
  const width = round ? 10 : 9
  for (let row = -height; row <= height; row++) {
    const v = row / height
    const span = width * Math.sqrt(1 - v * v) * (1 - 0.13 * v)
    for (let col = Math.ceil(v * lean - span); col <= v * lean + span; col++) {
      const x = cx + col
      const y = cy + row
      const u = (col - v * lean) / width
      const noise = grain(x, y)
      const edge = span - Math.abs(u * width) < 1 || Math.abs(v) === 1
      const shine = (u + 0.3) ** 2 + (v + 0.47) ** 2
      let shade = 5 - 2 * v - u - 3 * (u * u + v * v) + noise * 1.7
      if (shine < 0.06) shade += 1
      if (shine < 0.02 || (shine < 0.08 && noise > 0.37)) shade = 8
      if (edge) shade = 0
      if (round && v > 0.4 + Math.abs(u) * 0.36 + noise * 0.2) {
        dot(ctx, x, y, paper, edge ? 1 : 4 - u * 2 + noise - u * u * 4)
      } else {
        dot(ctx, x, y, colors, shade)
      }
    }
  }
  if (round) {
    let x = cx + lean
    for (let row = 0; row < 8; row++) {
      if (row % 2 === 0) x += Math.sign(lean)
      dot(ctx, x, cy + height + row, paper, 1)
      if (row < 5) dot(ctx, x - 1, cy + height + row, paper, 3)
    }
  } else {
    stamp(
      ctx,
      {
        '#': greens[0],
        a: greens[2],
        b: greens[4],
        c: greens[6],
      },
      ['.....#c#', '..###ab####', '.#abcbacaab#', '##aa#ba##..#', '..a..#a#', '.#....#a'],
      cx - lean - 6,
      cy - height - 2,
    )
  }
}

function bunch(ctx: Canvas) {
  stalk(
    ctx,
    [
      [24, 48],
      [18, 31],
      [17, 25],
    ],
    2,
  )
  stalk(
    ctx,
    [
      [53, 51],
      [58, 35],
      [67, 25],
    ],
    2,
  )
  leaf(ctx, [19, 38], [3, 22], 7, 4)
  leaf(ctx, [56, 40], [76, 19], 8, -3)
  leaf(ctx, [16, 33], [36, 9], 9, 2, -1)
  leaf(ctx, [58, 36], [39, 11], 9, -5)
  stalk(
    ctx,
    [
      [39, 51],
      [40, 32],
      [45, 12],
    ],
    2,
  )
  stalk(ctx, [
    [39, 51],
    [30, 32],
    [22, 24],
  ])
  leaf(ctx, [39, 34], [47, 2], 10, 1, 1)
  leaf(ctx, [37, 39], [16, 5], 9, -5, 1)
  leaf(ctx, [37, 44], [4, 34], 7, 6)
  leaf(ctx, [41, 43], [64, 9], 8, -4, 1)
  leaf(ctx, [57, 42], [77, 38], 6, -5)
  vegetable(ctx, 'radish', 22, 50, -3)
  vegetable(ctx, 'radish', 56, 50, 3)
  vegetable(ctx, 'radish', 39, 58, -1)
}

function vine(ctx: Canvas) {
  stalk(
    ctx,
    [
      [41, 4],
      [39, 16],
      [42, 27],
      [37, 44],
      [39, 57],
    ],
    2,
  )
  stalk(ctx, [
    [40, 10],
    [24, 15],
    [17, 23],
  ])
  stalk(ctx, [
    [40, 16],
    [53, 12],
    [54, 21],
    [53, 27],
  ])
  stalk(ctx, [
    [42, 26],
    [26, 30],
    [20, 47],
  ])
  stalk(ctx, [
    [38, 41],
    [50, 40],
    [56, 52],
  ])
  leaf(ctx, [29, 15], [6, 31], 7, 6)
  leaf(ctx, [35, 12], [14, 7], 5, 4, 1)
  leaf(ctx, [51, 12], [75, 30], 8, -6, 1)
  leaf(ctx, [27, 30], [3, 53], 7, 6)
  leaf(ctx, [39, 23], [27, 39], 5, 2, 1)
  leaf(ctx, [53, 43], [74, 63], 7, -6)
  leaf(ctx, [50, 46], [59, 71], 5, -3, -1)
  vegetable(ctx, 'tomato', 55, 36, 2)
  vegetable(ctx, 'tomato', 21, 59, -2)
  vegetable(ctx, 'tomato', 39, 51, 1)
}

function start(ctx: Canvas) {
  // Tapered terracotta wall and rolled lip, shaded along the curve.
  for (let j = -25; j <= 25; j++) {
    const x = 40 + j
    const u = j / 25
    const curve = Math.sqrt(1 - u * u)
    const rim = 42 + Math.round(5 * curve)
    for (let y = 42 - Math.round(5 * curve); y <= rim + 31; y++) {
      const depth = y - rim
      const wall = depth < 9 ? 25 : 21 - Math.floor((depth - 9) / 4)
      const edge = Math.abs(j) === wall || depth === 8 || depth === 29
      if (Math.abs(j) > wall || depth > 29) continue
      let tone = 5 - u - 5 * u * u + grain(x, y)
      if (depth < 0) tone = depth < -8 * curve ? 6 : 1 + grain(x, y) * 2
      if (depth === 0) tone = 7
      if (depth > 8 && depth < 12) tone -= 2
      dot(ctx, x, y, clay, edge ? 0 : tone)
    }
  }
  stalk(
    ctx,
    [
      [40, 44],
      [41, 34],
      [38, 23],
      [40, 13],
    ],
    2,
  )
  leaf(ctx, [40, 32], [7, 20], 8, 6)
  leaf(ctx, [39, 28], [71, 12], 8, -6, 1)
  leaf(ctx, [39, 22], [28, 5], 5, 2)
  leaf(ctx, [40, 18], [49, 5], 4, -1, 1)
}

/** Draw only the illustration. Packet wording and paper belong to the DOM. */
export function drawPacketArt(ctx: Canvas, kind: Crop | 'start') {
  ctx.save()
  if (kind === 'radish') bunch(ctx)
  else if (kind === 'tomato') vine(ctx)
  else if (kind === 'zinnia') {
    for (const [x, y] of [
      [41, 14],
      [18, 28],
      [64, 31],
      [37, 44],
    ]) {
      stalk(ctx, [
        [40, 75],
        [x, 53],
        [x, y],
      ])
      leaf(ctx, [x, 54], [x + 14, 42], 5, 1, 1)
      leaf(ctx, [x, 54], [x - 16, 41], 6, -2)
    }
    leaf(ctx, [39, 65], [10, 54], 6, -4, 1)
    leaf(ctx, [40, 69], [73, 53], 7, -2)
    packetBloom(ctx, 41, 14, 'coral')
    packetBloom(ctx, 18, 28, 'pink')
    packetBloom(ctx, 64, 31, 'gold')
    packetBloom(ctx, 37, 44, 'coral')
  } else start(ctx)
  ctx.restore()
}
