import { drawPlant } from '../art/index.ts'
import { packetBloom } from '../art/zinnia.ts'

// Illustrations share one small logical pixel grid with the yard. Bilateral
// leaves and repeated brush stamps also work at thumbnail scale.
type Paint = CanvasRenderingContext2D
function leaf(ctx: Paint, x: number, y: number, rx: number, ry: number, direction: number) {
  for (let i = 0; i < rx; i++) {
    const h = Math.round(ry * Math.sin((Math.PI * i) / rx) ** 0.72)
    const top = y - Math.floor(i * 0.44)
    const left = x + direction * i
    ctx.fillStyle = '#32482e'
    ctx.fillRect(left, top - h, 1, 2 * h + 1)
    if (h < 2) continue
    ctx.fillStyle = '#689533'
    ctx.fillRect(left, top - h + 1, 1, 2 * h - 1)
    ctx.fillStyle = '#a8c944'
    ctx.fillRect(left, top - h + 1, 1, h - 1)
    ctx.fillStyle = '#e2df77'
    ctx.fillRect(left, top, 1, 1)
    if (i % 6 < 2 && h > 4) {
      ctx.fillStyle = '#65902c'
      ctx.fillRect(left, top - h + 1, 1, h - 3)
    }
  }
}

function aphid(ctx: Paint, x: number, y: number) {
  ctx.fillStyle = '#2b362c'
  for (const d of [-1, 1]) {
    for (const j of [-1, 1, 3]) {
      ctx.fillRect(x + (d < 0 ? -4 : 2), y + j, 3, 1)
      ctx.fillRect(x + d * 4, y + j + (j === -1 ? -1 : 1), 1, 1)
    }
    ctx.fillRect(x + d * 2, y - 4, 1, 2)
    ctx.fillRect(x + d * 2, y + 4, 1, 3)
  }
  ctx.fillRect(x - 2, y - 2, 5, 7)
  ctx.fillRect(x - 3, y + 1, 7, 3)
  ctx.fillStyle = '#d2e364'
  ctx.fillRect(x - 1, y - 1, 3, 5)
  ctx.fillRect(x - 2, y + 2, 5, 1)
  ctx.fillStyle = '#ffffcc'
  ctx.fillRect(x - 1, y, 1, 2)
  ctx.fillStyle = '#6d8926'
  ctx.fillRect(x + 1, y + 1, 1, 3)
}

