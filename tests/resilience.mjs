import { createGarden, applyCommand } from '../src/core/engine.ts'
import assert from 'node:assert/strict'
import { checkVisit } from './visit.mjs'

// A pre-upgrade laboratory record stays a snapshot, even on a copy.
let g = createGarden({
  worldId: 'old-soil',
  name: 'Kitchen garden',
  region: 'orlando',
  soil: 'loam',
  layout: 'plots',
  seedbeds: true,
  seasonal: true,
  living: true,
  memory: true,
  ecology: true,
  flowers: true,
  lifelike: true,
  longevity: true,
  stewardship: true,
})
function act(c, id = 's' + g.revision) {
  g = applyCommand(g, { ...c, id })
}
const bedId = 'roots'
act({ type: 'build', kind: 'native', x: 0, y: 0, rotated: false }, bedId)
for (const item of ['kit', 'kit', 'sensor', 'castings']) act({ type: 'purchase', item })
act({ type: 'endDay' })
act({ type: 'sample', bedId })
act({ type: 'equip', item: 'sensor', install: true, bedId })
act({ type: 'endDay' })
act({ type: 'endDay' })
act({ type: 'sample', bedId, lab: true })
act({ type: 'castings', bedId })
for (let i = 0; i < 4; i++) act({ type: 'endDay' })

await checkVisit(async ({ visit, act, choose, see, close, btn, tap, panel, shot, width, page }) => {
  await visit(g)
  await act('menu')
  await see('Try soil resilience')
  await choose('stewardship')
  await choose('copy')
  await panel.waitFor({ state: 'hidden' })
  await act('yard-bed-0')
  await choose('soil')
  await see('Soil temperature')
  assert.doesNotMatch(await panel.innerText(), /Slow reserve|Released to date/)
  assert.equal(await panel.locator('.sample-report').getByText('Slow reserve').count(), 0)
  await tap(panel.locator('.simulation-ledger>summary'))
  await tap(panel.locator('.simulation-ledger .report-ledger>summary'))
  await see('Slow reserve')
  await see('Released to date')
  await shot('soil-reserve')
  await close()
  await act('menu')
  assert.equal(await btn('stewardship').count(), 0)
  await choose('save')
  await panel.waitFor({ state: 'hidden' })
  await page.reload()
  await act('resume')
  await act('menu')
  assert.equal(await btn('stewardship').count(), 0)
  await choose('load')
  await panel.locator('article').first().waitFor()
  assert.equal(await panel.locator('article').count(), 2)
  console.log('Original, upgraded copy, dated lab, live ledger and reload passed ' + width)
})
