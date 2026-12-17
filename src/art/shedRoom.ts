import { stamp } from './pixels.ts'

const paint: Record<string, string> = {
  '#': '#311f2c',
  k: '#552937',
  b: '#7a3934',
  c: '#994c36',
  d: '#b66840',
  e: '#db8846',
  f: '#f3ac55',
  g: '#ffda76',
  h: '#fff1ae',
  w: '#fffada',
  r: '#a33233',
  R: '#da5137',
  o: '#ff8654',
  p: '#d85477',
  P: '#ff9b9c',
  t: '#173742',
  u: '#225553',
  v: '#37826a',
  x: '#65ae80',
  y: '#a9d797',
  A: '#244434',
  B: '#38713e',
  C: '#65a744',
  D: '#9fc644',
  E: '#e0e766',
  m: '#58516a',
  s: '#888799',
  a: '#c4c4b7',
  i: '#e8ecd6',
  j: '#397e9a',
  z: '#68b9de',
  l: '#9edcfa',
  n: '#cdedf0',
}
type Rect = (x: number, y: number, width: number, height: number, ink: string) => void
type Tile = (x: number, y: number, rows: string[]) => void
type Stock = { pots: number[]; starts: boolean; pending: boolean; meter: boolean }

// Match the house and gardener sprites pixel-for-pixel. Bake the still life
// once on entry. A return visit reflects the latest starts and deliveries.
export function shedRoom(stock: Stock) {
  const canvas = document.createElement('canvas')
  canvas.width = 150
  canvas.height = 100
  const ctx = canvas.getContext('2d')!
  const rect: Rect = (x, y, width, height, ink) => {
    ctx.fillStyle = paint[ink] ?? ink
    ctx.fillRect(x, y, width, height)
  }
  const tile: Tile = (x, y, rows) => stamp(ctx, paint, rows, x, y)
  timbers(rect, tile)
  daylight(rect, tile)
  seedCabinet(rect, tile, stock.starts)
  toolRack(rect, tile, stock.meter)
  workbench(rect, tile, stock.pots)
  dispatch(rect, tile, stock.pending)
  return canvas
}

function timbers(r: Rect, t: Tile) {
  // Cedar siding, rough joints and the nailed crossbeam.
  r(0, 0, 150, 100, 'k')
  for (let x = 0; x < 150; x += 6) {
    const tone = (x / 6) % 3
    r(x, 0, 5, 64, ['d', 'e', 'd'][tone])
    r(x, 0, 1, 64, ['e', 'f', 'e'][tone])
    r(x + 4, 0, 1, 64, 'c')
    r(x + 2, 4 + tone * 13, 1, 14, ['c', 'd', 'c'][tone])
    r(x + 2, 23 + tone * 10, 1, 5, ['c', 'd', 'c'][tone])
    t(x + 1, 10 + tone * 15, ['.c.', 'dbe', '.c.'])
  }
  r(0, 0, 150, 12, '#53223755')
  for (const x of [0, 29, 59, 90, 117, 146]) {
    r(x, 0, 4, 65, 'b')
    r(x + 1, 0, 2, 62, 'd')
    r(x + 1, 4, 1, 50, 'e')
  }
  for (const y of [0, 54, 61]) {
    r(0, y, 150, 5, 'k')
    r(0, y + 1, 150, 3, 'c')
    r(0, y + 1, 150, 1, 'e')
    for (let x = 2; x < 150; x += 29) r(x, y + 2, 1, 1, '#')
  }
  // Floor boards catch the light through the doorway.
  r(0, 65, 150, 35, 'b')
  for (let i = 0; i < 7; i++) {
    const y = 65 + i * 5
    for (let x = -((i * 17 + 8) % 40); x < 150; x += 40) {
      r(x, y, 39, 4, i % 3 ? 'd' : '#cd7950')
      r(x, y, 39, 1, '#eea15b')
      r(x + 3, y + 2, 8, 1, 'e')
      r(x + 13, y + 2, 3, 1, 'e')
      r(x + 22 + i, y + 2, 7, 1, 'c')
      r(x + 1, y + 2, 1, 1, 'b')
    }
  }
  r(0, 65, 150, 4, '#55203966')
  for (let y = 0; y < 35; y++) {
    r(122 - Math.floor(y * 1.4), 65 + y, 22 + Math.floor(y / 2), 1, '#ffde798a')
    if (y % 10 < 8) for (const x of [64, 79]) r(x - y, 65 + y, 13, 1, '#ffde7963')
  }
  // Woven runner, terracotta diamonds and little knotted ends.
  r(17, 76, 96, 19, '#3d1b3680')
  r(18, 75, 94, 19, 'k')
  r(19, 76, 92, 17, 'f')
  r(20, 77, 90, 15, 'r')
  r(21, 78, 88, 13, 'R')
  r(22, 79, 86, 11, 'g')
  r(23, 80, 84, 9, 'u')
  r(23, 81, 84, 7, 'v')
  for (let x = 26; x < 106; x += 10) {
    t(x, 81, ['...y...', '..ygy..', '.ygggy.', 'yggRggy', '.ygggy.', '..ygy..', '...y...'])
    t(x + 9, 84, ['x'])
    r(x, 77, 3, 1, 'o')
    r(x, 91, 3, 1, 'o')
  }
  for (let y = 77; y <= 92; y += 2) {
    r(15, y, 3, 1, 'g')
    r(112, y, 3, 1, 'g')
  }
}

