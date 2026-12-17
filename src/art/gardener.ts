import { stamp } from './pixels.ts'
import { defaultLook, type GardenerLook } from '../core/look.ts'
import { dyesFor } from './dyes.ts'

export type Facing = 'left' | 'right' | 'up' | 'down'

// Draw the hat after the head so the brim moves with the hairline.
const straw = [
  '.........##########',
  '.......##uzzzvvvuuu##',
  '......#nvvvvvvuvuvuun#',
  '......#uvzvvuvuvuuunn#',
  '.....#nuuuuvvuvuuununu#',
  '.....#RSTTTTSSSSSSSSRR#',
  '....#uRRSSSSSSSSSSSRRnu#',
  '..##vuvvunmmmmmmmmnuuuvv##',
  '.#vvzvvvvvvvvvvvvvvuvuuuun#',
  '#nuvuvvvzvvvuvvvvuuvuununmm#',
  '.##nnnuuuuuuuuuuuuuuunnnm##',
  '...###mmmmmmmmmmmmmmmm###',
  '......################',
]

const daisy = ['..zz', '.zvvz', 'zznuzz', '.zvvz', '..zz']

const front = [
  '.......######',
  '.....##abcccba#',
  '....#abcddddcba#',
  '...#bceddcbbcbbb#',
  '..#bcdcbbccddcbba#',
  '..#ccbcbcbbccbccb#',
  '.#bcbabbbbcabbabba#',
  '.#bbaaabbbssabaaa#',
  '.#baa#sasffffs#aba#',
  '.#ab#ff#ffff#ff#ba#',
  '.#ap#fh#ffff#hf#pa#',
  '.#as#frsffffsrf#sa#',
  '..#aa#fffppfff#aa#',
  '..#ba#psffffsp#ab#',
  '...##aa######aa##',
  '.....##psffsp##',
]

const back = [
  '.......######',
  '.....##abcccba#',
  '....#abccdddcba#',
  '...#bcddccdcccba#',
  '..#bcedccbbcbbcba#',
  '..#cdcbccbbcbbcbb#',
  '.#bccbbcbbcbbbcbba#',
  '.#bcbbbcbbcbabbbba#',
  '.#bbababccbbacbbab#',
  '.#acababbbaacbbaba#',
  '.#aabbabbbabbaaaba#',
  '.#abbaaabbbbaaaba#',
  '..#abaaabaaabbab#',
  '..#baabbbaaabaaab#',
  '...##aaaa#aaa#a##',
  '.....####p####',
]

const profile = [
  '.......######',
  '.....##abcccba#',
  '....#abcddddcba#',
  '...#bceddcbbcccb#',
  '..#bcdcbbbcddccba#',
  '..#ccbcbccbbcbcbb#',
  '.#bcbbabcbbbababb#',
  '.#bbbabbbaaabss#a#',
  '.#aababaass#fff##',
  '.#ababaa#pssff#f#',
  '.#aabaaafsfhff#fh#',
  '..#ababapfffrsff#',
  '..#baaaba#fffffa#',
  '...#aaaaa#psfff#',
  '....####pss####',
  '.......#pff#',
]

const bib = [
  '..###....###',
  '.#yDC#ps#CDy#',
  '#yyBCwhhwCByy#',
  '#yoBCywwyCBoy#',
  '.#oByCCCCyBo#',
  '.#oBCDCCDCBo#',
  '.#tBCBBBBBCt#',
  '..#BCDCCDCB#',
  '..#BCCCCCBB#',
  '..#BBCCCBBB#',
  '..#ABBBBBBA#',
  '..#BCCBBCCB#',
  '..#CCCBBCCC#',
  '..#BCCABCCB#',
]

const straps = [
  '..##########',
  '.#yDDyttyDDy#',
  '#yyoDCyyyCDoy#',
  '#yyooCDyDCoyy#',
  '.#oyyoCDCyyo#',
  '.#oyyyBCyyyo#',
  '.#toyCBCByot#',
  '..#oCCooCCo#',
  '..#BCDCCDCB#',
  '..#BBCCCBBB#',
  '..#ABBBBBBA#',
  '..#CDDBBDDC#',
  '..#BCCBBCCB#',
  '..#ABBAABBA#',
]

const side = [
  '..######',
  '.#yyyCDw#',
  '#yyooyBDw#',
  '#yooooyBCw#',
  '#yotoooByC#',
  '#ooooooBCC#',
  '#ooooooBBC#',
  '#tooooBCDC#',
  '#BBBCCBCCC#',
  '#BBCCBBCCB#',
  '#AABBBBBBA#',
  '#BCDCCBCCB#',
  '#BCCCBCCCB#',
  '#BBCCABCCB#',
]

