// The phone can read the garden and write messages or notes. Physical work happens outside.
import assert from 'node:assert/strict'
import { checkVisit } from './visit.mjs'
import { practiceGarden } from '../src/core/index.ts'

await checkVisit(async ({ page, width, panel, btn, act, choose, see, close, shot, tap, visit }) => {
  await visit(practiceGarden())
  await act('phone')
  const box = await panel.boundingBox()
  const content = panel.locator('.phone-content')
  const checkDevice = async () => {
    assert.deepEqual(await panel.boundingBox(), box)
    assert.equal(await panel.locator('header [data-do="close"]').count(), 1)
    assert.equal(await content.evaluate((e) => e.scrollWidth <= e.clientWidth + 1), true)
    for (const key of [
      'close',
      'yard',
      'log-plot',
      'phone-inspect',
      'phone-tend',
      'phone-routine',
      'open-thinning',
      'tray',
      'cuttings',
    ]) {
      assert.equal(await btn(key).count(), 0, key)
    }
  }
  await checkDevice()
  await page.keyboard.press('Escape')
  await page.mouse.click(2, 2)
  await checkDevice()
  await choose('phone-messages')
  await see('Active chats')
  assert.deepEqual(await panel.locator('.phone-chats b').allTextContents(), ['Ruth', 'Sam'])
  await checkDevice()
  await shot('phone-messages')
  await choose('phone-contact-0')
  assert.equal(await btn('phone-send-2').count(), 0)
  await choose('phone-send-0')
  await see('My first radishes')
  await checkDevice()
  await shot('phone-chat')
  await choose('phone-inbox')
  await choose('phone-contact-1')
  assert.equal(await btn('phone-send-1').count(), 0)
  await choose('phone-send-3')
  await see('Try the magnifying glass')
  await choose('phone-messages')
  assert.deepEqual(await panel.locator('.phone-chats b').allTextContents(), ['Sam', 'Ruth'])
  await checkDevice()
  await choose('phone-plots')
  await checkDevice()
  await choose('plot-note')
  await checkDevice()
  await panel.locator('textarea').fill('Compare leaf marks tomorrow.')
  await page.keyboard.press('Escape')
  await checkDevice()
  await choose('save-note')
  await panel.locator('.plot-log').waitFor()
  await checkDevice()
  await choose('phone-card')
  await checkDevice()
  await choose('back')
  await choose('phone-water')
  await checkDevice()
  await close()
  await page.reload()
  await act('resume')
  await act('phone')
  await choose('phone-messages')
  await choose('phone-contact-0')
  await see('My first radishes')
  assert.equal(await btn('phone-send-0').count(), 0)
  assert.doesNotMatch(await content.innerText(), /magnifying glass/)
  await choose('phone-plots')
  await tap(panel.locator('.plot-log > summary'))
  await see('Compare leaf marks tomorrow.')
  await checkDevice()
  await close()
  console.log('Phone exit, messages and plot records passed at ' + width + ' px')
})