function daylight(r: Rect, t: Tile) {
  // The same view of orchard blossom and fence through glass and open door.
  const foliage = ['..EDD..', '.EDDDDC', 'DDCDCCC', 'CCCCCBC', '.BBBBC.']
  const blossom = ['...P...', '.PhPP..', 'PPhPPPP', 'PPPPpPp', '.pppp..']
  for (const [x, y, width] of [
    [63, 15, 26],
    [122, 13, 23],
  ]) {
    const openDoor = x === 122
    const base = openDoor ? 65 : 47
    r(x - 3, y - 3, width + 6, base - y + 4, 'k')
    r(x - 2, y - 2, width + 4, base - y + 2, 'f')
    r(x - 1, y - 1, width + 2, base - y + 1, 'b')
    r(x, y, width, base - y, 'z')
    r(x, y + 6, width, 14, 'l')
    r(x, y + 12, width, 12, 'n')
    t(x + 4, y + 7, ['....ww..', '..wwwww..', 'wwwwwwwwww'])
    r(x, 35, width, base - 35, 'D')
    for (let i = 0; i < width - 2; i += 3) {
      const top = 29 + ((i * 5) % 7)
      r(x + i, top, 3, 10, 'C')
      r(x + i, top - 1, 2, 1, 'D')
      r(x + i + 1, top, 1, 1, 'E')
      r(x + i, top + 3, 3, 5, 'B')
    }
    const tree = openDoor ? x + 7 : x + width - 7
    r(tree, 24, 3, 17, 'k')
    r(tree + 1, 24, 2, 17, 'c')
    for (let i = 0; i < 7; i++) r(tree - 6 + i, 24 + i, 2, 2, 'k')
    for (const [i, j] of [
      [0, 0],
      [5, 2],
      [8, 0],
      [3, 6],
      [7, 5],
      [0, 5],
      [-4, 4],
      [-5, 0],
    ])
      t(openDoor ? tree - i + 2 : tree + i - 8, (openDoor ? 21 : 18) + j, openDoor ? foliage : blossom)
    if (openDoor) t(x + 5, 25, ['.Ro...R.', '..R....r', '....R...', '....r...'])
    for (let i = 0; i < width - 2; i += 3)
      t(x + i, 35, ['.g.', 'gf.', 'ee.', 'ed.', 'ed.', 'dc.', 'dc.', 'cc.'])
    r(x, 39, width, 1, 'e')
    r(x, 43, width, base - 43, 'C')
    for (let i = 0; i < width - 2; i += 4) {
      r(x + i, 43 + (i % 3), 2, 1, 'D')
      if (openDoor) {
        r(x + i, 48 + (i % 5), 1, 2, 'E')
        r(x + i, 55 + (i % 4), 2, 1, 'D')
        r(x + i, 49 + (i % 5), 1, 1, i % 8 ? 'w' : 'P')
      }
    }
  }
  r(75, 15, 2, 31, 'g')
  r(75, 15, 1, 31, 'w')
  r(63, 28, 26, 2, 'g')
  r(63, 28, 26, 1, 'w')
  r(61, 46, 30, 2, 'h')
  // A stone path winding between the flowers.
  for (let y = 0; y < 20; y++) {
    const left = 137 - Math.min(7, Math.floor(y / 2)) - Math.floor(y / 3)
    const width = 4 + 2 * Math.floor(y / 3)
    r(left, 45 + y, width, 1, y % 4 ? '#f2c28a' : '#ce8954')
    if (y % 4 === 1) r(left + 1, 45 + y, width - 2, 1, '#ffe3ac')
    r(left + width - 1, 45 + y, 1, 1, '#dba068')
  }
  t(123, 53, ['...D...', '..DCC..', 'E..B.CD', 'CD.B.D.', '.CCBB..', '..BB...'])
  t(141, 52, ['.PP.', 'pghp', '.pp.', '..B.', 'DCB.', '..B.'])
  r(118, 64, 31, 3, 'k')
  r(119, 64, 29, 1, 'g')
  r(119, 65, 29, 1, 'd')
  for (const y of [20, 54]) t(145, y, ['.###', 'sm##', 'mm##', '.###'])
  for (const [x, y] of [
    [123, 58],
    [141, 57],
    [138, 61],
    [122, 62],
  ])
    t(x, y, ['.w.', 'wgw', '.C.'])
}

