import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { dateLabel, validateGarden, openHeads, visitors } from '../src/core/index.ts'
import { encodeGarden, decodeGarden } from '../src/storage/codec.ts'
import { days } from '../tests/flowering.ts'
import { cover } from '../tests/scouting.ts'
import {
  cuttingGarden,
  faded,
  sowFlowers,
  tend,
  twoForSeed,
  trim,
  zinnia,
} from '../tests/cuttingGarden.ts'

for (const region of ['orlando', 'columbus']) {
  const start = sowFlowers(region)
  const first = faded(start)
  const rows = []
  console.log(
    region,
    '· outdoors in loam · assisted watering · sown',
    dateLabel(start.day),
    '· first bloom',
    dateLabel(zinnia(first).readyDay),
    '· six faded',
    dateLabel(first.day),
  )
  for (const [decision, branch] of Object.entries({
    'Leave all': first,
    'Tag two, remove four': twoForSeed(first),
    'Remove all': trim(first),
    'Mesh, leave all': faded(cover(start)),
  })) {
    let g = branch,
      beeDays = 0
    for (let i = 0; i < 25; i++) {
      if (visitors(g).bees) beeDays++
      g = days(g, 1)
    }
    const heads = zinnia(g).heads
    const dry = heads.filter((h) => h.stage === 'dry')
    for (const h of dry) g = tend(g, h.id, 'collect')
    validateGarden(g)
    rows.push({
      decision,
      day: dateLabel(g.day),
      dry: dry.length,
      seeds: g.lots.filter((l) => l.source === 'saved').reduce((n, l) => n + l.remaining, 0),
      newBlooms: g.journal.filter((e) => e.milestone === 'bloom' && e.day > branch.day).length,
      open: openHeads(zinnia(g)),
      beeDays,
    })
  }
  console.table(rows)
}
if (process.argv.includes('--example')) {
  const g = cuttingGarden()
  assert.ok(openHeads(g.beds[1].plants[0]) > 0)
  const text = await encodeGarden(g)
  assert.deepEqual(await decodeGarden(text), g)
  await mkdir('.local', { recursive: true })
  const file = '.local/Tilth-The-Cutting-Garden-v10.garden'
  await writeFile(file, text)
  console.log('Verified two-plot garden saved to ' + file)
}
