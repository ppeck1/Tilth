import { stamp } from './pixels.ts'
import type { ZinniaColor } from '../core/types.ts'

// Author the set on the very same 150 by 100 grid as the original walking
// scene. Each painted square and each pixel of the gardener scale together.
const paint: Record<string, string> = {
  '#': '#311f2c',
  k: '#492932',
  b: '#753835',
  c: '#9f5237',
  d: '#bc6a3c',
  e: '#db8846',
  f: '#f5ad50',
  g: '#ffda76',
  h: '#fff1ae',
  w: '#fffada',
  a: '#fff0d6',
  s: '#bf8165',
  F: '#ffdda2',
  m: '#c17645',
  z: '#f8b951',
  r: '#9c3432',
  R: '#d44d36',
  o: '#f67e4d',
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
  P: '#c45371',
  Q: '#ed7990',
  T: '#ffb6b1',
  I: '#ffe2cb',
  S: '#755571',
  N: '#574159',
  W: '#fff7cd',
  U: '#68b9de',
  V: '#9edcfa',
  X: '#cdedf0',
}
type Tile = (x: number, y: number, w: number, h: number, ink: string) => void
type Pattern = (x: number, y: number, rows: string[]) => void

// Draw once per visit. Only the walking layer needs a repaint.
export function pottingRoom(colors: ZinniaColor[] = [], roots = 0, picks = 0) {
  const canvas = document.createElement('canvas')
  canvas.width = 150
  canvas.height = 100
  const ctx = canvas.getContext('2d')!
  const rect: Tile = (x, y, w, h, ink) => {
    ctx.fillStyle = paint[ink] ?? ink
    ctx.fillRect(x, y, w, h)
  }
  const tile: Pattern = (x, y, rows) => stamp(ctx, paint, rows, x, y)
  shell(rect, tile)
  view(rect, tile)
  door(rect, tile)
  cupboard(rect, tile)
  writingDesk(rect, tile)
  harvestBasket(rect, tile, roots, picks)
  plants(rect, tile, colors)
  return canvas
}

