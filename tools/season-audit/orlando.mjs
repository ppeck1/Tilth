// Optional follow-up. Reuse the original weather worlds, flower draws and
// annual care, changing only when the nursery starts are ordered and planted.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { run } from './gardens.mjs'
import { output, write } from './io.mjs'
const rows = JSON.parse(readFileSync(output('runs.json'), 'utf8')).filter(
  (r) => r.region === 'orlando' && r.care === 'rescue',
)
assert.equal(rows.length, 12)
const details = []
for (const day of ['08-20', '09-03', '09-17']) {
  const plants = []
  for (const base of rows) {
    const next = day === '08-20' ? base : await run('orlando', base.index, 'rescue', false, day)
    const fruit = (r) => r.plants.filter((p) => p.bedId === 'fruit')
    const trials = fruit(next)
    assert.deepEqual(
      trials.map((p) => p.id),
      fruit(base).map((p) => p.id),
    )
    assert.equal(trials.length, 6)
    for (const p of trials)
      plants.push({
        world: base.index,
        id: p.id,
        fruit: p.fruits,
        grams: p.grams ?? 0,
        usable: p.usable ?? 0,
        exit: p.exit,
        loss: p.loss,
        set: p.set,
      })
  }
  const totals = {
    date: day,
    starts: plants.length,
    fruiting: plants.filter((p) => p.fruit > 0).length,
    fruit: plants.reduce((s, p) => s + p.fruit, 0),
    grams: plants.reduce((s, p) => s + p.grams, 0),
    usable: plants.reduce((s, p) => s + p.usable, 0),
    exits: {},
  }
  for (const p of plants) totals.exits[p.exit] = (totals.exits[p.exit] ?? 0) + 1
  console.log(totals)
  details.push({ ...totals, plants })
}
write('orlando.json', details)
