import { clusterCounts } from '../core/trusses.ts'
import {
  developmentalStage,
  isTomato,
  isZinnia,
  stageName,
  zinniaColor,
  zinniaStatus,
  type Placed,
  type ScoutReading,
} from '../core/index.ts'
import { zinniaHead, zinniaPlate } from '../art/zinnia.ts'
import './wholePlant.css'

// Small botanical plates for the lens. Paint at yard-pixel resolution, then
// group contiguous strokes so even a dense set of leaflets uses one SVG.
const W = 132,
  H = 106,
  C = W / 2
const dark = '#244432',
  stem = '#5e8b37',
  lime = '#bdd65f'
const greens = [
  ['#193f36', '#326044', '#4c8345', '#73a54b', '#aebf4f'],
  ['#26482f', '#497233', '#75a937', '#aacc4c', '#dce573'],
  ['#234535', '#416a31', '#639433', '#8bb640', '#bfd858'],
  ['#71472a', '#967039', '#b99449', '#d7b357', '#ffe49a'],
]
const red = ['#6a2b29', '#b43224', '#e54327', '#ff7541', '#ffd18b']
const scarlet = ['#77213f', '#af2043', '#e53045', '#ff6b67', '#ffd3a7']

type IndoorPortrait = { leggy: boolean; bound: boolean; largerPot?: boolean; dim?: boolean }
function illustration(scout?: ScoutReading, indoor?: IndoorPortrait) {
  const pixels: string[] = []
  function dot(x: number, y: number, color: string) {
    x = Math.round(x)
    y = Math.round(y)
    if (x >= 0 && x < W && y >= 0 && y < H) pixels[y * W + x] = color
  }
  function line(x: number, y: number, toX: number, toY: number, color: string) {
    const size = Math.max(1, Math.ceil(Math.max(Math.abs(toX - x), Math.abs(toY - y))))
    for (let i = 0; i <= size; i++) dot(x + ((toX - x) * i) / size, y + ((toY - y) * i) / size, color)
  }
  function oval(x: number, y: number, rx: number, ry: number, color: string) {
    for (let j = -Math.floor(ry); j <= ry; j++) {
      const half = Math.round(rx * Math.sqrt(1 - (j * j) / (ry * ry)))
      line(x - half, y + j, x + half, y + j, color)
    }
  }
  function twig(x: number, y: number, a: number, b: number, wood = false) {
    line(x + 1, y, a + 1, b, wood ? '#734c34' : dark)
    line(x, y, a, b, wood ? '#bf8732' : stem)
    line(x - 1, y, a - 1, b, wood ? '#ecd184' : lime)
  }

  // The tray shares the lens's roots and shoots. Frame the cutaway in a
  // terracotta pot so the indoor start still belongs on the windowsill.
  function pot(ground: number) {
    const foot = Math.min(H - 3, ground + 31)
    const extra = indoor?.largerPot ? 9 : 0
    if (indoor?.dim) {
      for (let y = 0; y < ground; y++) line(0, y, W - 1, y, y % 8 === 0 ? '#816250' : '#a38365')
    }
    const wood = ['#80422c', '#fff1b3', '#f6b968', '#d17b43', '#884833']
    for (const [i, tint] of wood.entries()) {
      for (const x of [5, 122]) line(x + i, 0, x + i, ground, tint)
      line(0, 27 + i, W - 1, 27 + i, tint)
    }
    for (let y = ground - 2; y < H; y++)
      line(0, y, W - 1, y, wood[y - ground + 2] ?? (y < foot + 2 ? '#efab65' : '#cd7345'))
    oval(C, foot, 48 + extra, 2, '#8b4732')
    for (let y = ground - 2; y <= foot; y++) {
      const depth = y - ground
      const width = extra + (depth < 6 ? 50 : 47 - Math.floor(depth / 4))
      line(C - width, y, C + width, y, '#6c362d')
      if (y === ground - 2 || y === foot) continue
      line(C - width + 2, y, C + width - 2, y, depth < 6 ? '#f89d56' : '#bb572e')
      line(C - width + 2, y, C - width + 4, y, depth < 6 ? '#ffe8a2' : '#ef874b')
      if (depth < 0 || y >= foot - 2) continue
      const soil = Math.min(42 + extra, width - 6)
      line(C - soil, y, C + soil, y, depth < 4 ? '#a96037' : depth < 13 ? '#84462e' : '#653229')
      for (let i = 0; i < 4; i++) {
        const x = C - soil + 1 + ((y * y * 3 + i * 19) % (2 * soil - 3))
        line(x, y, x + 1, y, i === 0 ? '#d68746' : '#4d2b28')
      }
    }
  }

  function backdrop(ground: number) {
    for (let y = 0; y < ground; y++) {
      const sky = ['#86cfc7', '#a0dfd0', '#b9ecd1', '#d5f3cb', '#ecf3ba']
      line(0, y, W - 1, y, sky[Math.floor((y / ground) * sky.length)])
    }
    oval(21, 15, 12, 12, '#bde8ca')
    oval(21, 15, 9, 9, '#fff8ca')
    oval(21, 15, 7, 7, '#ffe783')
    for (const [x, y] of [
      [7, 22],
      [112, 14],
      [127, 34],
    ]) {
      oval(x, y, 17, 2, '#e1f4d8')
      oval(x + 4, y - 2, 6, 4, '#e1f4d8')
      line(x - 12, y - 1, x + 9, y - 1, '#fffcdd')
    }
    for (let x = 0; x < W; x += 7) {
      const h = 12 + Math.round(4 * Math.sin(x / 12))
      oval(x, ground - 4, 12, h, '#9cc79e')
      oval(x + 9, ground - 2, 9, 4 + (x % 6), '#80af7c')
    }
    if (indoor) return pot(ground)
    for (let x = 0; x < W; x++) {
      const top = ground + ((x * 17) % 11 < 3 ? -1 : 0)
      for (let y = top; y < H; y++) {
        const d = y - ground
        const color =
          d < 1
            ? '#53352b'
            : d < 3
              ? '#d68943'
              : d < 7
                ? '#ae6036'
                : d < 15 + 2 * Math.cos(x / 5)
                  ? '#87472f'
                  : '#67362c'
        dot(x, y, color)
      }
      if (x % 9 === 0) line(x, ground - 1, x + 1, ground - 3 - (x % 4), '#5d8b4a')
    }
    for (let i = 0; i < 117; i++) {
      const x = (i * 73) % W,
        y = ground + 2 + ((i * i * 19 + i) % (H - ground - 3))
      line(x, y, x + (i % 3), y, i % 4 === 0 ? '#dd9650' : i % 4 === 1 ? '#a95e3a' : '#542f27')
    }
    oval(C, ground, 26, 2, '#512c2b')
  }

  // Trace the blade in local coordinates. Scalloped lobes on radish,
  // shorter teeth on each tomato leaflet, veins meeting the midrib.
  function blade(
    x: number,
    y: number,
    tx: number,
    ty: number,
    r: number,
    palette: number,
    lobed = false,
    curled = false,
  ) {
    const [edge, shadow, body, light, vein] = greens[palette]
    const length = Math.hypot(tx - x, ty - y),
      dx = (tx - x) / length,
      dy = (ty - y) / length
    const side = dx < 0 ? -1 : 1
    for (let j = Math.floor(Math.min(y, ty) - r - 1); j <= Math.ceil(Math.max(y, ty) + r + 1); j++)
      for (let i = Math.floor(Math.min(x, tx) - r - 1); i <= Math.ceil(Math.max(x, tx) + r + 1); i++) {
        const t = ((i - x) * dx + (j - y) * dy) / length
        if (t <= 0 || t >= 1) continue
        const h = ((j - y) * dx - (i - x) * dy) * side
        const size = lobed
          ? Math.sin(t * Math.PI) ** 0.52 *
            (0.52 + 0.6 * t) *
            (t < 0.56 ? 0.65 + 0.35 * Math.cos(26 * t) : 1)
          : Math.sin(t * Math.PI) ** 0.74 * (0.84 + 0.16 * Math.sin(28 * t))
        const margin = size * r - Math.abs(h)
        if (margin < 0) continue
        if (curled && h < 0 && margin < 4) {
          dot(i, j, margin < 1 ? edge : margin < 3 ? '#f8df71' : shadow)
          continue
        }
        const rib = Math.abs(h) < 0.53 && t < 0.89
        const branch =
          Math.abs(h) > 1 && t < 0.81 && Math.abs(Math.sin((length * t - Math.abs(h)) * 0.63)) < 0.22
        dot(
          i,
          j,
          margin < 1 ? edge : rib ? vein : branch ? body : h > 0 ? shadow : margin < 2 ? body : light,
        )
      }
  }

  function study(x: number, y: number, sign: string) {
    if (sign === 'spots') {
      for (const [a, b, r] of [
        [0, 0, 4],
        [-6, 1, 2],
        [6, -2, 2],
      ]) {
        oval(x + a, y + b, r, r, '#f7c443')
        oval(x + a, y + b, r - 1, r - 1, '#5f3024')
        if (r > 2) {
          oval(x + a, y + b, 2, 2, '#ac693a')
          oval(x + a, y + b, 1, 1, '#67332d')
        }
      }
    } else if (sign === 'clusters') {
      const spots = [
        [1, -2],
        [-4, 0],
        [5, 2],
        [0, 3],
      ]
      for (const [a, b] of spots.slice(0, scout?.aphids ?? spots.length)) {
        oval(x + a, y + b, 2, 2, '#24372b')
        oval(x + a, y + b, 1, 1, scout ? '#daedaf' : '#c4c334')
        dot(x + a - 1, y + b, '#fffac0')
        dot(x + a - 2, y + b + 2, dark)
        dot(x + a + 2, y + b + 2, dark)
      }
    }
  }
  // The plant view marks the leaf to look at. The larger leaf under the
  // lens shows every insect in the reading, including any additional adults.
  function beetle(x: number, y: number) {
    if (scout?.larvae) {
      line(x - 5, y + 6, x + 3, y + 8, '#282335')
      for (const d of [-3, 0, 2]) dot(x + d, y + 7, '#ff9c42')
    }
    if (!scout?.beetles) return
    const ink = '#282335'
    oval(x, y, 4, 4, ink)
    oval(x - 4, y, 2, 2, ink)
    oval(x, y, 3, 3, '#f1462b')
    line(x - 3, y, x + 3, y, ink)
    for (const d of [-1, 1]) {
      dot(x - 4, y + d, '#fff8c9')
      dot(x - 1, y + d, ink)
      dot(x + 1, y + 2 * d, ink)
    }
    dot(x - 1, y - 2, '#ffb660')
  }
  function blossom(x: number, y: number, white: boolean) {
    const n = white ? 4 : 5
    for (let i = 0; i < n; i++) {
      const angle = (2 * Math.PI * i) / n + (white ? 0.45 : 1)
      const a = Math.round(3 * Math.cos(angle)),
        b = Math.round(3 * Math.sin(angle))
      oval(x + a, y + b, 3, 3, white ? '#8b6e8e' : '#a85427')
    }
    for (let i = 0; i < n; i++) {
      const angle = (2 * Math.PI * i) / n + (white ? 0.45 : 1)
      const a = Math.round(3 * Math.cos(angle)),
        b = Math.round(3 * Math.sin(angle))
      oval(x + a, y + b, 2, 2, white ? '#fffde6' : '#ffdd37')
      line(x + a, y + b, x, y, white ? '#dfb7e6' : '#ff9e21')
    }
    oval(x, y, 2, 2, '#b46822')
    oval(x, y, 1, 1, '#ffcf36')
    dot(x - 1, y - 1, '#fff9d7')
  }
  function fruit(x: number, y: number, rx: number, ry: number, color: string[], tomato = false) {
    const [edge, shade, body, glow, shine] = color
    oval(x, y, rx, ry, edge)
    oval(x, y, rx - 1, ry - 1, shade)
    oval(x - 1, y - 1, Math.max(1, rx - 2), Math.max(1, ry - 2), body)
    oval(x - rx / 3, y - ry / 3, Math.max(1, rx / 2), Math.max(1, ry / 2), glow)
    line(x - rx / 2, y - ry / 3, x - rx / 2 + 1, y - ry / 3 - 1, shine)
    if (tomato) {
      for (const d of [-1, 1]) {
        line(x, y - ry, x + 4 * d, y - ry + 2, dark)
        line(x, y - ry, x + 3 * d, y - ry - 2, dark)
      }
      line(x, y - ry, x - 1, y - ry + 3, stem)
      dot(x, y - ry, lime)
    }
  }

  function roots(ground: number, tomato: boolean, small: boolean) {
    const shadow = '#a56943',
      pale = '#edd19a'
    const len = small ? 11 : 22
    line(C, ground, C - 1, ground + len, pale)
    for (const dir of [-1, 1])
      for (let strand = 0; strand < (small ? 2 : tomato ? 5 : 3); strand++) {
        const x = C + dir * (small ? 5 + strand * 3 : (tomato ? 32 : 19) - strand * 4)
        const y = ground + (small ? 6 + strand * 5 : 8 + strand * 4)
        const mid = C + 0.54 * (x - C)
        line(C, ground + strand * 2, mid, y - 2, pale)
        line(mid, y - 2, x, y, pale)
        line(x, y, x + dir * 4, y + 3, shadow)
        line(mid, y - 2, mid + dir * 2, y + 4, '#d39458')
        dot(mid + dir * 2, y + 5, shadow)
      }
    if (indoor?.bound) {
      const reach = indoor.largerPot ? 43 : 34
      for (const dir of [-1, 1]) {
        const edge = C + dir * reach
        line(C + dir * 25, ground + 6, edge + dir * 3, ground + 10, pale)
        line(edge + dir * 3, ground + 10, edge, ground + 20, pale)
        for (let i = 0; i < 3; i++) {
          const y = ground + 14 + i * 3
          line(edge, y, C - dir * (reach - 5), y + 3, pale)
        }
      }
    }
  }

  function seedStalk(phase: Placed['seedStage'], ground: number) {
    const dry = phase === 'dry-pods',
      buds = phase === 'bolting'
    const pods = dry || phase === 'green-pods'
    const tip = buds ? 22 : 9
    twig(C, ground, 62, 42, dry)
    twig(62, 42, 68, tip, dry)
    blade(63, 46, 47, 35, 5, dry ? 3 : 1)
    blade(65, 31, 77, 25, 4, dry ? 3 : 1)
    const arms = [
      [68, tip],
      [45, tip + 10],
      [92, tip + 12],
    ]
    for (const [i, [x, y]] of arms.entries()) {
      if (i) twig(63, 43, x, y + 10, dry)
      twig(x, y + 10, x, y, dry)
      if (pods) {
        for (const dir of [-1, 1]) {
          const a = x + dir * 12,
            b = y + dir * 3
          twig(x, y + 11, a, b, dry)
          blade(x, y + 11, a, b, 3, dry ? 3 : 1)
          for (const t of [0.28, 0.48, 0.68])
            dot(x + dir * t * 12, y + 11 + (b - y - 11) * t, dry ? '#6e4129' : dark)
          line(a, b, a + dir * 3, b - 3, dry ? '#764624' : stem)
        }
      } else {
        twig(x, y + 5, x + 6, y - 2)
        oval(x + 6, y - 2, 2, 3, dark)
        oval(x + 6, y - 3, 1, 2, '#d6db80')
        if (!buds) {
          blossom(x - 4, y + 6, true)
          blossom(x, y - 1, true)
        } else {
          oval(x, y, 3, 4, dark)
          oval(x, y - 1, 2, 3, lime)
        }
      }
    }
  }

  // A hand can lift a plant out of the soil or free just its ripe truss.
  // Split the pixel layers where they meet so the backdrop stays still.
  let fixed = ''
  function split() {
    fixed = paths(H)
    pixels.length = 0
  }
  function draw(p: Placed, sign: string, moving?: 'plant' | 'cluster') {
    const stage = developmentalStage(p)
    const tomato = isTomato(p),
      seed = p.stage === 'sown'
    const wilt = !!(p.wetStress || p.stressed)
    const young = stage === 'sprout' || stage === 'true-leaves' || stage === 'transplant'
    const ground = seed ? 62 : young ? 68 : isZinnia(p) ? 82 : tomato ? 78 : p.seedStage ? 74 : 65
    backdrop(ground)
    if (moving === 'plant') split()
    if (seed) {
      // The soil mound stays the same until a shoot actually emerges.
      oval(C, ground - 1, 17, 5, '#623b2b')
      oval(C - 1, ground - 2, 15, 4, '#a96235')
      oval(C - 4, ground - 4, 10, 2, '#df964c')
      line(55, ground - 4, 61, ground - 5, '#ffe099')
      line(68, ground - 4, 70, ground - 3, '#7c432d')
      if (indoor) {
        oval(C, ground + 5, 4, 3, '#3f2623')
        oval(C, ground + 5, 3, 2, '#ffd989')
        if (stage === 'germinated') {
          line(C, ground + 7, C + 2, ground + 11, '#fff5b8')
          line(C + 2, ground + 11, C - 2, ground + 15, '#fff5b8')
        }
      }
      return
    }
    roots(ground, tomato || isZinnia(p), young)
    if (isZinnia(p) && stage !== 'sprout') {
      zinniaPlate({ dot, twig, oval, line }, p, ground, zinniaColor(p))
      return
    }
    if (stage === 'sprout') {
      const node = ground - (indoor?.leggy ? 34 : 15)
      twig(C, ground, C - 1, node)
      for (const dir of [-1, 1]) {
        const y = node + (wilt ? 5 : -7)
        const x = C + dir * 23
        blade(C - 1, node, x, y, tomato ? 5 : 8, dir < 0 ? 1 : 2, false, dir < 0 && scout?.curled)
        if (!tomato && !isZinnia(p)) {
          oval(x - dir * 6, y - 2, 4, 3, lime)
          oval(x - dir * 5, y + 3, 4, 3, stem)
        }
      }
      study(51, ground - (wilt ? 11 : 19), sign)
      beetle(80, ground - (wilt ? 11 : 19))
      return
    }
    if (!tomato) {
      const dry = p.seedStage === 'dry-pods'
      const bulb = stage === 'ready' ? (p.seedStage ? 12 : 16) : young ? 4 : 10
      const y = ground + Math.floor(bulb * 0.5)
      line(C, y + bulb - 1, C + 1, y + bulb + 5, '#efac82')
      line(C + 1, y + bulb + 5, C - 3, y + bulb + 11, '#f5d2a0')
      fruit(C, y, bulb, bulb, scarlet)
      line(C - 4, y + bulb - 2, C + 2, y + bulb - 2, '#ffe2bf')
      const base = y - bulb + 1
      if (p.seedStage) seedStalk(p.seedStage, base)
      const size = p.seedStage ? 0.63 : young ? 0.57 : 0.95
      for (const [i, [x, y]] of [
        [-18, -49],
        [32, -45],
        [-51, -29],
        [8, -54],
        [50, -25],
        [29, -16],
        [-39, -14],
      ].entries()) {
        if (young && i > 3) break
        const tx = C + x * size,
          ty = base + y * size * (wilt ? 0.52 : 1) + (wilt ? 7 : 0)
        const sx = C + (tx - C) * 0.27,
          sy = base + (ty - base) * 0.28 - (wilt ? 9 : 0)
        twig(C, base, sx, sy, dry)
        const observed = i === (young ? 2 : 6)
        blade(
          sx,
          sy,
          tx,
          ty,
          12 * size,
          dry && i % 3 !== 0 ? 3 : [0, 2, 1, 1, 2, 0, 1][i],
          true,
          observed && scout?.curled,
        )
        if (observed) study(sx + (tx - sx) * 0.64, sy + (ty - sy) * 0.64, sign)
        if (i === (young ? 1 : 4)) beetle(sx + (tx - sx) * 0.66, sy + (ty - sy) * 0.66)
      }
      return
    }

    const tall = !young && stage !== 'vegetative'
    const crown = indoor?.leggy ? (young ? 18 : 10) : young ? 33 : tall ? 12 : 23
    const crownX = young ? 67 : 64
    // A compact bush with pinnate leaves. Topping or taking a sucker
    // changes the outline and the later truss.
    twig(C + 1, ground, C - 1, ground - 20)
    twig(C, ground, C - 2, ground - 20)
    twig(C - 2, ground - 20, 69, crown + 17)
    twig(69, crown + 17, crownX, crown)
    function branch(
      x: number,
      y: number,
      dir: number,
      length: number,
      rise: number,
      color: number,
      inspect = false,
    ) {
      const endX = x + length * dir,
        endY = y - rise + (wilt ? 17 : 0)
      const midX = x + 0.53 * length * dir,
        midY = y - rise * 0.75 - (wilt ? 2 : 0)
      twig(x, y, midX, midY)
      twig(midX, midY, endX, endY)
      for (const t of [0.33, 0.66]) {
        const sx = x + length * dir * t,
          sy = y - rise * 0.75 * Math.min(1, 2 * t) + Math.max(0, 2 * t - 1) * (endY - midY)
        blade(sx, sy, sx + dir * 8, sy - (wilt ? 6 : 14), 5, color)
        blade(sx, sy, sx + dir * 8, sy + (wilt ? 14 : 10), 5, color)
      }
      blade(midX, midY, endX + dir * 6, endY + (wilt ? 6 : 0), 7, color)
      if (inspect) study((midX + endX) * 0.5 + dir * 4, (midY + endY) * 0.5 + (wilt ? 3 : 0), sign)
    }
    if (tall && p.lower) branch(C - 2, 56, -1, 48, 23, 0)
    if (tall && p.upper) branch(67, 41, 1, 42, 22, 0)
    if (!young) {
      branch(68, crown + 19, -1, 34, 11, 2)
      branch(67, crown + 14, 1, 27, 5, 1)
    }
    blade(crownX, crown + 8, crownX - 14, crown - 6 + (wilt ? 9 : 0), 6, 1)
    blade(crownX, crown + 7, crownX + 14, crown - 6 + (wilt ? 9 : 0), 6, 2)
    branch(C - 1, ground - 19, 1, young ? 27 : 47, 11, 2)
    if (tall) {
      branch(C - 2, 51, -1, 49, 4, 0)
      branch(C - 2, 43, 1, 48, 14, 2)
      branch(C - 1, ground - 11, 1, 35, wilt ? 15 : 5, 0)
    }
    branch(C - 2, ground - 13, -1, young ? 30 : 53, wilt ? 16 : 7, 1, true)
    if (young || !tall || stage === 'finished') return
    const counts = clusterCounts(p)
    for (const dir of moving === 'cluster' && !p.picks ? [1, -1] : [-1, 1]) {
      const n = counts[dir === 1 ? 1 : 0]
      if (!n || (dir === -1 && p.picks)) continue
      const x = C + dir * 20,
        y = dir === -1 ? 31 : 38
      if (moving === 'cluster' && dir === (p.picks ? 1 : -1)) {
        const cut = tomatoCut(p)
        twig(67, y + 5, cut.x, cut.y)
        split()
        twig(cut.x, cut.y, x, y)
      } else twig(67, y + 5, x, y)
      for (const i of n === 1 ? [0] : n === 2 ? [1, -1] : [1, -1, 0]) {
        const a = x + dir * i * 11,
          b = y + (i === 0 ? 16 : 7 + i * 3)
        twig(x, y, a, b)
        if (stage === 'flowering') {
          blossom(a, b + 3, false)
        } else {
          const ripe = stage === 'ready' && (dir === -1 || p.picks)
          const blushing = stage === 'ripening' && (dir === -1 || p.picks)
          const palette = ripe
            ? red
            : blushing
              ? ['#96392d', '#d35c17', '#f98920', '#ffb632', '#ffe59d']
              : greens[1]
          const size = stage === 'fruit-set' ? 3 : stage === 'filling' ? 5 : 7
          fruit(a, b + size + 1, size, size + 2, palette, true)
        }
      }
    }
  }

  function paths(height: number) {
    const strokes = new Map<string, string[]>()
    for (let y = 0; y < height; y++)
      for (let x = 0; x < W; ) {
        const color = pixels[y * W + x]
        let end = x + 1
        while (end < W && pixels[y * W + end] === color) end++
        if (color) {
          const commands = strokes.get(color) ?? []
          commands.push(`M${x} ${y}h${end - x}v1H${x}z`)
          strokes.set(color, commands)
        }
        x = end
      }
    return [...strokes]
      .map(([color, commands]) => `<path fill="${color}" d="${commands.join('')}"/>`)
      .join('')
  }
  function svg(description: string, height = H) {
    const drawing = fixed ? fixed + `<g data-lift>${paths(height)}</g>` : paths(height)
    return `<svg class="whole-plant" viewBox="0 0 ${W} ${height}" width="${W * 2}" height="${height * 2}" role="img" aria-label="${description}" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg">${drawing}</svg>`
  }
  return { draw, svg, dot, twig, line, oval }
}

