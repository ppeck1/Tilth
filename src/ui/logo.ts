// A small bitmap wordmark. The mask also drives the bevel and stepped outline.
const glyphs = [
  'M0 1H34V14H30V10H28V8H22V34H26V39H8V34H12V8H6V10H4V14H0Z',
  'M34 13H46V34H49V39H33V34H36V18H34ZM37 3H45V10H37Z',
  'M49 0H62V34H65V39H49V34H53V5H49Z',
  'M70 6H78V13H85V19H78V32H80V34H84V32H87V37H84V39H73V37H70V34H69V19H65V13H68V10H70Z',
  'M87 0H99V15H102V13H112V15H115V18H117V34H120V39H105V34H108V21H106V19H102V21H99V34H102V39H87V34H90V5H87Z',
]

export function drawLogo(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!
  const w = (canvas.width = 174),
    h = (canvas.height = 66)
  ctx.translate(27, 14)
  for (const path of glyphs) ctx.fill(new Path2D(path))
  ctx.resetTransform()
  const mask = ctx.getImageData(0, 0, w, h).data
  function box(x: number, y: number, a: number, b: number, color: string) {
    ctx.fillStyle = color
    ctx.fillRect(x, y, a, b)
  }
  const ink = '#352231'
  const on = (x: number, y: number) => !!mask[4 * (y * w + x) + 3]
  for (const [radius, drop, tone] of [
    [3, 4, ink],
    [3, 0, ink],
    [2, 3, '#85402b'],
    [2, 0, '#734027'],
    [1, 2, '#b65f2a'],
  ] as const) {
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++)
        if (on(x, y)) {
          box(x - radius, y - radius + drop + 1, radius * 2 + 1, radius * 2 - 1, tone)
          box(x - radius + 1, y - radius + drop, radius * 2 - 1, radius * 2 + 1, tone)
        }
  }
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (on(x, y)) {
        const fill = y < 22 ? '#fffbd6' : y < 33 ? '#fff1aa' : y < 41 ? '#ffe382' : '#ffcb62'
        const bevel =
          !on(x, y + 1) || !on(x + 1, y) ? '#e9953b' : !on(x, y - 1) || !on(x - 1, y) ? '#fffde5' : fill
        box(x, y, 1, 1, bevel)
      }
  function sprite(x: number, y: number, flip: number, rows: string[], colors: Record<string, string>) {
    rows.forEach((row, j) =>
      [...row].forEach((v, i) => {
        if (colors[v]) box(x + flip * i, y + j, 1, 1, colors[v])
      }),
    )
  }
  function leaf(x: number, y: number, dir: number) {
    sprite(
      x,
      y,
      dir,
      [
        '.......#####',
        '....###llll#',
        '..##llyyyll#',
        '.#llyyyyllg#',
        '#llyyyllgg#.',
        '#lyyllgggg#.',
        '#llgg##gg#..',
        '#gg##gg##...',
        '###g###.....',
        '#.##........',
      ],
      { '#': '#253329', l: '#8bc23f', y: '#d3e856', g: '#438446' },
    )
  }
  function flower(x: number, y: number) {
    sprite(
      x - 5,
      y - 5,
      1,
      [
        '....###....',
        '...#www#...',
        '.###www###.',
        '#wwwaaawww#',
        '#wwarrraww#',
        '#wwaryraww#',
        '.##arrya##.',
        '..#waaaw#..',
        '..#ww#ww#..',
        '..#ww#ww#..',
        '...##.##...',
      ],
      { '#': '#482d30', a: '#f1a031', r: '#ffc639', y: '#fff176', w: '#fffbe0' },
    )
  }
  // The dot of the i carries the first two leaves.
  leaf(67, 3, -1)
  leaf(69, 0, 1)
  box(67, 10, 3, 5, ink)
  box(68, 10, 1, 5, '#87b54a')
  for (const d of [-1, 1]) {
    const base = d < 0 ? 29 : 145
    for (let i = 0; i < 11; i++) {
      box(base + i * d, 53 - i, 3, 4, '#29342a')
      box(base + i * d, 54 - i, 2, 1, '#9cac47')
    }
    leaf(base + d * 10, 33, d)
    leaf(base + d * 13, 45, d)
    leaf(base + d * 4, 40, -d)
    flower(base + d * 9, 48)
  }
  flower(128, 14)
}
