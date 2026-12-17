import type { FlowerHead, Placed, ZinniaColor as Tone } from '../core/types.ts'
import { stamp } from './pixels.ts'

type Dot = (x: number, y: number, color: string) => void
type Canvas = CanvasRenderingContext2D
const petals = {
  coral: ['#671b39', '#a8243b', '#df3832', '#f56038', '#ff9763', '#ffdd86'],
  pink: ['#66194d', '#9c205b', '#cd2b70', '#f25489', '#ff8ba2', '#ffd3ad'],
  gold: ['#7d361f', '#b9521a', '#e98115', '#ffb721', '#ffdf54', '#fff9a0'],
}
const ink = '#263f32',
  gold = '#ffe170'

// The ray tips are broader than the base of each petal. Two overlapping
// whorls and a ring of starry disk florets distinguish zinnias at lens size.
export function zinniaBloom(dot: Dot, cx: number, cy: number, color: Tone, phase = 0) {
  const palette = petals[color]
  for (const size of [13, 9]) {
    const rays = size === 13 ? 12 : 9
    for (let y = -size; y <= size; y++)
      for (let x = -size; x <= size; x++) {
        const r = Math.hypot(x, y * 1.15)
        const theta = Math.atan2(y * 1.15, x) + phase
        const across = Math.abs(Math.sin(theta * rays * 0.5))
        const rim = size - 1.9 * across ** 4
        if (r > rim) continue
        const light = x + y < 0 ? 1 : 0
        const ridge = across < 0.25 ? 1 : 0
        const level =
          r > rim - 1.2
            ? 0
            : across > 0.93 || r < 4
              ? 1
              : r > rim - 2.4
                ? 4 + light
                : r < size * 0.65
                  ? 1 + light + ridge
                  : 2 + light + ridge
        dot(cx + x, cy + y, palette[level])
      }
  }
  for (let y = -4; y <= 4; y++)
    for (let x = -4; x <= 4; x++) {
      const r = Math.hypot(x, y * 1.15)
      if (r <= 4) dot(cx + x, cy + y, r < 1.6 ? '#8c4721' : r < 3 ? '#b75e20' : '#672838')
    }
  for (let i = 0; i < 8; i++) {
    const a = (Math.PI * i) / 4 + phase
    const x = cx + Math.round(Math.cos(a) * 3.5),
      y = cy + Math.round(Math.sin(a) * 3)
    dot(x - 1, y, '#ffa926')
    dot(x, y, gold)
    dot(x, y - 1, '#fffacb')
  }
  dot(cx - 1, cy - 1, '#f8bd2f')
}

export function packetBloom(ctx: Canvas, x: number, y: number, color: Tone) {
  zinniaBloom(
    (a, b, c) => {
      ctx.fillStyle = c
      ctx.fillRect(a, b, 1, 1)
    },
    x,
    y,
    color,
    x * 0.1,
  )
}

// One point for each branch. The art and the button targets share these
// anchors, even after a spent head gives way to a new bud with its own id.
export const headPoints = [
  [34, 21],
  [71, 15],
  [108, 25],
  [17, 50],
  [56, 49],
  [95, 53],
] as const
type Brush = {
  dot: Dot
  twig: (x: number, y: number, a: number, b: number) => void
  oval: (x: number, y: number, r: number, h: number, color: string) => void
  line: (x: number, y: number, a: number, b: number, color: string) => void
}

