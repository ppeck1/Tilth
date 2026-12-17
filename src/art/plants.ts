import { maxPicks } from '../core/trusses.ts'
import { stamp } from './pixels.ts'
import { tinyZinnia } from './zinnia.ts'
import { zinniaColor } from '../core/flowers.ts'
import { developmentalStage } from '../core/development.ts'
import { isTomato, isZinnia, spent } from '../core/placement.ts'
import type { Placed } from '../core/types.ts'

export type Crop = 'radish' | 'tomato' | 'zinnia'
export type Growth = 'sown' | 'sprout' | 'young' | 'growing' | 'ripe' | 'ready'

const garden = {
  '#': '#243734',
  a: '#325032',
  b: '#537525',
  c: '#80a331',
  d: '#aed446',
  e: '#e2ee70',
  f: '#fff5be',
  x: '#5c1a37',
  p: '#ab2143',
  r: '#e43955',
  s: '#ff7683',
  R: '#e33521',
  S: '#ff7235',
  t: '#8c341c',
  y: '#ffbc27',
  u: '#462631',
  v: '#824431',
  w: '#c57f4c',
}

const mound = ['..uvu..uv', '.vwwvvwwvu', 'uvvvuvvvvuu']
const sprout = ['......###', '.###.#edc#', '#edc#cbb#', '.#bbda##', '..##ca', '....ca', '....ba']
const rosette = [
  '.....###',
  '....#dec#.##',
  '.##.#dcc#cdd#',
  '#ddc#acb#bc#',
  '#cbdc#cbac#',
  '.##bcdccb###',
  '..#cabdcbdcc#',
  '.#edbaecbaa#',
  '.cb##bda##',
  '..#..#ca',
]

const radish = [
  '......####',
  '.....#eddc#.##',
  '..##.#cddc##ddc#',
  '.#dc##bdcc#cedc#',
  '#eddc#acba#bdba#',
  '#cbdc#adbaccba#.##',
  '.#abcdaecadb##bdcc#',
  '..##acdceaebadccb#',
  '.#edcbbdeccbccba#',
  '#dcbacbceccca###',
  '.##.##abedb#adca#',
  '.....xxpppxx.##a#',
  '....xrsffsrpx',
  '....psfsrrrpx',
  '....prrrrrppx',
  '.....pprrppx',
  '......xxxxx',
]
const bush = [
  '........##',
  '.......#dc#.##',
  '...###.#cb#ddc#',
  '..#edc#abcdbb#',
  '.#dcccbaedaa#',
  '...##bccdbaa##',
  '....#abbcbedcc#',
  '..#dcccbdaabcdc#',
  '.#dcba#bdba#a#b#',
  '.#ba#.##dbbcb##',
  '..#.#dccda#bcc#',
  '...#dbabda.##a#',
  '...##..#ca',
  '.......#ba',
  '.......#ba',
]
const tomato = [
  '.........##',
  '........#ed#.##',
  '....###.#cb#cdc#',
  '...#dcba#cbdbba#',
  '..#dddcbaecaa#',
  '..##ccbcdcb###',
  '...#a##bbcedcc#',
  '....#dccbdabbddc#',
  '...#ddba#da#abb#',
  '..#dc##.bdcb##a#',
  '..#a#..#bcbccdba',
  '...#.#edcbcba#ca##',
  '....#dcbbdba#ddcdc#',
  '..##bbadada#ddbaabb#',
  '.#eddbbbcda#a##..##',
  '#dcbba#abcadba#',
  '##ba#.#dbbcbdccba',
  '.##..#dcbcbba#bcba#',
  '....#ba#bda#ab#a#b#',
  '....##acbcbb#..##',
  '....#ddbbca#acba',
  '...#dcba#ca.#cdc#',
  '...#ba#.#ca..#ba#',
  '....#...#ba....#',
  '........#ba',
  '........#ba',
  '........#ba',
  '........#aa',
]
const fruit = [
  '...#ca',
  '..aaca#',
  '.xSaRbRx',
  'xSfSRRRt',
  'xSSRRRtx',
  'xRRRRttx',
  '.tRRRtx',
  '.xttttx',
  '..xxxx',
]

// Plant-centered 24 × 30 sprites share a single ground contact. Keep flowers,
// calyces and fruit on the same two trusses as a Roma develops.
const firstLeaves = [
  '.......##',
  '..##..#dd#',
  '.#ec#.#cb#',
  '.#ccc#cb#',
  '..#abdca.###',
  '.##.#cba#ddc#',
  '#ddcbcbdcca#',
  '.#baa#da##',
  '.....#ca',
  '.....#ba',
  '.....#ba',
]
const shoulder = [
  '.....###..##',
  '....#edd##dc#',
  '..###cdd#cdc#',
  '.#dc#acb#cb#',
  '#dcbcadcdb#.###',
  '#cbbacdcbc##ddc#',
  '.###cbbcdbaccb#',
  '..#eddcbddba##',
  '.#ccbbaecbadc#',
  '.#ba#.#da.#cb#',
  '..#..xprrpx.#',
  '....xrsfrppx',
  '.....xppppx',
]
const smallRoot = [...radish.slice(0, 11), '.......xpx', '......xsrpx', '......prrpx', '.......xpx']
const bloom = ['..f.', 'fyfyf', '.ywy.', 'fy.yf']
const greenFruit = { ...garden, x: '#17322d', S: '#eff779', R: '#acd035', t: '#718325' }
const turningFruit = { ...garden, S: '#ffe469', R: '#ff941a', t: '#c64c1c' }
const woodyRoot = { ...garden, d: '#c1c943', r: '#a6374a', p: '#88273e', s: '#cb7462' }
const spentLeaves = { ...garden, d: '#c5b34d', c: '#998234', b: '#776032', a: '#553e29' }
const youngVine = [...tomato.slice(0, 19), '....##..#ca..#', '........#ba', '........#aa']

