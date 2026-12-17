import assert from 'node:assert/strict'
import { checkVisit } from './visit.mjs'
import { trialGarden } from './squash.ts'
import { stroke, cutTruss } from './gestures.mjs'
await checkVisit(
  async ({ page, width, touch, panel, btn, visit, act, choose, see, shot, close, tap }) => {
    await visit(trialGarden())
    await act('yard-bed-0')
    await choose('squash-trial')
    await choose('squash-start')
    await see('Buds · Opens')
    const skip = async () => {
      await close()
      await act('rest')
      await choose('time-7')
      await choose('rest')
      await choose('time-bed')
      await choose('squash-trial')
    }
    await skip()
    await see('Drag the brush')
    await shot('squash-bloom')
    const male = panel.locator('[data-point="0"]'),
      female = panel.locator('[data-point="1"]')
    await tap(male)
    await stroke(page, touch, [female, male])
    await see('Try again')
    assert.equal(await panel.locator('.hand-point').count(), 2)
    await stroke(page, touch, [male, female])
    await see('Hand pollination recorded')
    await skip()
    await see('Ready to cut')
    await shot('squash-harvest')
    await tap(male)
    await see('Still attached')
    await cutTruss(page, touch)
    await see('One zucchini picked')
    await choose('squash-finish')
    await btn('squash-trial').waitFor()
    assert.equal(await btn('squash-trial').count(), 1)
    await close()
    await act('phone')
    await see('Cut one tender zucchini')
    console.log('Brush pollination and squash harvest passed at ' + width + ' px')
  },
)
