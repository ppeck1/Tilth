import type { SquashTrial } from '../core/types.ts'
import type { CarePlate } from './handCare.ts'

function leaf(x: number, y: number, angle: number, scale: number) {
  return `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${scale})">
  <path fill="#356549" stroke="#173d37" stroke-width="2" d="M0 4L-10 8 -22 3 -16 -4 -32 -17 -20 -18 -22 -27 -9 -21 -10 -30 0 -41 11 -28 9 -21 25 -27 20 -17 33 -15 16 -3 24 4 10 8Z"/>
  <path fill="#739d45" d="M0 0L-17 -18 -9 -15 0 -38 6 -25 2 -4 23 -21 16 -11 23 -12 10 -3Z"/>
  <path fill="none" stroke="#abca62" stroke-width="2" d="M0 3V-33M0 0L-22 -13M0 0L21 -14M0 0L17 3M0 0L-13 4M0 -14L-7 -20M0 -21L6 -25"/>
  </g>`
}
const bud = `<path fill="#db9436" stroke="#6d492a" stroke-width="2" d="M0 11L-10 0 -8 -12 2 -23 4 -13 10 -8 10 1Z"/><path fill="#ffe983" d="M-6 -6L0 -15 2 -7 0 4Z"/><path fill="#789f35" d="M-11 -3L-5 1 -3 -7 3 2 12 -4 3 12 -2 12Z"/>`
function flower(female: boolean, brushed: boolean) {
  const petals = Array.from(
    { length: 5 },
    (_, i) => `<g transform="rotate(${i * 72})">
    <path fill="#f6a022" stroke="#8d4b25" stroke-width="1.3" d="M-8 1L-14 -14 -13 -24 -5 -25 0 -32 3 -26 12 -27 15 -14 10 -5 5 1Z"/>
    <path fill="#ffda47" d="M-11 -11L-12 -22 -4 -23 0 -29 2 -23 11 -25 12 -15 5 -8 7 -17 0 -7 -1 -18 -6 -10 -8 -17Z"/>
    <path fill="#fff184" d="M-11 -22L-4 -23 0 -29 -1 -21 -9 -18Z"/>
    <path fill="#d67226" d="M-7 -12L-3 -5 0 -16 3 -6 7 -12 5 1 -4 2Z"/>
  </g>`,
  ).join('')
  return (
    petals +
    `<circle r="10" fill="#ad5325"/><circle r="7" fill="#824323"/>` +
    (female
      ? `<path stroke="#663e22" stroke-width="1.2" fill="#f5cf67" d="M-2 -1L-5 -5 -2 -9 4 -9 6 -5 3 -1 8 1 7 7 3 7 0 3 -3 8 -8 6 -8 0Z"/><path stroke="#fff59d" d="M0 0V-6M0 0L5 4M0 0L-6 4"/>${brushed ? '<path fill="#ff8d08" d="M-1 -5h3v3h-3M-6 1h3v3h-3M3 2h3v3h-3"/>' : ''}`
      : `<path fill="#f7b820" stroke="#77321d" stroke-width="1.5" d="M-4 7L-5 -9 -2 -12 3 -12 5 -8 4 7Z"/><path fill="#fff487" d="M-4 -10H2V-7H-1V5H-4Z"/><path fill="#ffde31" d="M-9 -4h2v2h-2M6 2h2v2h-2M7 -9h2v2h-2M-8 5h2v2h-2"/> `)
  )
}
const squash = `<path fill="#23543d" stroke="#15392f" stroke-width="2" d="M-6 0H6L7 10 12 28 11 36 5 40 -5 40 -12 35 -13 27 -7 13Z"/>
<path fill="#528b42" d="M-3 2L-6 15 -6 34 -3 38 4 35 6 28 1 14 1 1Z"/>
<path fill="#bad964" d="M-2 5L-7 25 -6 33 -4 34 -4 26 0 6Z"/>
<path fill="#85af60" d="M3 8h1v5H3M4 17h2v4H4M7 25h1v2H7M-10 26h1v3h-1M-10 31h2v2h-2M1 31h2v2H1"/>
<path fill="#c7b163" d="M-2 38h5v3h-5Z"/>`
const bee = `<g transform="translate(105 26) rotate(23)">
<path fill="#d2fbfa" stroke="#374834" d="M-2 1L-9 -4 -9 -8 -5 -9 -1 -6 0 -1 5 -10 10 -8 9 -3 1 1Z"/>
<path stroke="#382426" stroke-width="2" fill="#ffc933" d="M-10 1L-4 -2H5L8 2V6L4 8H-4L-9 4Z"/>
<path stroke="#392329" stroke-width="3" d="M-4 -1V8M1 -1V8M6 0H10V6H6Z"/><path stroke="#fff" d="M8 2H10"/>
</g>`

export function squashPlate(s: SquashTrial | undefined, visit: boolean, active: boolean): CarePlate {
  const paired = !s || s.stage === 'open' || s.stage === 'bud'
  const fruit = s?.stage === 'set' || s?.stage === 'ready'
  const open = s?.stage === 'open' || !s
  const targets = !active
    ? []
    : open
      ? [
          { id: 'anther', x: 46, y: 42, r: 13 },
          { id: 'stigma', x: 145, y: 42, r: 13 },
        ]
      : [{ id: 'stem', x: 103, y: 44, r: 10 }]
  const canopy =
    leaf(45, 111, -72, 1.4) + leaf(110, 75, -7, 1.9) + leaf(176, 105, 39, 1.6) + leaf(17, 32, -32, 1.3)
  const stems = paired
    ? 'M93 132L79 96 50 66 46 43 M94 121L128 101 141 81 144 49'
    : 'M72 130L84 85 78 44H140'
  const detail = paired
    ? `
    <g transform="translate(138 97) rotate(189) scale(.86 .95)">${squash}</g>
    <g transform="translate(46 42)">${open ? flower(false, false) : bud}</g>
    <g transform="translate(145 42)">${open ? flower(true, !!s?.pollen) : bud}</g>
    ${visit ? bee : ''}`
    : fruit
      ? `
      <g data-lift><path d="M117 44H141V54" stroke="#99bb48" stroke-width="6" fill="none"/>
      <g transform="translate(141 49) scale(${s.stage === 'ready' ? 1.49 : 0.82})">${squash}</g></g>`
      : s?.stage === 'failed'
        ? '<path stroke="#4e3525" stroke-width="2" fill="#bd8439" d="M135 44H147L144 55 153 68 147 80 139 79 133 61Z"/>'
        : ''
  const svg = `<svg viewBox="0 0 192 124" shape-rendering="crispEdges" aria-hidden="true">
    <rect width="192" height="124" fill="#22473d"/>
    ${canopy}
    ${paired ? '' : leaf(82, 98, -48, 1.85)}
    <path d="${stems}" stroke="#1a3d2a" stroke-width="10" fill="none"/>
    <path d="${stems}" stroke="#94ab39" stroke-width="6" fill="none"/>
    <path d="${stems}" stroke="#d0d967" stroke-width="2" fill="none"/>
    ${leaf(82, 126, -21, 1.25)}
    ${detail}
  </svg>`
  return { svg, width: 192, height: 124, targets }
}