function shell(r: Tile, t: Pattern) {
  r(0, 0, 150, 100, '#f4be81')
  r(0, 0, 150, 44, '#ffdb99')
  for (let x = 0; x < 150; x += 8) {
    for (let y = 6; y < 45; y += 10) {
      t(x + (y % 20 === 6 ? 0 : 4), y, ['.f.', 'fhf', '.f.'])
    }
  }
  r(0, 0, 150, 7, '#74312b22')
  r(0, 0, 150, 4, 'b')
  r(0, 1, 150, 1, 'd')
  r(0, 4, 150, 1, 'e')
  // Green painted beadboard with a maple chair rail.
  r(0, 46, 150, 19, 'u')
  for (let x = 1; x < 150; x += 5) {
    r(x, 47, 4, 15, 'v')
    r(x, 48, 1, 12, 'x')
  }
  r(0, 43, 150, 3, 'c')
  r(0, 43, 150, 1, 'g')
  r(0, 45, 150, 1, 'b')
  r(0, 60, 150, 5, 'b')
  r(0, 60, 150, 1, 'f')
  r(0, 61, 150, 2, 'd')
  for (const x of [0, 146]) {
    r(x, 0, 4, 67, 'b')
    r(x + 1, 4, 2, 59, 'd')
    r(x + 2, 5, 1, 54, 'e')
  }
  // Hand jointed floorboards. Stagger the joints between courses.
  r(0, 65, 150, 35, 'c')
  for (let j = 0; j < 7; j++) {
    const y = 65 + 5 * j
    for (let x = -((j * 17 + 10) % 39); x < 150; x += 39) {
      r(x, y, 38, 4, (j + 2 * x) % 3 === 0 ? '#bf7043' : '#d3824b')
      r(x, y, 38, 1, '#eea15b')
      r(x + 3, y + 2, 8, 1, '#e99a52')
      r(x + 13, y + 2, 3, 1, '#e99a52')
      r(x + 18 + j, y + 3, 10, 1, '#b86540')
      r(x + 31, y + 2, 4, 1, '#bb653d')
      r(x + 1, y + 2, 1, 1, 'b')
    }
  }
  r(0, 65, 150, 3, '#55203954')
  for (const [x, y] of [
    [6, 73],
    [11, 93],
    [96, 98],
    [138, 77],
    [120, 84],
    [54, 70],
  ]) {
    t(x, y, ['..dcccdd', 'ccddedddcc', '..dcccdd'])
  }
  // Bright rhombi of sun through the window.
  for (let y = 0; y < 32; y++) {
    if (y % 13 > 10) continue
    for (let j = 0; j < 4; j++) r(37 + 16 * j - Math.floor(y * 0.84), 68 + y, 14, 1, '#ffdf6b93')
  }
  // Braided rug, stepped edges and a repeated poppy border.
  const rug = (inset: number, ink: string) => {
    const y = 73 + inset,
      h = 25 - 2 * inset,
      w = 82 - inset * 2
    for (let j = 0; j < h; j++) {
      const d = Math.min(j, h - 1 - j)
      const trim = [9, 5, 3, 2, 1, 1][d] ?? 0
      r(36 + inset + trim, y + j, w - 2 * trim, 1, ink)
    }
  }
  rug(0, 'b')
  rug(1, 'f')
  rug(2, 'h')
  rug(3, 'r')
  rug(4, 'R')
  rug(5, 'g')
  rug(6, 'u')
  rug(7, 'v')
  for (let x = 48; x < 112; x += 6) {
    t(x, 76, ['.g.', 'gfg'])
    t(x, 93, ['gfg', '.g.'])
  }
  for (let x = 47; x <= 105; x += 10) {
    t(x, 83, ['..x..', '.xyx.', 'xygyx', '.xyx.', '..x..'])
  }
  for (let x = 52; x < 105; x += 10) {
    r(x, 81, 2, 1, 'x')
    r(x, 89, 2, 1, 'x')
  }
}

