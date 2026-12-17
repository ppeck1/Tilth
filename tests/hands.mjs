import assert from 'node:assert/strict'
import { checkVisit } from './visit.mjs'
import { stroke, swipeAcross } from './gestures.mjs'
import { handsGarden } from './handsGarden.ts'
await checkVisit(async ({ page, width, touch, act, panel, visit, choose, see, shot, close, tap }) => {
  await visit(handsGarden())
  await act('yard-bed-0')
  await see('Thin seedlings')
  await shot('plot')
  await choose('thin')
  await see('3 stems left')
  await shot('stems')
  const points = panel.locator('.hand-point')
  const swipe = (locators, cancel) => stroke(page, touch, locators, cancel)
  await tap(points.first())
  await see('No stems cut')
  assert.equal(await points.count(), 3)
  await swipe([
    [0.08, 0.1],
    [0.95, 0.1],
  ])
  await see('No stems cut')
  if (touch) {
    await swipe(
      [
        [0.04, 0.65],
        [0.97, 0.65],
      ],
      true,
    )
    assert.equal(await points.count(), 3)
  }
  await swipe([
    [0.03, 0.65],
    [0.98, 0.65],
  ])
  await see('All exposed stems cut')
  assert.equal(await points.count(), 0)
  await shot('cut')
  await choose('back')
  await see('Ready to plant')
  await close()
  await act('yard-bed-1')
  await choose('prune')
  await see('Choose where the shoots')
  await shot('suckers')
  await swipe([points.first(), points.last()])
  await see('Both shoots in the shed')
  await close()
  await act('yard-bed-2')
  await choose('log-plot')
  await see('Logged today')
  await choose('lens')
  await see('3 aphids · 1 lady beetle')
  await shot('lens')
  await choose('hand-pick')
  await see('3 on the shoot')
  await shot('hand')
  await tap(points.first())
  await see('Brush across the small pale insects')
  await swipeAcross(page, touch, points.first())
  await see('2 on the shoot · 1 brushed off')
  await swipe([points.first(), points.last()])
  await see('0 on the shoot · 3 brushed off')
  await choose('back')
  await see('0 aphids · 1 lady beetle')
  await close()
  await page.reload()
  await act('resume')
  await act('yard-bed-2')
  await choose('lens')
  await see('0 aphids · 1 lady beetle')
  await close()
  await act('yard-bed-0')
  await see('Ready to plant')
  await close()
  await act('yard-shed')
  await choose('tray')
  await choose('cuttings')
  assert.equal(await panel.locator('[data-do^=refresh]').count(), 2)
  await close()
  await act('yard-house')
  await choose('computer')
  await choose('hardware')
  await choose('view-seedBag')
  await see('Seed-catching bag')
  await choose('buy')
  await see('My orders')
  await close()
  await act('rest')
  await choose('rest')
  await see('Good morning')
  await close()
  await act('yard-shed')
  await choose('tools')
  await see('Seed-catching bag · 1')
  console.log('Passed snips, two shoots, brushing, independent reload and bag delivery at', width)
})