function seedCabinet(r: Rect, t: Tile, starts: boolean) {
  r(2, 66, 31, 5, '#3d1b3680')
  r(3, 21, 27, 48, '#')
  r(4, 22, 25, 45, 'u')
  r(5, 22, 23, 27, 'k')
  r(4, 24, 1, 41, 'y')
  r(2, 20, 29, 5, '#')
  r(3, 21, 27, 3, 'v')
  r(3, 21, 27, 1, 'y')
  for (const y of [25, 37]) {
    r(5, y + 10, 23, 2, 'x')
    r(5, y + 11, 23, 1, 'v')
    for (const x of [6, 13, 20]) {
      t(x, y, [
        'hhhhhh',
        (x + y) % 2 ? 'RRRRRR' : 'vvvvvv',
        'wwwwwh',
        'wwwwwh',
        'wwwwwh',
        'wwwwwh',
        'wwwwwh',
        'wwwwwh',
        'eeeeef',
        'gggggf',
      ])
      t(
        x + 1,
        y + 2,
        (x + y) % 2
          ? ['D..C', 'BCC.', '.RR.', 'Ropr', '.Pr.', '..d.']
          : ['.ff.', 'foto', '.ff.', '.B..', 'CBD.', '.B..'],
      )
    }
  }
  for (const x of [5, 16])
    for (const y of [49, 55, 61]) {
      r(x, y, 11, 6, 't')
      r(x + 1, y + 1, 10, 5, 'v')
      r(x + 1, y + 1, 10, 1, 'x')
      r(x + 4, y + 2, 4, 2, 'h')
      r(x + 5, y + 3, 2, 1, 'd')
    }
  // Climbing ivy and terracotta pots. Nursery starts join the display.
  t(19, 15, ['#eeeedd#', '#oeeefc#', '.bdddcb.', '.bdddcb.', '..bbbb..'])
  const leaf = ['.BDD.', 'BCDDB', 'BCCBA', '.BAA.']
  for (const [x, y] of [
    [15, 16],
    [19, 15],
    [24, 17],
    [26, 20],
    [25, 24],
    [28, 27],
    [27, 31],
  ])
    t(x, y, leaf)
  t(2, 61, [
    '#############',
    '#oggggggggoe#',
    '#cdddddddddc#',
    '.bofffffeedb.',
    '.boeeeedddcb.',
    '.bdeeeeddccb.',
    '..ceeeedccb..',
    '..cdddccccb..',
    '..bbbbbbbbb..',
  ])
  if (starts) {
    r(7, 54, 1, 7, 'B')
    for (const [x, y] of [
      [4, 56],
      [7, 53],
      [8, 58],
    ])
      t(x, y, leaf)
  } else t(4, 60, ['kkkkkkkkk'])
}

