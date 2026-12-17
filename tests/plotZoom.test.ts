import assert from 'node:assert/strict'
import { test } from 'node:test'
import { inSquare, plotFrame, squareAt, squareAtPointer, squareNames } from '../src/ui/plotZoom.ts'

for (const bed of [
  { width: 4, height: 2 },
  { width: 2, height: 4 },
]) {
  test(
    'All inch placements round-trip through whole and one-foot views in ' + bed.width * 2 + ' columns',
    () => {
      const wide = plotFrame(bed)
      const names = squareNames(bed)
      assert.equal(new Set(names).size, 32)
      assert.equal(names.at(-1), bed.width === 4 ? 'H4' : 'D8')
      const boxes = new Map(names.map((name) => [name, plotFrame(bed, name)]))
      for (let yIn = 1; yIn < wide.height; yIn++)
        for (let xIn = 1; xIn < wide.width; xIn++) {
          const p = { xIn, yIn }
          for (const view of [wide, boxes.get(squareAt(p))!]) {
            const { left, top } = view.position(p)
            assert.ok(left > 0 && left < 1 && top > 0 && top < 1)
            assert.deepEqual(view.snap(left, top), p)
          }
        }
    },
  )
}
test('Zoomed edge taps stay inside the square, and coordinates follow spacing across foot lines', () => {
  const bed = { width: 4, height: 2 }
  assert.equal(squareAtPointer(bed, 0, 0), 'A1')
  assert.equal(squareAtPointer(bed, 0.1249, 0.2499), 'A1')
  assert.equal(squareAtPointer(bed, 0.125, 0.25), 'B2')
  assert.equal(squareAtPointer(bed, 1, 1), 'H4')
  const a = plotFrame(bed, 'A1'),
    b = plotFrame(bed, 'B1')
  assert.deepEqual(a.snap(-1, -1), { xIn: 1, yIn: 1 })
  assert.deepEqual(a.snap(1, 1), { xIn: 11, yIn: 11 })
  assert.deepEqual(b.snap(0, 0), { xIn: 12, yIn: 1 })
  assert.deepEqual(b.snap(0.5, 0.5), { xIn: 18, yIn: 6 })
  assert.equal(inSquare({ xIn: 12, yIn: 1 }, 'B1'), true)
  assert.equal(inSquare({ xIn: 12, yIn: 1 }, 'A1'), false)
  assert.equal(inSquare({ xIn: 12, yIn: 1 }), true)
  assert.equal(squareAt({ xIn: 11 + 2, yIn: 12 }), 'B2')
})