// A few small silhouettes distinguish the packet types at phone scale.
function packetCrop(c: Paint, id: string) {
  const edge = '#34472c'
  const dot = (x: number, y: number, w: number, h: number, color: string) => {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  const oval = (x: number, y: number, w: number, h: number, color: string) => {
    for (let row = -h; row <= h; row++) {
      const r = Math.round(w * Math.sqrt(1 - (row / h) ** 2))
      dot(x - r, y + row, r * 2 + 1, 1, color)
    }
  }
  const pod = (x: number, y: number, w: number, h: number, color: string) => {
    oval(x, y, w, h, edge)
    oval(x, y, w - 1, h - 1, color)
  }
  if (id === 'plant.ambrosia' || id === 'plant.strawberry-popcorn') {
    const red = id === 'plant.strawberry-popcorn'
    pod(24, 23, red ? 13 : 10, red ? 14 : 18, red ? '#712630' : '#bb7320')
    for (let j = 0; j < (red ? 6 : 8); j++) {
      const n = red ? Math.min(5, 3 + j) : Math.min(4, 2 + j)
      for (let i = 0; i < n; i++)
        dot(
          25 - n * 2 + i * 4,
          (red ? 12 : 7) + 4 * j,
          3,
          3,
          red ? (i < 3 ? '#e15e49' : '#ab3334') : (i + j) % 3 ? '#ffcf46' : '#fff2ae',
        )
    }
    for (const d of [-1, 1])
      for (let i = 0; i <= 20; i++) {
        const span = Math.round(7 * Math.sin((i / 20) * Math.PI))
        dot(24 + d * i, 41 - i - span, 1, 2 * span + 1, edge)
        if (span > 1) dot(24 + d * i, 42 - i - span, 1, 2 * span - 1, d < 0 ? '#91af39' : '#618634')
      }
  } else if (id === 'plant.black-beauty' || id === 'plant.waltham-butternut') {
    const tan = id === 'plant.waltham-butternut'
    const skin = tan ? '#d89246' : '#366345'
    const shine = tan ? '#f8c676' : '#64914d'
    dot(21, 4, 6, 9, edge)
    pod(24, 24, 9, 16, skin)
    pod(24, 32, tan ? 14 : 10, 10, skin)
    oval(24, 22, 8, 12, skin)
    oval(21, 20, 4, 10, shine)
    oval(tan ? 18 : 21, 31, tan ? 6 : 4, 7, shine)
    dot(19, 14, 2, 13, tan ? '#ffe9a5' : '#acc959')
  } else if (id === 'plant.sun-gold') {
    dot(22, 3, 3, 28, edge)
    for (const [x, y] of [
      [14, 16],
      [32, 18],
      [22, 33],
    ]) {
      pod(x, y, 10, 10, '#d96322')
      oval(x - 1, y - 1, 8, 8, '#ffa62c')
      dot(x - 5, y - 5, 4, 3, '#fff5af')
      dot(x - 5, y - 10, 12, 3, '#557936')
      dot(x - 1, y - 12, 3, 7, '#42672d')
    }
  } else if (
    [
      'plant.toy-choy',
      'plant.rosette-tatsoi',
      'plant.buttercrunch',
      'plant.red-sails',
      'plant.parris-island-cos',
      'plant.great-lakes-118',
    ].includes(id)
  ) {
    const red = id === 'plant.red-sails'
    const round = id === 'plant.great-lakes-118' || id === 'plant.buttercrunch'
    const bok = id === 'plant.toy-choy'
    const flat = id === 'plant.rosette-tatsoi'
    const dark = bok || flat
    for (const i of [0, -1, 1, -2, 2]) {
      const x = 24 + (flat ? 8 : 6) * i,
        y = (flat ? 15 : 17) + Math.abs(i) * (round ? 4 : 5)
      const w = round ? 10 : flat ? 7 : 8,
        h = i === 0 ? 12 : 10
      pod(x, y, w, h, red ? '#963e46' : dark ? '#3b7150' : '#79a638')
      oval(x - 1, y + 2, w - 3, h - 4, red ? '#b76a4a' : dark ? '#6f9942' : '#a7ce45')
      for (let r = 0; r < 40 - y; r++)
        dot(
          Math.round(x + ((24 - x) * r) / (40 - y)) - (bok ? 2 : 1),
          y + r,
          bok ? 5 : 2,
          1,
          bok ? '#fff9d9' : '#cee56d',
        )
    }
    if (round) {
      pod(24, 26, 13, 14, id === 'plant.buttercrunch' ? '#d6de6d' : '#a3c955')
      oval(26, 22, 8, 8, '#e5ee96')
      oval(20, 29, 7, 7, '#a8cb4d')
    }
  } else return false
  return true
}

export function specimen(canvas: HTMLCanvasElement, id: string) {
  const c = canvas.getContext('2d')!
  c.clearRect(0, 0, 48, 48)
  if (packetCrop(c, id)) return
  if (id === 'weed.common-chickweed' || id === 'volunteer') {
    c.fillStyle = '#466130'
    c.fillRect(23, 9, 2, 37)
    for (let y = 18; y < 40; y += 2) c.fillRect(25, y, 2, 1)
    for (const d of [-1, 1]) {
      leaf(c, 24, 36, 19, 7, d)
      leaf(c, 24, 20, 13, 5, d)
    }
    for (let i = 0; i < 10; i++) {
      const a = (2 * Math.PI * i) / 10
      c.fillStyle = '#b99044'
      c.fillRect(22 + Math.round(5 * Math.cos(a)), 7 + Math.round(5 * Math.sin(a)), 4, 4)
      c.fillStyle = '#ffffee'
      c.fillRect(22 + Math.round(4 * Math.cos(a)), 7 + Math.round(4 * Math.sin(a)), 4, 4)
    }
    c.fillStyle = '#edb431'
    c.fillRect(22, 7, 4, 4)
  } else if (id === 'clusters' || id === 'pest.aphids') {
    leaf(c, 2, 35, 44, 13, 1)
    aphid(c, 14, 28)
    aphid(c, 27, 19)
    aphid(c, 31, 32)
    aphid(c, 21, 13)
  } else if (id === 'pest.tomato-hornworm') {
    leaf(c, 3, 37, 41, 11, 1)
    // The dark tail horn and pale chevrons distinguish this caterpillar.
    for (let i = 0; i < 7; i++) {
      c.fillStyle = '#263a2b'
      c.fillRect(35 + i, 18 - i, 3, 3)
    }
    for (let i = 8; i >= 0; i--) {
      const x = i * 4 + 4,
        y = 20 - Math.floor(i / 2)
      c.fillStyle = '#2a4c23'
      c.fillRect(x, y, 6, 10)
      c.fillStyle = i ? '#81b642' : '#578227'
      c.fillRect(x + 1, y + 1, 5, 7)
      c.fillStyle = i ? '#fffbb5' : '#1c3421'
      c.fillRect(x + 1, y + 3, 1, 2)
      if (i) {
        c.fillRect(x + 2, y + 5, 1, 2)
        c.fillRect(x + 3, y + 3, 1, 2)
      }
    }
  } else if (id === 'disease.powdery-mildew') {
    leaf(c, 2, 35, 44, 13, 1)
    for (const [x, y, d] of [
      [13, 30, 4],
      [23, 23, 6],
      [28, 25, 4],
      [36, 19, 4],
      [20, 34, 2],
    ]) {
      for (let i = -d; i <= d; i++)
        for (let j = -d; j <= d; j++) {
          if (i * i + j * j > d * d || (i * 5 + j * 3) % 7 === 0) continue
          c.fillStyle = (i + j) % 3 ? '#fffde4' : '#d4d4c3'
          c.fillRect(x + i, y + j, 1, 1)
        }
    }
  } else if (id === 'plant.sweet-basil') {
    c.fillStyle = '#647e31'
    c.fillRect(23, 12, 3, 35)
    for (const d of [-1, 1]) {
      leaf(c, 24, 38, 22, 9, d)
      leaf(c, 24, 24, 17, 8, d)
      leaf(c, 24, 14, 10, 5, d)
    }
  } else if (id === 'spots' || id === 'disease.early-blight') {
    leaf(c, 2, 35, 44, 13, 1)
    for (const [x, y, r] of [
      [18, 24, 9],
      [34, 21, 4],
      [30, 32, 3],
    ]) {
      for (let i = -r; i <= r; i++)
        for (let j = -r; j <= r; j++) {
          const span = Math.round(Math.hypot(i, j))
          if (span > r) continue
          c.fillStyle = span >= r - 1 ? '#efcd42' : span % 3 === 0 ? '#492b21' : '#916234'
          c.fillRect(x + i, y + j, 1, 1)
        }
    }
  } else if (id === 'plant.garden-zinnia') {
    c.fillStyle = '#375739'
    c.fillRect(23, 17, 3, 30)
    for (const d of [-1, 1]) leaf(c, 24, 42, 20, 6, d)
    packetBloom(c, 24, 18, 'pink')
  } else if (id === 'plant.cherry-belle' || id === 'plant.italian-roma-bush') {
    const tomato = id === 'plant.italian-roma-bush'
    c.save()
    if (!tomato) c.scale(2, 2)
    drawPlant(c, tomato ? 24 : 12, tomato ? 38 : 21, tomato ? 'tomato' : 'radish', 'ready')
    c.restore()
  } else if (id === 'seed') {
    c.save()
    c.scale(3, 3)
    drawPlant(c, 8, 10, 'radish', 'sown')
    c.restore()
  } else leaf(c, 2, 35, 44, 13, 1)
}
