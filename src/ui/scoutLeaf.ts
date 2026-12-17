import type { ScoutReading } from '../core/index.ts'

// One shoot under the lens. Pixel stamps always reflect the same count as
// the observation. A second look at the same leaf never reshuffles the insects.
const aphid = ['.#...#.', '..###..', '#.#w#.#', '.#wmm#.', '##wmv##', '.#mmv#.', '#.###.#', '..#.#..']
const larva = ['..#..#...#...', '..#######....', '###o##o##o###', '############.', '..#..#...#...']
const ladyBeetle = [
  '....#.....#....',
  '.....#####.....',
  '...##w###w##...',
  '.#############.',
  '..#ww#####ww#..',
  '...##ro#or##...',
  '..#owrr#rroo#..',
  '..#wr###r##r#..',
  '###or###r##r###',
  '.#orrro#rrrd#..',
  '..#rrrr#rrrd#..',
  '..#r##r#r##d#..',
  '.##r##r#r##d##.',
  '#..#rrd#rdd#..#',
  '....#dd#dd#....',
  '.....#####.....',
]
const colors: Record<string, string> = {
  '#': '#282335',
  w: '#fff8c9',
  m: '#daedaf',
  v: '#7bb4a0',
  r: '#ed3f24',
  o: '#ff9c42',
  d: '#a32938',
}

type Paint = CanvasRenderingContext2D
function insect(c: Paint, rows: string[], x: number, y: number, turns: number) {
  c.save()
  c.translate(x, y)
  c.rotate((turns * Math.PI) / 2)
  const left = -Math.floor(rows[0].length / 2)
  const top = -Math.floor(rows.length / 2)
  for (const [j, row] of rows.entries())
    for (let i = 0; i < row.length; i++) {
      const color = colors[row[i]]
      if (!color) continue
      c.fillStyle = color
      c.fillRect(left + i, top + j, 1, 1)
    }
  c.restore()
}

// Leave three larger perches for the adults. Fill the remaining 43 spots
// outwards from the midrib so that even a small colony gathers together.
const perches = [
  [60, 36, -1],
  [24, 18, 1],
  [32, 63, 0],
]
function aphidSites() {
  const sites: number[][] = []
  for (let row = -3; row <= 3; row++) {
    const half = Math.abs(row) === 3 ? 20 : Math.abs(row) === 2 ? 28 : 32
    for (let x = 40 - half; x <= 40 + half; x += 8) {
      const y = 40 + 9 * row
      if (perches.some(([a, b]) => Math.abs(x - a) < 12 && Math.abs(y - b) < 12)) continue
      sites.push([x, y])
    }
  }
  const distance = ([x, y]: number[]) => Math.hypot(x - 37, y - 42) + Math.abs(y - 62 + 0.56 * x)
  return sites.sort((a, b) => distance(a) - distance(b))
}
const sites = aphidSites()

function underside(c: Paint, curled: boolean) {
  for (let x = 0; x < 80; x++) {
    const fold = 6 + Math.round(4 * Math.sin(x / 8) + 0.005 * (x - 40) ** 2)
    for (let y = 0; y < 80; y++) {
      const rib = y - Math.round(62 - 0.56 * x)
      const vein = (x + Math.abs(rib) * 0.28 + 100) % 19
      let color = rib < 0 ? '#91bc4b' : '#76a245'
      if (vein < 2) color = rib < 0 ? '#b6d25c' : '#a4c75a'
      if (vein > 18) color = '#5e923d'
      if (rib >= -2 && rib <= 3) color = rib === 3 ? '#466c39' : rib < 0 ? '#e2e880' : '#b8ce56'
      if (curled && y <= fold + 6) {
        const edge = y - fold
        color = edge > 0 ? '#497537' : edge === 0 ? '#374d2c' : edge > -4 ? '#f8df71' : '#bdab48'
      }
      c.fillStyle = color
      c.fillRect(x, y, 1, 1)
    }
  }
}

export function drawScoutLeaf(canvas: HTMLCanvasElement, reading: ScoutReading) {
  const c = canvas.getContext('2d')!
  underside(c, reading.curled)
  for (const [i, [x, y]] of sites.slice(0, reading.aphids).entries())
    insect(c, aphid, x, y, (i * 3 + Math.floor(i / 3)) % 4)
  if (reading.larvae) insect(c, larva, canvas.width * 0.59, canvas.height * 0.63, 0)
  for (const [x, y, turns] of perches.slice(0, reading.beetles)) insect(c, ladyBeetle, x, y, turns)
}