export function drawPlaced(ctx: CanvasRenderingContext2D, x: number, y: number, plant: Placed) {
  const kind = isZinnia(plant) ? 'zinnia' : isTomato(plant) ? 'tomato' : 'radish'
  if (!plant.seasonal) return drawPlant(ctx, x, y, kind, spent(plant) ? 'growing' : plant.stage)
  const stage = developmentalStage(plant)
  // Germination is underground. The first visible change is emergence.
  if (stage === 'sown' || stage === 'germinated') return drawPlant(ctx, x, y, kind, 'sown')
  if (stage === 'sprout') return drawPlant(ctx, x, y, kind, 'sprout')
  const left = Math.round(x),
    ground = Math.round(y)
  ctx.save()
  const base = (rows: string[], center: number, palette = garden) =>
    stamp(ctx, palette, rows, left - center, ground - rows.length)
  if (kind === 'zinnia') tinyZinnia(ctx, left, ground, plant, zinniaColor(plant))
  else if (kind === 'radish') {
    if (plant.seedStage) {
      const dry = plant.seedStage === 'dry-pods'
      const color = dry ? { ...garden, a: '#765032', c: '#d4a35c', d: '#f6db86' } : garden
      const stems = [
        '......ac',
        '......ac',
        '...a..ac..a',
        '...ca.ac.ac',
        '....caacac',
        '.....aacac',
        '......ac',
        '....a.ac',
        '....caac',
        '.....aac',
        '......ac',
        '......ac',
        '......ac',
      ]
      stamp(ctx, color, stems, left - 7, ground - 24)
      if (plant.seedStage === 'bloom') {
        for (const [dx, dy] of [
          [-6, -24],
          [-2, -27],
          [2, -24],
          [-4, -20],
        ])
          stamp(ctx, { ...garden, f: '#fff5ee', y: '#ffe797' }, bloom, left + dx, ground + dy)
      } else if (plant.seedStage !== 'bolting') {
        for (const [dx, dy] of [
          [-6, -24],
          [-2, -27],
          [2, -24],
          [-4, -20],
        ])
          stamp(ctx, color, ['..a', '.adc', 'acc', 'ca'], left + dx, ground + dy)
      }
      base(rosette, 6, dry ? spentLeaves : garden)
    } else if (stage === 'enlargement') base(shoulder, 7)
    else if (stage === 'ready')
      base(
        plant.quality?.includes('small') ? smallRoot : radish,
        9,
        plant.quality?.includes('woody') ? woodyRoot : garden,
      )
    else base(rosette, 6)
  } else if (stage === 'true-leaves' && plant.progress < 28) base(firstLeaves, 6)
  else if (stage === 'true-leaves' || stage === 'transplant') base(bush, 8)
  else if (stage === 'vegetative') base(youngVine, 9)
  else {
    base(tomato, 9, stage === 'finished' ? spentLeaves : garden)
    if (stage !== 'finished') {
      if (plant.lower)
        stamp(ctx, garden, ['.##', '#edd#', '#ccb#', '.##ba', '...#ba', '....##b'], left - 7, ground - 9)
      const truss = (dx: number, dy: number, second = false) => {
        if (stage === 'flowering') stamp(ctx, garden, bloom, left + dx + 2, ground + dy + 1)
        else if (stage === 'fruit-set')
          stamp(ctx, greenFruit, ['..ca', '.acb#', '#SRRt#', '.RRt#', '..##'], left + dx + 1, ground + dy)
        else
          stamp(
            ctx,
            stage === 'filling'
              ? greenFruit
              : stage === 'ripening' || (second && !plant.picks)
                ? turningFruit
                : garden,
            fruit,
            left + dx,
            ground + dy,
          )
      }
      if (!plant.picks) truss(-8, -15)
      if (maxPicks(plant) > 1) truss(1, -20, true)
      if (stage === 'flowering' || stage === 'fruit-set')
        stamp(ctx, garden, ['.f', 'fyf', '.y'], left - 6, ground - 23)
    }
  }
  ctx.restore()
}

export function drawPlant(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  kind: Crop,
  stage: Growth,
) {
  ctx.save()
  const base = (rows: string[], center: number) =>
    stamp(ctx, garden, rows, Math.round(x) - center, Math.round(y) - rows.length)
  if (stage === 'sown') base(mound, 5)
  else if (stage === 'sprout') base(sprout, 5)
  else if (kind === 'zinnia') tinyZinnia(ctx, Math.round(x), Math.round(y), undefined, 'coral')
  else if (stage === 'young' || stage === 'growing') {
    if (kind === 'radish') base(rosette, 6)
    else base(bush, 8)
  } else if (kind === 'radish') base(radish, 9)
  else {
    base(tomato, 9)
    stamp(ctx, garden, fruit, Math.round(x) + 1, Math.round(y) - 20)
    stamp(ctx, garden, fruit, Math.round(x) - 8, Math.round(y) - 15)
    stamp(ctx, garden, ['.y', 'yfy', '.y'], Math.round(x) - 6, Math.round(y) - 22)
  }
  ctx.restore()
}
