import assert from 'node:assert/strict'
import test from 'node:test'
import { crossed, gesture } from '../src/ui/stroke.ts'
import { aphidPlate, seedlingPlate, suckerPlate, weedPlate } from '../src/art/handCare.ts'
import { handsGarden } from './handsGarden.ts'

const g = handsGarden()
const group = g.beds[0].plants!
const seedlings = seedlingPlate(group)
test('a fast stroke intersects every crossed stem in order in either direction', () => {
  const a = { x: 0, y: 82 },
    b = { x: 180, y: 82 }
  assert.deepEqual(
    crossed(a, b, seedlings.targets),
    group.map((p) => p.id),
  )
  assert.deepEqual(crossed(b, a, seedlings.targets), group.map((p) => p.id).reverse())
  assert.deepEqual(crossed({ x: 0, y: 70 }, { x: 180, y: 70 }, seedlings.targets), [])
  assert.deepEqual(crossed(a, { x: 21, y: 82 }, seedlings.targets), [])
})
test('point geometry identifies the intended plant part and other targets do not shift after removal', () => {
  const sizes = [1, 2, 3, 12, 40]
  for (const plate of [
    seedlings,
    suckerPlate(g.beds[1].plants![0]),
    weedPlate('mat'),
    ...sizes.map((aphids) => aphidPlate({ aphids, beetles: 3, curled: false })),
  ]) {
    for (const t of plate.targets) assert.deepEqual(crossed(t, t, plate.targets), [t.id])
  }
  const before = aphidPlate({ aphids: 40, beetles: 1, curled: false })
  const after = aphidPlate({ aphids: 40, beetles: 1, curled: false }, new Set(['aphid-0']))
  assert.deepEqual(after.targets, before.targets.slice(1))
  assert.deepEqual(seedlingPlate(group, new Set([group[1].id])).targets, [
    seedlings.targets[0],
    seedlings.targets[2],
  ])
})
const base = { id: 'root', x: 66, y: 62, r: 15 }
test('only inspection can complete on a stationary touch', () => {
  for (const kind of ['look', 'pull', 'till', 'sweep', 'place', 'cut'] as const) {
    const stroke = gesture(kind, [base], base)
    stroke.move(base)
    assert.equal(stroke.hits.size, kind === 'look' ? 1 : 0)
    stroke.move({ x: 68, y: 61 })
    assert.equal(stroke.hits.size, kind === 'look' ? 1 : 0)
  }
})
test('a pull starts on the crown, lifts upward and can be put back before release', () => {
  const outside = gesture('pull', [base], { x: 66, y: 99 })
  outside.move({ x: 66, y: 20 })
  assert.equal(outside.hits.size, 0)
  const pull = gesture('pull', [base], base)
  for (const point of [
    { x: 66, y: 92 },
    { x: 126, y: 35 },
    { x: 66, y: 45 },
  ]) {
    pull.move(point)
    assert.equal(pull.hits.size, 0)
  }
  assert.equal(pull.move({ x: 66, y: 33 }), 29)
  assert.deepEqual([...pull.hits], ['root'])
  pull.move(base)
  assert.equal(pull.hits.size, 0)
})
test('tomato snips cross either truss vertically, in either direction, without brushing fruit', () => {
  for (const [x, y] of [
    [56, 33],
    [77, 40],
  ]) {
    const stem = { id: 'ripe', x, y, r: 9 }
    for (const d of [-1, 1]) {
      const stroke = gesture('cut', [stem], { x, y: y - 15 * d })
      stroke.move({ x, y: y + 15 * d })
      assert.deepEqual([...stroke.hits], ['ripe'])
    }
    const miss = gesture('cut', [stem], { x: x - 16, y })
    miss.move({ x: x + 16, y })
    miss.move({ x: x + 16, y: y + 18 })
    miss.move({ x, y: y + 18 })
    assert.equal(miss.hits.size, 0)
  }
})
test('a fork must travel through soil horizontally or down an individual strip', () => {
  const strips = [19, 49, 79, 109].map((x, i) => ({ id: String(i), x, y: 34, r: 14 }))
  const fork = gesture('till', strips, strips[0])
  fork.move({ x: 21, y: 34 })
  assert.equal(fork.hits.size, 0)
  fork.move(strips[3])
  assert.deepEqual([...fork.hits], ['0', '1', '2', '3'])
  const narrow = gesture('till', strips, { x: 79, y: 8 })
  narrow.move({ x: 79, y: 60 })
  assert.deepEqual([...narrow.hits], ['2'])
  const miss = gesture('till', strips, { x: 0, y: 4 })
  miss.move({ x: 128, y: 4 })
  assert.equal(miss.hits.size, 0)
})
test('snips sweep every crossed stem but release chooses just one target for a ribbon', () => {
  const first = seedlings.targets[0],
    last = seedlings.targets.at(-1)!
  const snips = gesture('sweep', seedlings.targets, first)
  snips.move(last)
  assert.deepEqual(
    [...snips.hits],
    seedlings.targets.map((t) => t.id),
  )
  const ribbon = gesture('place', seedlings.targets, first)
  ribbon.move(last)
  assert.deepEqual([...ribbon.hits], [last.id])
  ribbon.move({ x: 1, y: 1 })
  assert.equal(ribbon.hits.size, 0)
})