function view(r: Tile, t: Pattern) {
  // The orchard, house siding and picket fence echo the yard outside.
  r(35, 10, 70, 34, '#53223542')
  r(37, 7, 67, 35, 'c')
  r(38, 8, 65, 32, 'h')
  r(40, 9, 61, 30, 'U')
  r(40, 15, 61, 9, 'V')
  r(40, 21, 61, 10, 'X')
  t(60, 13, ['.....www', '...wwwwww..ww', '.wwwwwwwwwwwww', 'wwwwwwwwwwwwwwwww'])
  t(86, 16, ['...ww', '..wwww', 'wwwwwwww'])
  r(40, 28, 61, 11, 'D')
  for (let x = 40; x < 100; x += 4) {
    const y = 22 + ((x * 3) % 7)
    r(x, y, 5, 10, 'C')
    r(x + 1, y - 1, 3, 2, 'D')
    r(x + 3, y, 1, 1, 'E')
    r(x + 1, y + 3, 4, 6, 'B')
  }
  r(40, 30, 61, 2, 'b')
  for (let x = 41; x < 100; x += 3) {
    t(x, 27, ['.g.', 'ge.', 'ed.', 'dd.', 'dc.', 'dc.', 'cc.'])
  }
  r(40, 33, 61, 6, 'C')
  for (let x = 41; x < 99; x += 4) {
    r(x, 34 + (x % 3), 2, 1, 'E')
    r(x + 2, 36 + (x % 2), 1, 1, x % 5 ? 'W' : 'Q')
  }
  t(43, 16, [
    'kk..........b',
    '.kk........bc',
    '..kb......bc',
    '...kb....bc',
    '....kb..bc',
    '.....kbbc.....b',
    '.....kbc...bbc',
    '......kb.bbc',
    '......kbbc',
    '......kbc',
    '......kbc',
    '......kbc',
    '......kbc',
    '.....kkbc',
    '.....kbcc',
    '....kkbbc',
    '...kkbbccc',
  ])
  const blossom = ['...TII...', '.TITTTQT.', 'IITTTQQQT', 'TTTQTQTPQ', 'QPQQPPQPP', '.PPPQPP..']
  for (const [x, y] of [
    [41, 11],
    [51, 11],
    [48, 14],
    [56, 14],
    [40, 16],
    [56, 18],
    [44, 18],
    [51, 9],
    [61, 10],
    [92, 11],
    [91, 18],
    [87, 20],
  ])
    t(x, y, blossom)
  // Sash and deep sill.
  for (const x of [40, 54, 69, 84, 99]) {
    r(x, 9, 2, 30, 'F')
    r(x, 9, 1, 30, 'w')
    r(x - 1, 9, 1, 30, '#73354075')
  }
  r(40, 22, 61, 2, 'h')
  r(40, 22, 61, 1, 'w')
  r(36, 39, 68, 3, 'c')
  r(36, 39, 68, 1, 'w')
  r(36, 40, 68, 1, 'f')
  for (const x of [36, 94]) {
    for (let i = 0; i < 31; i++) {
      const width = 4 + Math.floor(Math.abs(i - 20) / 4)
      const xx = x === 36 ? x : x + 10 - width
      r(xx, 8 + i, width, 1, 'r')
      r(xx + 1, 8 + i, width - 2, 1, 'R')
      if (width > 4) r(xx + 2, 8 + i, 1, 1, 'o')
      if (width > 6) r(xx + 5, 8 + i, 1, 1, 'o')
      if (i === 19 || i === 20) r(xx - 1, 8 + i, width + 2, 1, i === 19 ? 'h' : 'f')
    }
  }
  r(33, 5, 74, 2, 'b')
  r(34, 5, 72, 1, 'f')
  for (let x = 36; x < 103; x += 5) t(x, 6, ['rrrrr', 'RRoRR', 'RooRR', 'fofof', '.ror.'])
  // Framed botanical print.
  r(105, 21, 11, 15, 'c')
  r(106, 22, 9, 13, 'g')
  t(107, 23, [
    'aaaaaaa',
    'aaaRaaa',
    'aaRoRaa',
    'aaaRaaa',
    'aaaoaaa',
    'aCavaaa',
    'aaCvaCa',
    'aaavCaa',
    'aaavaaa',
    'aaaBaaa',
    'aaaaaaa',
  ])
}