function toolRack(r: Rect, t: Tile, meter: boolean) {
  r(31, 20, 29, 32, 'k')
  r(32, 21, 27, 30, 'b')
  r(32, 21, 27, 1, 'f')
  for (let y = 24; y < 50; y += 3) for (let x = 33; x < 59; x += 3) r(x, y, 1, 1, 'k')
  // A shovel and a garden fork hung on a pair of rail hooks.
  for (const x of [33, 44]) {
    t(x, 24, ['.######.', '#ogggge#', '#R#..#r#', '#ob..dr#', '.RoffRr.', '..#fd#..'])
    r(x + 2, 30, 4, 11, '#')
    r(x + 3, 29, 1, 11, 'f')
    r(x + 4, 29, 1, 11, 'd')
  }
  t(32, 38, [
    '...#sa#...',
    '...#ai#...',
    '.###ai###.',
    '#iiiaiaas#',
    '#iaaiiass#',
    '#iaaiiass#',
    '#iaaaasss#',
    '.#iaasss#.',
    '..#iass#..',
    '...#as#...',
    '....##....',
  ])
  t(44, 38, [
    '..#sa#..',
    '..#ai#..',
    '###ai###',
    'iaiaiaia',
    'iaiaiaia',
    'ia.ia.ia',
    'ia.ia.ia',
    'ia.ia.ia',
    'ia.ia.ia',
    'ma.ma.ma',
  ])
  t(53, 26, [
    '.#####',
    '.#Roo#',
    '.#RoR#',
    '.#RRr#',
    '.#RRr#',
    '..#d#.',
    '..#a#.',
    '..#a#.',
    '.#iii#',
    '#iaais',
    '#iaass',
    '#iaass',
    '#iasss',
    '.#ass.',
    '..#s..',
  ])
  if (meter) t(53, 42, ['.####.', '#ynny#', '#yBhy#', '#vyxv#', '.####.', '..i...', '..s...', '..s...'])
  r(30, 51, 30, 3, 'b')
  r(30, 51, 30, 1, 'e')
  // Weathered green watering can.
  r(33, 67, 26, 3, '#48213480')
  t(32, 51, [
    '..........######.........',
    '.........#yxxxxv#........',
    '........#yv####xv#.......',
    '........#x#....#v#.......',
    '...a....#x#....#v#.......',
    '..iam...#x#....#v#.......',
    '.iassv.###########.####..',
    '.as.vxvyxxxxxxxxxy#xxxv#.',
    '..s..vyyvvvvvvvvvxv###v#.',
    '......vxyvvvvvvvuv#..#v#.',
    '.......vyvvvvvvvuv#..#v#.',
    '.......vyvvvvvvuuv###xv#.',
    '.......vyvvvvvvuuvxxxu#..',
    '.......vyvvvvvuuuv####...',
    '.......vxuuuuuuuuv#......',
    '.......#xxxxxxxxxu#......',
    '........##########.......',
  ])
}