export function trayPlant(p: Placed, conditions: IndoorPortrait) {
  const plate = illustration(undefined, conditions)
  plate.draw(p, 'clear')
  return plate.svg('Indoor Roma tomato in a cutaway pot, ' + stageName(p))
}

export function zinniaKey() {
  const plate = illustration()
  const stages = ['bud', 'open', 'faded', 'dry'] as const
  const height = 38
  for (let y = 0; y < height; y++)
    plate.line(0, y, W - 1, y, y < 14 ? '#a0dfd0' : y < 28 ? '#b9ecd1' : '#d5f3cb')
  stages.forEach((stage, i) => {
    const x = Math.floor(((i + 0.5) * W) / stages.length)
    plate.twig(x, 15, x, height)
    zinniaHead(plate, x, 15, { stage, tagged: stage === 'faded' }, 'coral')
  })
  const drawing = plate.svg(
    'Green bud, open coral bloom, fading petals with a blue seed ribbon and a brown dry head',
    height,
  )
  return `<figure class="z-key">${drawing}<figcaption>${stages.map((stage) => `<b>${stage}</b>`).join('')}</figcaption></figure>`
}

export function tomatoCut(p: Placed) {
  return p.picks ? { x: 77, y: 40 } : { x: 56, y: 33 }
}

export function wholePlant(
  p: Placed,
  sign: string,
  scout?: ScoutReading,
  moving?: 'plant' | 'cluster',
): string {
  const plate = illustration(scout)
  plate.draw(p, sign, moving)
  const description =
    p.stage === 'sown'
      ? 'Soil mound before emergence'
      : (isZinnia(p)
          ? 'Garden zinnia, ' + zinniaStatus(p)
          : isTomato(p)
            ? 'Roma tomato'
            : 'Cherry Belle radish') +
        ' with roots shown in a soil cutaway' +
        (p.stressed || p.wetStress ? ', drooping leaves' : '') +
        (scout?.curled ? ', curled leaf edge' : '') +
        (scout?.aphids ? ', aphids on the left' : '') +
        (scout?.larvae ? ', lady beetle larva' : '') +
        (scout?.beetles ? ', lady beetle on the right' : '')
  return plate.svg(description)
}