function door(r: Tile, t: Pattern) {
  r(117, 10, 30, 56, 'b')
  r(118, 11, 28, 54, 'F')
  r(119, 12, 26, 53, 'h')
  r(120, 14, 24, 51, 'k')
  r(121, 15, 22, 49, 'f')
  r(122, 16, 20, 46, 'z')
  for (const x of [123, 133]) {
    r(x, 40, 9, 21, 'd')
    r(x + 1, 41, 7, 19, 'g')
    r(x + 1, 41, 6, 18, 'f')
  }
  r(122, 17, 20, 20, 'c')
  for (const x of [123, 130, 137]) {
    for (const y of [18, 28]) {
      const width = x === 130 ? 5 : 4
      r(x, y, width, 8, 'U')
      r(x, y + 2, width, 6, y === 18 ? 'V' : 'D')
      r(x, y + 6, width, 2, y === 18 ? 'X' : 'B')
      t(x, y + 2, ['..w.', '.w..', 'w...'])
    }
  }
  for (let x = 123; x < 141; x += 6) r(x, 37, 6, 1, 'g')
  t(121, 40, ['.kk.', 'kggk', 'kfbk', '.kk.', '.bb.', '.kb.'])
  for (let y = 0; y < 15; y++) r(138 - Math.floor(y / 2), 43 + y, 3, 1, '#ffe68863')
  r(116, 64, 31, 2, 'k')
  r(117, 64, 29, 1, 'e')
  r(116, 67, 31, 6, 'b')
  r(117, 67, 29, 5, 'h')
  for (let x = 118; x < 145; x += 4) r(x, 67, 2, 5, x % 3 ? 'v' : 'R')
}
function cupboard(r: Tile, t: Pattern) {
  r(1, 19, 5, 48, '#5724375a')
  r(2, 66, 36, 4, '#50263370')
  r(5, 19, 31, 49, '#')
  r(6, 20, 29, 47, 'c')
  r(7, 22, 27, 34, 'b')
  r(8, 23, 25, 32, 'k')
  for (let x = 9; x < 33; x += 4) r(x, 24, 3, 31, '#683235')
  r(7, 21, 1, 44, 'f')
  r(34, 21, 1, 44, 'e')
  r(4, 17, 33, 4, 'k')
  r(5, 18, 31, 2, 'f')
  r(5, 19, 31, 1, 'd')
  r(6, 20, 29, 2, '#22182950')
  r(9, 26, 23, 1, 'e')
  r(9, 27, 23, 1, 'b')
  // Suspended jacket and spruce bib, boots on the bottom shelf.
  t(17, 24, [
    '.........g.....',
    '........ff.....',
    '........f......',
    '.......ggg.....',
    '...##ggggggg##.',
    '..#gy#.....#yg#',
    '.#foyu#...#uyoo#',
    '#ffoyv#...#vyoe#',
    '#efoyvvt.ttvyod#',
    '#edoDvvtttvvudd#',
    '#eoottvvvvvutto#',
    '#eodtvvvvvvvtoo#',
    '#eodtvyvvvyvtoo#',
    '#gfttvuvvvuuttf#',
    '.##.tvvuuuvut##.',
    '....tvvvvvvut...',
    '....tuvvvvuut...',
    '....tuvvtvuut...',
    '....tuvtttvut...',
    '....tttt.tttt...',
  ])
  t(10, 47, [
    '.####.####.',
    '.Roo#.Roo#.',
    '.gRR#.gRR#.',
    '.RoR#.RoR#.',
    '.RoR#.RoR#.',
    '#oRR##oRR##',
    'RRRr#RRRr##',
    '####.#####.',
  ])
  t(9, 30, [
    '....####......',
    '...#gghg#.....',
    '..#gfhggf#....',
    '..#fgfgff#....',
    '..#RRRRRr#....',
    '.##dddddd##...',
    '#hggggggggf#..',
    '#gggfgfgfff#..',
    '.##########...',
  ])
  r(6, 55, 29, 2, 'e')
  r(7, 57, 27, 8, 'k')
  for (const x of [8, 21]) {
    r(x, 58, 12, 6, 'd')
    r(x, 58, 12, 1, 'f')
    t(x + 5, 60, ['gg', 'bb'])
  }
  r(5, 65, 31, 2, 'b')
  r(9, 67, 23, 1, '#482934')
}

// Show a sample of the food still here, including when only one crop remains.
function harvestBasket(r: Tile, t: Pattern, roots: number, picks: number) {
  r(37, 68, 25, 3, '#4b213a70')
  t(39, 50, [
    '.......#######.......',
    '.....##gfgggff##.....',
    '....#gfcbbbbbcef#....',
    '...#ge#.......#ef#...',
    '...#ed#.......#cd#...',
    '..#fe#.........#de#..',
    '..#fd#.........#cd#..',
    '..#ed###########cd#..',
    '.#fgfefffffefffffff#.',
    '#egbbbbbbbbbbbbbbbfe#',
    '#fkkkkkkkkkkkkkkkkke#',
    '#ekkkkkkkkkkkkkkkkkd#',
  ])
  const root = ['CD...BD', 'BCDCBD.', '..BCB..', '.#PQPr.', '#PTQPPr', '#QPPPr#', '.#IIs#.']
  const tomato = ['...B..', '.BCCB.', '.#RRr#', '#RoRRr', '#RRRRr', '.rRRr#']
  if (roots > 1) t(45, 53, root)
  if (picks > 1) t(50, 54, tomato)
  if (roots) t(41, 55, root)
  if (picks) t(50, 56, tomato)
  t(39, 62, [
    '#####################',
    '#ghggffggghgffgggffe#',
    '#dddedddedddedddedcc#',
    '.#fggeffgefggeffgec#.',
    '.#edceeedceeddeecdc#.',
    '..#fgeffgeffgeffec#..',
    '..#edcdeedceeedcdc#..',
    '...#deeeeedeeeedc#...',
    '....#############....',
  ])
}