export function zinniaHead(
  brush: Brush,
  x: number,
  y: number,
  head: Pick<FlowerHead, 'stage' | 'tagged' | 'bagged'>,
  color: Tone,
) {
  const { dot, oval, line } = brush
  const palette = petals[color]
  if (head.stage === 'removed') {
    line(x - 1, y + 7, x + 1, y + 5, '#f9e392')
    return
  }
  if (head.stage === 'open') zinniaBloom(dot, x, y, color, x * 0.14)
  else if (head.stage === 'bud') {
    oval(x, y, 6, 8, ink)
    oval(x, y, 5, 7, '#589137')
    oval(x - 1, y - 2, 4, 5, '#b1cd4d')
    for (let i = -3; i <= 3; i++) {
      const top = y - 9 + Math.round(i * i * 0.3)
      line(x + i, top, x + i, y - 3, palette[i % 2 ? 2 : 4])
      dot(x + i, top, palette[0])
    }
    for (let i = -4; i <= 4; i += 2)
      line(
        x + i,
        y - 4 + Math.abs(i) / 2,
        x + Math.round(i * 0.5),
        y + 5,
        i === -2 ? '#dded76' : '#3f713b',
      )
  } else {
    const dry = head.stage === 'dry'
    if (!dry)
      for (let i = -3; i <= 3; i++) {
        const tx = x + i * 3,
          ty = y + 13 - Math.abs(i) * 2
        for (let j = -2; j <= 2; j++)
          line(
            x + i * 2,
            y + j / 2,
            tx + j,
            ty - Math.abs(j),
            Math.abs(j) === 2 ? '#763e30' : j === 0 ? '#ffb977' : palette[2],
          )
      }
    const top = dry ? 8 : 5
    oval(x, y - 1, 7, top, '#583326')
    oval(x, y - 1, 6, top - 1, dry ? '#9c5835' : '#bd6630')
    for (let j = -top + 2; j < top - 1; j += 3) {
      const width = Math.abs(j) > top - 3 ? 2 : 5
      for (let i = -width; i <= width; i += 3) {
        const a = x + i + Math.abs(j % 2)
        line(a, y + j, a + 1, y + j - 2, dry ? '#f1c06d' : '#ffd260')
        dot(a + 1, y + j, '#6d4127')
      }
    }
    for (const side of [-1, 1]) {
      line(x + side, y + 7, x + side * 8, y + 1, dry ? '#875130' : '#57702e')
      line(x + side, y + 6, x + side * 8, y, dry ? '#f7cd79' : '#c4c049')
      if (dry) line(x + side * 2, y + 3, x + side * 10, y + 6, '#7e4c30')
    }
  }
  if (head.bagged) {
    // Open weave keeps the drying head visible underneath the drawstring bag.
    for (let j = -10; j <= 11; j++) {
      const w = j < -7 ? 11 - Math.abs(j + 7) : j > 6 ? 11 - (j - 6) : 11
      for (let i = -w; i <= w; i++) {
        if (Math.abs(i) === w || j === -10) dot(x + i, y + j, '#765034')
        else if ((i + j) % 5 === 0 || (i - j) % 5 === 0) dot(x + i, y + j, '#fff4d0')
      }
    }
    line(x - 6, y + 11, x + 6, y + 11, '#74422e')
    line(x - 6, y + 12, x + 6, y + 12, '#ffe490')
    line(x + 3, y + 11, x + 8, y + 16, '#74422e')
  }
  if (head.tagged) {
    const band = '#154466',
      light = '#73f6e6',
      knot = '#099fac'
    const base = y + (head.stage === 'open' || head.stage === 'faded' ? 13 : 9)
    for (const d of [-1, 1]) {
      const a = x + d * 5
      line(x, base, a, base + 7, band)
      line(x + d, base, a + d, base + 6, knot)
      line(x + d * 2, base, a + d * 2, base + 6, light)
      oval(a, base - 1, 4, 3, band)
      oval(a, base - 1, 3, 2, knot)
      line(a - 1, base - 2, a + 2, base - 2, light)
    }
    oval(x, base, 2, 2, band)
    oval(x, base, 1, 1, light)
  }
}