function workbench(r: Rect, t: Tile, pots: number[]) {
  r(58, 66, 37, 5, '#48213480')
  r(60, 50, 32, 19, '#')
  r(61, 52, 30, 16, 'c')
  r(63, 54, 26, 15, 'k')
  r(61, 52, 1, 15, 'f')
  r(89, 52, 1, 15, 'f')
  r(63, 66, 26, 3, 'b')
  r(63, 66, 26, 1, 'e')
  for (const x of [65, 77])
    t(x, 56, [
      '#ogggggge#',
      '#RRoRRoRr#',
      '.bRooRoRb.',
      '.boRooRRb.',
      '.bbbbbbbb.',
      '#ogggggge#',
      '#RRoRRoRr#',
      '.boRooRRb.',
      '.cRoRRRrb.',
      '..bbbbbb..',
    ])
  r(58, 47, 36, 7, '#')
  r(59, 48, 34, 5, 'd')
  r(59, 48, 34, 2, 'f')
  r(59, 50, 34, 1, 'h')
  // The same six windowsill pots appear above the tray cutaway. Each pot
  // reflects the crop in its own position, even after starts leave the shelf.
  r(59, 46, 34, 4, '#')
  r(60, 47, 32, 2, 'v')
  r(61, 47, 25, 1, 'x')
  for (const [i, growth] of pots.entries()) {
    const x = 61 + i * 5
    t(x, 41, ['#####', '#kkk#', 'ofged', 'bffdb', 'beeeb', 'cdddc'])
    if (growth < 0) continue
    if (growth < 7) t(x + 1, 40, ['.c.', 'cec'])
    else if (growth < 14) t(x, 37, ['BC..D', 'AC.BC', '.BAB.', '..B.', '..B..'])
    else {
      const top = growth < 35 ? 34 : 30
      r(x + 2, top, 1, 42 - top, 'A')
      for (let y = top; y < 40; y += 4) t(x - 1, y, ['.D..ED', '.BA.BC', '..BCB.', '...B..'])
      t(x + 1, top - 2, ['.DD', 'BCB', '.B.'])
    }
  }
  // Creeper cascading down the beam beside the window.
  r(60, 1, 1, 22, 'A')
  r(60, 4, 1, 7, 'C')
  t(57, 11, ['C...B', '.CCC.', '..CB.', '...C.'])
  for (const [x, y] of [
    [58, 4],
    [56, 9],
    [58, 13],
    [60, 12],
    [61, 16],
    [64, 18],
    [60, 21],
    [61, 24],
    [62, 28],
  ]) {
    t(x, y, ['..DD.', '.CDEC', 'CCDAB', '.BBA.', '..A..'])
  }
}

function dispatch(r: Rect, t: Tile, pending: boolean) {
  r(96, 24, 19, 23, 'k')
  r(97, 25, 17, 21, 'c')
  r(98, 26, 15, 18, 'e')
  r(99, 27, 13, 16, 'h')
  r(100, 28, 11, 14, 'w')
  t(101, 22, ['...###...', '...aia...', '.sssssss.', 'maiiiiiam', 'mmmmmmmmm'])
  for (const y of [30, 34, 38]) {
    r(105, y + 1, 5, 1, 'd')
    t(100, y, pending && y === 30 ? ['.R.', '.R.', '...', '.R.'] : ['...B', 'B.B.', 'BBB.'])
  }
  // Kraft paper parcels, string bows and little red shipping labels.
  r(94, 66, 26, 5, '#48213480')
  for (const [x, y, width] of [
    [95, 56, 23],
    [98, 46, 17],
  ]) {
    r(x, y, width, 12, '#')
    r(x + 1, y + 1, width - 2, 10, 'e')
    r(x + 1, y + 1, width - 2, 2, 'g')
    r(x + 1, y + 4, width - 2, 1, 'c')
    r(x + 1, y + 5, width - 2, 1, 'h')
    r(x + 1, y + 9, width - 2, 2, 'd')
    r(x + width - 4, y + 3, 3, 8, 'c')
    r(x + width - 3, y + 1, 1, 2, 'f')
    t(x + 3, y + 3, ['wwwwww', 'wddddw', 'wwwwww', 'wddwww', 'wwwwrr'])
    r(x + 10, y + 1, 1, 10, 'h')
    t(x + 8, y - 1, ['h...h', '.hhh.', '..h..'])
  }
}
