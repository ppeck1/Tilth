// Real v9 saves that could no longer accept even a single End Day in v0.13.
import assert from 'node:assert/strict'
import { applyCommand, advanceGarden, dateInput } from '../../src/core/index.ts'
import { advanceLimit } from '../../src/core/advance.ts'
import { decodeGarden, encodeGarden } from '../../src/storage/codec.ts'
import { original, write } from './io.mjs'

const rows = []
for (const [beds, day] of [
  [6, 986],
  [8, 867],
]) {
  const file = original('limit-' + beds + '-plots.garden')
  assert.equal(JSON.parse(file).schema, 9)
  const g = await decodeGarden(file)
  assert.equal(g.revision, 5000)
  assert.equal(g.day, day)
  assert.equal(g.beds.length, beds)
  assert.ok(!g.longevity)
  assert.ok(advanceLimit(g) >= 1, 'End day must be available after import')
  for (const edition of [13, 18, 19]) {
    const upgrade = edition > 13
    let current = upgrade
      ? applyCommand(applyCommand(g, { type: 'longevity', id: 'upgrade' }), {
          type: 'stewardship',
          id: 'upgrade.18',
        })
      : g
    if (edition === 19) current = applyCommand(current, { type: 'resilient', id: 'upgrade.19' })
    assert.equal(!!current.longevity, upgrade)
    assert.equal(!!current.stewardship, upgrade)
    assert.equal(!!current.resilient, edition === 19)
    const end = { type: 'endDay', id: 'continue' }
    current = applyCommand(current, end)
    assert.equal(applyCommand(current, end), current, 'duplicate delivery must be idempotent')
    assert.equal(current.day, day + 1)
    // Cross the old replay limit as well as the old action limit.
    while (current.day < 1097) {
      const out = advanceGarden(
        current,
        Math.min(advanceLimit(current), 1097 - current.day),
        [],
        (d) => 'more.' + d,
      )
      current =
        out.garden.day === current.day
          ? advanceGarden(current, 1, [], (d) => 'more.' + d).garden
          : out.garden
    }
    assert.equal(current.revision, 5000 + 2 * Number(upgrade) + Number(edition === 19) + 1097 - day)
    assert.deepEqual(current.commands.slice(0, g.commands.length), g.commands)
    assert.deepEqual(current.journal.slice(0, g.journal.length), g.journal)
    const backup = await encodeGarden(current)
    const reloaded = await decodeGarden(backup)
    assert.deepEqual(reloaded, current)
    assert.equal(advanceGarden(reloaded, 1, [], () => 'still.playable').garden.day, 1098)
    const row = {
      beds,
      edition,
      upgrade,
      before: dateInput(day),
      after: dateInput(current.day),
      used: current.revision,
      advanceLimit: advanceLimit(reloaded),
      bytes: Buffer.byteLength(backup),
    }
    rows.push(row)
    console.log(row)
  }
}
write('recovery.json', rows)
