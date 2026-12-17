import type { GardenerLook } from '../core/look.ts'
import { drawGardener, type Facing } from './gardener.ts'
import { stamp } from './pixels.ts'

const paint = {
  w: '#fff8d8',
  p: '#ffb0a2',
  y: '#ed912f',
  s: '#718c37',
  l: '#49774a',
  h: '#a8c542',
}

/** A tiny spring vignette for the wardrobe. The preview shares all yard sprite layers. */
export function paintPreview(ctx: CanvasRenderingContext2D, look: GardenerLook, facing: Facing) {
  const rect = (x: number, y: number, width: number, height: number, color: string) => {
    ctx.fillStyle = color
    ctx.fillRect(x, y, width, height)
  }
  rect(0, 0, 56, 68, '#83ceee')
  rect(0, 9, 56, 25, '#a3def2')
  rect(0, 22, 56, 13, '#c6e9df')
  for (const [x, y] of [
    [-2, 11],
    [36, 5],
    [48, 19],
  ]) {
    stamp(ctx, paint, ['.....wwww', '...wwwwwww', '.wwwwwwwwwwww', 'wwwwwwwwwwwwwwww'], x, y)
  }
  for (let i = 0; i < 12; i++) {
    const x = i * 5,
      y = 30 - ((i * 3) % 7)
    rect(x, y, 5, 14, '#91bd70')
    rect(x - 2, y + 2, 9, 14, '#91bd70')
    rect(x + 1, y + 4, 5, 10, '#78ab60')
  }
  rect(0, 36, 56, 3, '#c48953')
  for (let x = -3; x < 56; x += 7) {
    rect(x + 1, 32, 3, 1, '#ffdf97')
    rect(x, 33, 5, 11, '#d79c60')
    rect(x, 33, 4, 7, '#ffe6a9')
    rect(x + 1, 36, 1, 1, '#c48953')
  }
  rect(0, 42, 56, 26, '#8cb54c')
  rect(0, 46, 56, 22, '#bad961')
  rect(0, 56, 56, 12, '#a4ca57')
  for (let i = 0; i < 54; i++) {
    const y = (i * 17) % 27
    rect((i * 7 + y) % 56, 41 + y, (i % 3) + 1, 1, i % 2 ? '#dce878' : '#759d44')
  }
  for (const [x, y] of [
    [1, 38],
    [8, 41],
    [46, 40],
    [51, 37],
    [2, 56],
    [42, 59],
    [50, 53],
  ]) {
    stamp(ctx, paint, ['..ww', '.wyww', '..wp', 'h.s..s', 'shs.ss', '.llsh', '..ls'], x, y)
  }
  rect(16, 55, 24, 3, '#7ba645')
  rect(19, 54, 18, 5, '#688f44')
  drawGardener(ctx, 28, 57, facing, 0, look)
}