export function zinniaPlate(brush: Brush, p: Placed, ground: number, color: Tone) {
  const { twig, dot, line } = brush
  const wilting = !!(p.stressed || p.wetStress)
  function leaf(x: number, y: number, d: number, length: number, shade: boolean) {
    const fall = wilting ? 8 : -5
    for (let j = 0; j < length; j++) {
      const t = j / length,
        a = x + d * j,
        b = y + Math.round(t * fall - 4 * Math.sin(t * Math.PI))
      const h = Math.round(length * 0.28 * Math.sin(t * Math.PI) ** 0.85)
      for (let i = -h; i <= h; i++) {
        const vein = i === 0 || (i > 0 && i === Math.ceil(h * 0.5) && t > 0.3)
        const c =
          Math.abs(i) === h
            ? ink
            : vein
              ? shade
                ? '#99bc54'
                : '#d6ed79'
              : i < 0
                ? shade
                  ? '#559041'
                  : '#81b138'
                : shade
                  ? '#386137'
                  : '#4d8136'
        dot(a, b + i, c)
      }
    }
  }
  const heads = p.heads ?? []
  const leafy = !heads.length
  const tip = leafy ? ground - (p.progress < 24 ? 24 : 45) : ground - 27
  twig(66, ground, 66, tip)
  twig(65, ground, 65, tip)
  for (const d of [-1, 1]) {
    const length = leafy && p.progress < 24 ? 16 : 25
    leaf(66, ground - 7, d, length, d === 1)
    leaf(66, ground - 16, d, length - 4, d === -1)
    if (leafy) {
      leaf(66, tip, d, 12, false)
      if (p.progress >= 24) leaf(66, tip + 12, d, 22, d === 1)
    }
  }
  if (leafy) return
  for (const [i, head] of heads.entries()) {
    const [x, y] = headPoints[i]
    const elbow = ground - (i < 3 ? 24 : 6)
    const branch = x < 66 ? -1 : 1
    const node = y + (i < 3 ? 20 : 17)
    if (Math.abs(x - 66) > Math.abs(elbow - node)) {
      line(66, elbow + 1, x, node + 1, ink)
      line(66, elbow, x, node, '#5e8b37')
      line(66, elbow - 1, x, node - 1, '#bdd65f')
      if (i >= 3) leaf(Math.round((x + 66) / 2), Math.round((elbow + node) / 2), branch, 13, false)
    } else twig(66, elbow, x, node)
    twig(x, node, x, head.stage === 'removed' ? y + 6 : y)
    leaf(x, node, branch, 15, i % 2 === 0)
    leaf(x, node, -branch, 17, i % 2 !== 0)
    if (i < 3) leaf(x + branch * 2, y + 16, -branch, 11, true)
  }
  heads.forEach((head, i) => zinniaHead(brush, headPoints[i][0], headPoints[i][1], head, color))
}

export const miniPoints = [
  [-6, 20],
  [1, 26],
  [8, 20],
  [-8, 12],
  [-1, 16],
  [6, 12],
] as const
export function tinyZinnia(ctx: Canvas, x: number, y: number, p: Placed | undefined, color: Tone) {
  const [edge, shade, body, bright, shine] = petals[color]
  const pal = {
    '#': ink,
    t: '#345a39',
    g: '#609033',
    l: '#a5cc44',
    w: '#e3ee82',
    x: edge,
    a: shade,
    b: body,
    c: bright,
    d: shine,
    f: '#ffdc42',
    n: '#634330',
    s: '#c68c42',
    r: '#4be1dc',
    u: '#123858',
  }
  const draw = (art: string[], a: number, b: number) => stamp(ctx, pal, art, x + a, y - b)
  const young = !!p && p.progress < 24
  for (let j = young ? 8 : p && !p.heads ? 16 : 24; j > 0; j--) draw(['lg'], -1, j)
  for (const j of young ? [5, 1] : [10, 6, 2]) {
    draw(['##.....##', '#lg#.#gl#', '.tglglgt.', '...lg....'], -5, j + 3)
  }
  if (p && !p.heads?.length) {
    draw(['.###...##', '#wlg#.#lg#', '.tlg#lgt.', '....lg'], -5, young ? 10 : 17)
    return
  }
  for (const [i, [dx, dy]] of miniPoints.entries()) {
    const d = Math.sign(dx)
    const spread = Math.abs(dx)
    for (let j = 0; j <= spread; j++) draw(['gt'], j * d, dy - 4 - Math.round((spread - j) * 0.75))
    draw(['.lg', 'glt', 'tgl', 'glg'], dx - 1, dy - 1)
    if (p?.heads?.[i].stage !== 'removed') draw(['lg', 'gt', 'lg'], dx - 1, dy + 1)
  }
  for (const [i, [dx, dy]] of miniPoints.entries()) {
    const h = p?.heads?.[i],
      stage = h?.stage ?? 'open'
    if (stage === 'removed') continue
    const rows =
      stage === 'open'
        ? ['..xdx..', '.xdcax.', 'xcdfdcx', 'xdbfdax', '.xbcax.', '..xax..']
        : stage === 'bud'
          ? ['..xbx..', '..lgl..', '..glt..', '...g...']
          : stage === 'dry'
            ? ['...n...', '..nsn..', '.nsssn.', '..nsn..', '...n...']
            : ['..nsn..', '.nsssn.', 'xbsasbx', 'a..a..a']
    draw(rows, dx - 3, dy + 2)
    if (h?.bagged)
      draw(['.wwwww.', 'w.w.w.w', 'ww.w.ww', 'w.w.w.w', '.wwwww.', '..nnn..'], dx - 3, dy + 2)
    if (h?.tagged) draw(['ruurr', '.uru.', '.r.r.'], dx - 2, dy - 3)
  }
}