const pullover = [
  '..###....###',
  '.#yyw#ps#wyy#',
  '#yyoywhhwyooy#',
  '#yyoyywwyyyooy#',
  '.#oyyyyyyyyo#',
  '.#oyyyyyyyoo#',
  '.#tyoyyyoyot#',
  '..#ooooooot#',
  '..#tttttttt#',
  ...bib.slice(9),
]
const plainBack = ['..##########', '.#yyywwwwyyy#', '#yoyyyyyyyyoy#', ...pullover.slice(3)]
const plainSide = [
  '..######',
  '.#yyyyyw#',
  '#yyooyyyw#',
  '#yooooyyyw#',
  '#yotoooyyy#',
  '#ooooooyyy#',
  '#oooooooyo#',
  '#tooooooot#',
  '#ttttttttt#',
  ...side.slice(9),
]

const sleeve = [
  '..##',
  '.#yy#',
  '#wyyo#',
  '#yyoo#',
  '#yoot#',
  '#yoot#',
  '#yooo#',
  '#ooot#',
  '#tttt#',
  '#wyyw#',
  '.####',
  '.#ff#',
  '.#fs#',
  '..##',
]

const swing = [
  '..##',
  '.#yy#',
  '#wyyo#',
  '#yyoo#',
  '.#yoot#',
  '.#yooto#',
  '..#yooo#',
  '..#ooot#',
  '...#tttt#',
  '...#wyyw#',
  '....####',
  '....#ff#',
  '....#fs#',
  '.....##',
]
const backswing = swing.map((row) => row.padEnd(9, '.').split('').reverse().join(''))

const leg = [
  '#BCCB#',
  '#BCCB#',
  '#BCCB#',
  '#BCBB#',
  '#BBBA#',
  '#BBCB#',
  '#ABBA#',
  '######',
  '#TSSR#',
  '#SSRR#',
  '#STSR#',
]
const frontBoot = [...leg, '#RSSSR#', '#######']
const otherBoot = [...leg.map((row) => '.' + row), '#RSSSR#', '#######']
const bootSide = [...leg.slice(0, 9), '#SSSR#', '#SSSS##', '#RRSSST#', '########']

// Contact poses. The hips stay together even when the toes separate.
const forward = [
  '#BCCB#',
  '.#BCCB#',
  '.#BCCB#',
  '..#BCBB#',
  '..#BBBA#',
  '...#BBCB#',
  '....#ABBA#',
  '....######',
  '....#TSSR#',
  '.....#SSSR#',
  '.....#RSSS##',
  '.....#RRSSST#',
  '.....########',
]
const trailing = [
  '......#BCCB#',
  '......#BCCB#',
  '.....#BCCB#',
  '.....#BCBB#',
  '....#BBBA#',
  '...#BBCB#',
  '..#ABBA#',
  '.######',
  '#TSSSR#',
  '#RSSRR#',
  '.#RSSS##',
  '..#RRRST#',
  '...######',
]

/** Local coordinates are integer pixels. The origin is the center between the soles. */
export function drawGardener(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  facing: Facing,
  frame: number,
  look: GardenerLook = defaultLook,
) {
  const dyes = dyesFor(look)
  ctx.save()
  ctx.translate(Math.round(x), Math.round(y))
  if (facing === 'left') ctx.scale(-1, 1)
  const step = frame === 1 ? 1 : frame === 3 ? -1 : 0
  const bob = Math.abs(step)
  const layer = (rows: string[], left: number, top: number) => stamp(ctx, dyes, rows, left, top - 40)
  if (facing === 'up' || facing === 'down') {
    layer(otherBoot, -6, 27 + step - bob)
    layer(frontBoot, 0, 27 - step - bob)
    layer(sleeve, -9, 17 - step + bob)
    layer(sleeve, 3, 17 + step + bob)
    const frontShirt = look.overalls ? bib : pullover
    const backShirt = look.overalls ? straps : plainBack
    layer(facing === 'up' ? backShirt : frontShirt, -7, 15 + bob)
    layer(facing === 'up' ? back : front, -10, bob)
  } else {
    layer(step > 0 ? swing : sleeve, 0, 16 + bob)
    layer(step < 0 ? forward : step > 0 ? trailing : bootSide, step > 0 ? -9 : -2, 26)
    layer(step > 0 ? forward : step < 0 ? trailing : bootSide, step < 0 ? -9 : -4, 27)
    layer(look.overalls ? side : plainSide, -5, 15 + bob)
    if (step > 0) layer(backswing, -7, 17 + bob)
    else layer(step < 0 ? swing : sleeve, -5, 17 + bob)
    layer(profile, -10, bob)
  }
  if (look.hat) {
    layer(straw, -14, -6 + bob)
    if (facing === 'down') layer(daisy, 4, -3 + bob)
    if (facing === 'up') layer(daisy, -10, -3 + bob)
    if (facing === 'left') layer(daisy, -4, -3 + bob)
  }
  ctx.restore()
}