function writingDesk(r: Tile, t: Pattern) {
  for (let y = 0; y < 16; y++) r(62 - Math.floor(y / 3), 54 + y, 43, 1, '#3d1b365c')
  r(62, 66, 47, 5, '#4b213a70')
  r(63, 51, 44, 18, '#')
  r(64, 56, 42, 12, 'c')
  r(64, 55, 1, 12, 'f')
  r(68, 57, 20, 12, 'k')
  r(69, 58, 18, 10, '#67363a')
  for (let y = 55; y <= 63; y += 4) {
    r(90, y, 15, 4, 'b')
    r(91, y, 13, 3, 'd')
    r(91, y, 13, 1, 'e')
    r(96, y + 1, 3, 1, 'g')
  }
  r(60, 51, 49, 4, '#')
  r(61, 52, 47, 2, 'd')
  for (let i = 0; i < 5; i++)
    r(62 - Math.floor(i / 2), 47 + i, 45 + 2 * Math.floor(i / 2), 1, i === 4 ? 'g' : 'e')
  // A small CRT with Tilth's green sprout.
  t(74, 29, [
    '..##################.',
    '.#wwwwwwwwwwwwwwwws#.',
    '#wwaaaaaaaaaaaaaaaFs#',
    '#waaaaaaaaaaaaaaaaFs#',
    '#wa##############aFs#',
    '#wa#tttttttttttt#aFs#',
    '#wa#tuuuuuuuuyyt#aFs#',
    '#wa#tuuuuuuuyyut#aFs#',
    '#wa#tuyyyuuyDuut#aFs#',
    '#wa#tuuyyDgDuuut#aFs#',
    '#wa#tuuuuyguuuut#aFs#',
    '#wa#tuuuuuguuuut#aFs#',
    '#wa#tttttttttttt#aFs#',
    '#wa##############aFs#',
    '#waaaaaaaaaaaaaaaaFs#',
    '#waaasassaaaasaaBaFs#',
    '.#FFFFFFFFFFFFFFFFs#.',
    '..#################..',
    '......#FsFFss#.......',
    '.....#FFFFFFFF#......',
    '.....##########......',
  ])
  t(75, 49, ['#FwFwFwFwFwFwFF#', '#wwwwwwwwwwwwww#', 'kssssssssssssssk'])
  t(93, 49, ['.a.', 'aFa', 'sss'])
  // Stacked books and a mug.
  t(63, 41, [
    '..#RRRRRR#',
    '..#waaaas#',
    '..#rrrrrr#',
    '.#vvvvvv#.',
    '.#aaaaas#.',
    '.#uuuuuu#.',
    '#gggggggg#',
    '#waaaaaas#',
    '#bbbbbbbb#',
  ])
  // Spruce gooseneck lamp and a pool of light beneath it.
  t(96, 33, [
    '....bb....',
    '...bfkb...',
    '..bb..kb..',
    '.BvB...kb.',
    'BvvxB..kb.',
    'vxxxv..kb.',
    'ggggg..kb.',
    '...b...kb.',
    '.......kb.',
    '.......kb.',
    '.......kb.',
    '.......kb.',
    '.......kb.',
    '......BvvB',
    '.....tBvvBt',
  ])
  r(95, 47, 6, 1, 'g')
  t(97, 43, ['.wwwww..', '.aFFasw.', '.aRRFsw.', '.aFFasw.', '.sFFsss.', '..bbbb..'])
  // Sturdy stool tucked under the left side of the desk.
  r(67, 70, 15, 2, '#59223a80')
  t(66, 60, [
    '..############..',
    '.#gggggggggggf#.',
    '#ffffffefffffee#',
    '#dddeeedddddddc#',
    '.##############.',
    '..#ec#....#dc#..',
    '..#dc#....#dc#..',
    '..#dc#....#dc#..',
    '..#dc######dc#..',
    '..#ecdddddddc#..',
    '..#dc######dc#..',
    '..###......###..',
  ])
}

