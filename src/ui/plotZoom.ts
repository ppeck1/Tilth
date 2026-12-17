import type { Bed, Spot } from '../core/index.ts'

type Point = Pick<Spot, 'xIn' | 'yIn'>
type Size = Pick<Bed, 'width' | 'height'>
const FOOT = 12
const label = (col: number, row: number) => String.fromCharCode(65 + col) + (row + 1)

// A point on a foot line belongs to the square on its right or below.
// The outside rim of a bed is never a valid planting position.
export const squareAt = (p: Point) => label(Math.floor(p.xIn / FOOT), Math.floor(p.yIn / FOOT))
export const inSquare = (p: Point, name?: string) => !name || name === squareAt(p)

export function squareNames(b: Size) {
  const columns = b.width * 2
  return Array.from({ length: columns * b.height * 2 }, (_, i) =>
    label(i % columns, Math.floor(i / columns)),
  )
}

export function squareAtPointer(b: Size, left: number, top: number) {
  const bounded = (fraction: number, count: number) =>
    Math.min(count - 1, Math.max(0, Math.floor(fraction * count)))
  return label(bounded(left, b.width * 2), bounded(top, b.height * 2))
}

export function plotFrame(b: Size, square?: string) {
  const fullWidth = b.width * 24
  const fullHeight = b.height * 24
  const zoomed = !!square && squareNames(b).includes(square)
  const x = zoomed ? (square.charCodeAt(0) - 65) * FOOT : 0
  const y = zoomed ? (Number(square.slice(1)) - 1) * FOOT : 0
  const width = zoomed ? FOOT : fullWidth
  const height = zoomed ? FOOT : fullHeight
  const minX = Math.max(1, x),
    maxX = x + width - 1
  const minY = Math.max(1, y),
    maxY = y + height - 1
  // In close-up each whole inch has a full-sized tap target. Center the
  // marker in that cell, including positions exactly on a foot line.
  const inset = zoomed ? 0.5 : 0
  const position = (p: Point) => ({
    left: (p.xIn - x + inset) / width,
    top: (p.yIn - y + inset) / height,
  })
  const point = (left: number, top: number) => ({
    xIn: left * width + x - inset,
    yIn: top * height + y - inset,
  })
  const snap = (left: number, top: number) => {
    const p = point(left, top)
    return {
      xIn: Math.max(minX, Math.min(maxX, Math.round(p.xIn))),
      yIn: Math.max(minY, Math.min(maxY, Math.round(p.yIn))),
    }
  }
  return { width, height, minX, maxX, minY, maxY, x, y, zoomed, position, point, snap }
}
