// Optional local regression. Read only the named synthetic v0.18 audit
// exports. No browser profile, user-selected files or rewritten archives.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { applyCommand, dateInput, foodPicks } from '../src/core/index.ts'
import { nutrientPools } from '../src/core/nutrients.ts'
import { decodeGarden, encodeGarden } from '../src/storage/codec.ts'

const archives = ['active-6-plots-1-1.garden', 'active-8-plots-1-7.garden']
for (const region of ['columbus', 'orlando'])
  for (const care of ['no-feed', 'rescue'])
    for (const year of [2026, 2027, 2028]) archives.push(`${region}-${care}-after-${year}.garden`)

function continueMonth(g) {
  for (let day = 0; day < 30; day++)
    g = applyCommand(g, { type: 'endDay', id: 'reserve-audit.day.' + day })
  return g
}

function inspect(g) {
  let released = 0
  for (const b of g.beds) {
    for (const [i, [pool, held]] of nutrientPools(b).entries()) {
      assert.ok(Number.isFinite(pool.initialReserve) && pool.initialReserve >= 0)
      assert.ok(Number.isFinite(pool.reserve) && pool.reserve >= 0 && pool.reserve <= pool.initialReserve)
      const crops = b.plants.reduce((sum, p) => sum + (p[held] ?? 0), 0)
      const total =
        pool.available +
        pool.reserve +
        pool.roots +
        pool.tops +
        pool.exported +
        (pool.compost ?? 0) +
        crops
      assert.ok(Math.abs(total - ([120, 32, 56][i] + pool.initialReserve + pool.added)) < 1e-7)
      released += pool.initialReserve - pool.reserve
    }
  }
  return released
}

let plots = 0
let changed = 0
let paged = 0
for (const file of archives) {
  const url = new URL('../.local/season-audit18/' + file, import.meta.url)
  const input = readFileSync(url, 'utf8')
  const old = await decodeGarden(input)
  assert.match(old.worldId, /^(manual\.household|tilth\.trial\.0)$/)
  assert.equal(old.stewardship, true)
  assert.equal(old.resilient, undefined)
  const year = Number(file.match(/after-(\d+)/)?.[1] ?? 2028)
  assert.equal(dateInput(old.day), year + 1 + '-03-20')
  if (JSON.parse(input).historyPages) paged++
  const pristine = structuredClone(old)
  const control = continueMonth(old)
  const converted = applyCommand(old, { type: 'resilient', id: 'reserve-audit.copy' })
  assert.equal(converted.resilient, true)
  assert.equal(converted.day, old.day)
  assert.equal(converted.worldId, old.worldId)
  assert.deepEqual(converted.commands.slice(0, -1), old.commands)
  assert.deepEqual(converted.journal.slice(0, -1), old.journal)
  assert.deepEqual(converted.samples, old.samples)
  assert.deepEqual(foodPicks(converted), foodPicks(old))
  assert.equal(inspect(converted), 0)
  const restored = await decodeGarden(await encodeGarden(converted))
  assert.deepEqual(restored, converted)
  const after = continueMonth(restored)
  assert.deepEqual(after, continueMonth(converted))
  assert.deepEqual(await decodeGarden(await encodeGarden(after)), after)
  assert.deepEqual(await decodeGarden(await encodeGarden(control)), control)
  assert.equal(control.day, after.day)
  assert.equal(control.resilient, undefined)
  assert.deepEqual(old, pristine)
  assert.equal(readFileSync(url, 'utf8'), input)
  const released = inspect(after)
  if (released > 0) changed++
  plots += after.beds.length
  console.log('Passed', file, '·', old.revision, 'actions ·', released, 'reserve points released')
}
assert.equal(paged, 2)
assert.ok(changed > 0, 'Expected depleted archived plots to release some reserves')
console.log(
  'Passed',
  archives.length,
  'archives,',
  paged,
  'paged histories,',
  plots,
  'plots,',
  changed,
  'gardens with release. Original and converted branches each advanced 30 days.',
)