function cutFlowers(t: Pattern, colors: ZinniaColor[]) {
  const heads = [
    [62, 21],
    [57, 24],
    [67, 25],
    [66, 20],
    [61, 26],
  ]
  const petals = { coral: 'Ro', gold: 'eg', pink: 'PQ' }
  const blooms = colors.slice(-heads.length)
  blooms.forEach((_, i) => {
    const [x, y] = heads[i]
    for (let j = y; j < 34; j++) t(Math.round(x + ((62 - x) * (j - y)) / (33 - y)), j, ['B'])
  })
  t(57, 27, ['BC...B...CD', '..CC.B.DCB.', '...BCBCD...', '.....B.....'])
  t(58, 30, [
    '.ttttttt.',
    '.tXWWWXt.',
    '..tBVUt..',
    '.tXXBVVt.',
    'tXWUVBUUt',
    'tXWBUVUVt',
    'tXVBVUUUt',
    '.tVUUUut.',
    '..ttttt..',
  ])
  blooms.forEach((color, i) => {
    const [x, y] = heads[i],
      [shade, petal] = petals[color]
    t(
      x - 3,
      y - 3,
      ['..sss..', '.shppp.', 'sphppps', 'sppgpps', 'sppzpps', '.sppps.', '..sss..'].map((line) =>
        line.replaceAll('s', shade).replaceAll('p', petal),
      ),
    )
  })
}

function plants(r: Tile, t: Pattern, colors: ZinniaColor[]) {
  const flower = ['..w..', '.wgw.', 'wwgww', '.www.', '..C..']
  const leaf = ['.BCC.', 'BCDDC', 'BCDAB', '.AAA.']
  // Terracotta sill pots.
  const pot = (x: number, y: number) => {
    t(x, y, ['#dddddd#', '#offffe#', '.ceeedc.', '.ceeedc.', '..cddc..', '..bbbb..'])
  }
  pot(45, 33)
  t(45, 29, ['CD....DC', 'BDD..DCB', '.BCDCBB.', '..ABB...'])
  if (colors.length) cutFlowers(t, colors)
  else {
    pot(59, 33)
    t(58, 26, ['....D..', 'DD..D..', 'ECD.C..', '.CCDCD.', '..BCCDD', '...ABB.', '....B..'])
    t(63, 26, flower)
    t(56, 28, flower)
  }
  // Pothos above the wardrobe.
  pot(26, 11)
  for (const [x, y] of [
    [23, 8],
    [27, 6],
    [30, 8],
    [33, 10],
    [20, 11],
    [31, 12],
    [25, 10],
    [33, 15],
    [34, 19],
    [33, 23],
  ])
    t(x, y, leaf)
  // Tall daisies by the open floor.
  r(135, 80, 15, 2, '#65373792')
  t(136, 70, [
    '############',
    '#eefffeeeed#',
    '#ccddddddcc#',
    '.#eofffeec#.',
    '.#eofffeec#.',
    '.#eoffeeec#.',
    '.#eofeeedc#.',
    '..#eeeedc#..',
    '..#ceeedc#..',
    '...######...',
  ])
  for (const [x, y] of [
    [140, 60],
    [143, 62],
    [137, 64],
    [145, 65],
  ]) {
    r(x, y + 2, 1, 8, 'B')
    t(x - 2, y - 1, flower)
  }
  t(135, 67, leaf)
  t(139, 66, leaf)
  t(143, 68, leaf)
}
