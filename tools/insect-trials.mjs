// Follow one matched radish. Each row branches from a replayable game state.
// The printed census comes from the same one-shoot view as Inspect.
import assert from 'node:assert/strict'
import { dateLabel, validateGarden } from '../src/core/index.ts'
import { days } from '../tests/flowering.ts'
import { patch, read, cover, firstVisit, treat, log, matchedPair } from '../tests/scouting.ts'
import { encodeGarden, decodeGarden } from '../src/storage/codec.ts'
import { mkdir, writeFile } from 'node:fs/promises'

for (const region of ['orlando', 'columbus']) {
  const start = patch(region)
  const base = firstVisit(region)
  const day = base.day
  const previous = days(start, day - start.day - 1)
  const plants = {
    'Observe only': base,
    'Mesh before emergence': days(cover(start), day - start.day),
    'Mesh day before beetle': days(cover(previous), 1),
    'Mesh with beetle': cover(base),
    'Soap with beetle': treat(base, 'soap'),
    'Broad spray with beetle': treat(base, 'pyrethroid'),
  }
  console.log(region, '· March 21 · 12 x 12 in · loam · assisted watering')
  console.log('First beetle', dateLabel(day), read(base), '· observations shown as aphids/beetles')
  const rows = []
  for (const [decision, first] of Object.entries(plants)) {
    let g = first,
      curled = 0,
      peak = 0
    const row = { decision }
    for (let i = 0; i <= 24; i++) {
      const seen = read(g)
      if (seen.curled) curled++
      peak = Math.max(peak, seen.aphids)
      if ([0, 2, 5, 7, 10].includes(i)) row[dateLabel(g.day)] = seen.aphids + '/' + seen.beetles
      if (i < 24) g = log(days(g, 1))
    }
    assert.deepEqual(validateGarden(g), g)
    const ready = g.beds[0].plants[0].readyDay
    rows.push({ ...row, peak, curled, ready: ready ? dateLabel(ready) : 'later' })
  }
  console.table(rows)
}

if (process.argv.includes('--example')) {
  const pair = matchedPair()
  const text = await encodeGarden(pair)
  assert.deepEqual(await decodeGarden(text), pair)
  await mkdir('.local', { recursive: true })
  await writeFile('.local/Tilth-Under-the-Leaves-v8.garden', text)
  console.log('Verified two-plot garden saved to .local/Tilth-Under-the-Leaves-v8.garden')
}
