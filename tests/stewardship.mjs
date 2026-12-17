import { createGarden, applyCommand } from '../src/core/engine.ts'
import assert from 'node:assert/strict'
import { checkVisit } from './visit.mjs'
import { pullRoot } from './gestures.mjs'
await checkVisit(async ({ page, act, choose, close, panel, btn, see, shot, tap, width, touch }) => {
  await page.goto('http://127.0.0.1:5176/')
  await act('demo')
  await see('More flowers or saved seeds?')
  await shot('garden-choices')
  await choose('visit-5')
  await choose('welcome')
  await see('Kept in your garden book')
  assert.equal(await btn('welcome').count(), 0)
  await close()
  await act('yard-bed-4')
  await choose('harvest')
  await pullRoot(page, touch)
  await panel.waitFor({ state: 'hidden' })
  await act('nursery')
  await choose('basket')
  await see(/g picked · \d+ g usable/)
  await close()
  await act('phone')
  await choose('phone-calendar')
  await choose('phone-year')
  await tap(panel.getByText('Season by season'))
  await see(/decision to keep a volunteer/)
  await see(/g picked · \d+ g usable/)
  await shot('season-book')
  await close()
  await act('yard-bed-2')
  await choose('soil')
  await choose('lab')
  await see('Report due')
  await close()
  await act('menu')
  await choose('title')
  await act('new')
  await see('Living Garden')
  assert.equal(await panel.locator('select[name=seasonRules]').isVisible(), false)
  await shot('living')
  await choose('begin')
  await panel.waitFor({ state: 'hidden' })
  await act('yard-plan')
  await tap(panel.getByRole('button', { name: 'Place bed' }))
  await choose('free')
  await choose('plant0')
  await see('Sow ½ in deep')
  await choose('confirm-plant')
  await see('Add planting')
  await close()
  await act('rest')
  await choose('time-attention')
  await choose('rest')
  await panel.locator('.time-warning').waitFor()
  await shot('gardening-stop')
  await close()
  await act('menu')
  assert.equal(await btn('stewardship').count(), 0)
  await choose('save')
  await panel.waitFor({ state: 'hidden' })
  await page.reload()
  await act('resume')
  await act('phone')
  await choose('phone-plots')
  await see(/Cherry Belle/)
  await see(/Last entry/)
  await shot('garden-record')
  await close()
  await act('menu')
  await choose('title')
  await act('new')
  await tap(panel.locator('.season-settings summary'))
  await panel.locator('select[name=seasonRules]').selectOption('classic')
  await choose('begin')
  await panel.waitFor({ state: 'hidden' })
  await act('menu')
  await choose('stewardship')
  await choose('copy')
  await panel.waitFor({ state: 'hidden' })
  await act('menu')
  assert.equal(await btn('stewardship').count(), 0)
  await choose('load')
  await panel.locator('article').first().waitFor()
  assert.equal(await panel.locator('article').count(), 3)
  console.log(
    'Passed volunteer, weighed food, seasonal memory, lab, home sow and reload, copy upgrade at ' + width,
  )
})

// Read the basic and lab report after an amendment. A sensor cannot rewrite either.
let g = createGarden({
  worldId: 'sample-lab',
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
await checkVisit(async ({ visit, act, choose, close, tap, panel, see, shot, width }) => {
  await visit(g)
  await act('yard-bed-0')
  await choose('soil')
  await see('Soil temperature')
  await tap(panel.getByText(/Basic sample ·/))
  assert.match(await panel.innerText(), /pH about/)
  assert.doesNotMatch(await panel.innerText(), /available N points|Microbial activity/)
  await tap(panel.getByText(/Lab analysis ·/))
  await see('120 available N points')
  await shot('lab')
  await tap(panel.locator('.simulation-ledger>summary'))
  await see('126 available N points')
  await close()
  await act('phone')
  await choose('phone-plots')
  await tap(panel.locator('.phone-soil > summary'))
  await see('Soil temperature')
  await tap(panel.getByText(/Lab analysis ·/))
  await see('120 available N points')
  await shot('phone-lab')
  console.log('Dated lab and basic reports, separate game ledger and phone passed ' + width)
})
