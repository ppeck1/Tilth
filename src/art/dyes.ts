import type { GardenerLook, LookColor } from '../core/look.ts'

// Each swatch maps its pixel symbols from shade to light. Skin has a separate
// blush color in the last column. Index 0 preserves the original sprite.
const swatches = {
  skin: [
    ['Peach', '#c16b4f', '#ef9f67', '#ffce91', '#ffe6ae', '#f08057'],
    ['Rose', '#c5726b', '#f4b39c', '#ffdbc0', '#fff0d6', '#ed948a'],
    ['Honey', '#995032', '#c57a49', '#eba364', '#ffd097', '#ce5941'],
    ['Bronze', '#6e3431', '#965337', '#be704a', '#ec9a68', '#b54438'],
    ['Umber', '#4f2630', '#713b36', '#904c3c', '#c07750', '#8d3335'],
  ],
  hair: [
    ['Chestnut', '#502635', '#77352e', '#a44f2c', '#dd8542', '#ffc36a'],
    ['Raven', '#231f34', '#322d47', '#4e4362', '#776988', '#a998ad'],
    ['Wheat', '#95502c', '#c27834', '#eaa847', '#ffd977', '#fff2b0'],
    ['Copper', '#692331', '#ac3c27', '#dd612e', '#fa9334', '#ffc556'],
    ['Silver', '#544859', '#8e7b80', '#c3aba0', '#e6d2bc', '#fff9cd'],
  ],
  shirt: [
    ['Marigold', '#b3562b', '#f4a038', '#ffd56a', '#fff5ce'],
    ['Poppy', '#812539', '#c03a38', '#fa7154', '#ffc88c'],
    ['Cornflower', '#224979', '#2f7baf', '#81ccea', '#dbf8ff'],
    ['Lilac', '#6d457b', '#9861b1', '#cf97db', '#f8d3ed'],
    ['Pea shoot', '#3c694b', '#70a347', '#acdb6a', '#ebfba6'],
  ],
  trousers: [
    ['Spruce', '#193142', '#20545a', '#36827a', '#77b09a'],
    ['Denim', '#1b2a4a', '#304677', '#486ca1', '#7daad0'],
    ['Sienna', '#4a2a27', '#804635', '#aa6c44', '#de9c62'],
    ['Mulberry', '#44243c', '#6c314e', '#a44967', '#d07881'],
    ['Olive', '#283839', '#465838', '#778746', '#adba70'],
  ],
  boots: [
    ['Cherry', '#772a35', '#bd4134', '#ed7345'],
    ['Ochre', '#934221', '#ef9627', '#ffd747'],
    ['Moss', '#234332', '#467942', '#92bc5a'],
    ['Cobalt', '#1c2a53', '#305091', '#5183cb'],
    ['Coal', '#231c2f', '#47354a', '#725468'],
  ],
} as const

export function colorChoices(key: LookColor) {
  return swatches[key].map(([name, dark, mid, light]) =>
    key === 'boots' ? { name, shade: dark, face: mid } : { name, shade: mid, face: light },
  )
}

export function dyesFor(look: GardenerLook) {
  const [, a, b, c, d, e] = swatches.hair[look.hair]
  const [, p, s, f, h, r] = swatches.skin[look.skin]
  const [, t, o, y, w] = swatches.shirt[look.shirt]
  const [, A, B, C, D] = swatches.trousers[look.trousers]
  const [, R, S, T] = swatches.boots[look.boots]
  return {
    '#': '#291d2b',
    a,
    b,
    c,
    d,
    e,
    p,
    s,
    f,
    h,
    r,
    t,
    o,
    y,
    w,
    A,
    B,
    C,
    D,
    // Rubber boots and matching hat ribbon
    R,
    S,
    T,
    // Woven straw
    m: '#83432d',
    n: '#cc7934',
    u: '#f4b948',
    v: '#ffdc7a',
    z: '#fff0a7',
  }
}
