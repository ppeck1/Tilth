// Every app stays inside the same monitor. Orders are the source of truth for email.
import assert from 'node:assert/strict'
import { checkVisit } from './visit.mjs'

await checkVisit(async ({ page, width, touch, hud, panel, btn, tap, act, choose, see, shot }) => {
  await page.goto('http://127.0.0.1:5176/')
  await act('demo')
  await choose('yard')
  await act('yard-house')
  await choose('computer')
  await see('Garden computer')
  const box = await panel.boundingBox()
  const letters = panel.locator('.pc-letter')
  const originalBalance = await hud.locator('.money b').innerText()
  const frame = async (expected = box) => {
    assert.deepEqual(await panel.boundingBox(), expected)
    assert.equal(await panel.evaluate((el) => el.classList.contains('computer')), true)
    assert.deepEqual(
      await panel.evaluate((el) =>
        [el, ...el.querySelectorAll('section,.pc-scroll,.pc-shortcuts,.pc-window')]
          .filter((e) => e.scrollWidth > e.clientWidth + 1)
          .map((e) => e.className || e.tagName),
      ),
      [],
      'unexpected horizontal overflow',
    )
    assert.equal(await panel.locator('[data-do=yard],[data-do=room],[data-do^=field-plot-]').count(), 0)
    assert.equal(
      await panel.locator('.pc-taskbar strong').innerText(),
      await hud.locator('.money b').innerText(),
    )
  }
  assert.equal(await panel.locator('.pc-shortcuts button').count(), 5)
  await page.keyboard.press('Escape')
  if (touch) await page.touchscreen.tap(1, 1)
  else await page.mouse.click(1, 1)
  await frame()
  await shot('computer-desktop')

  await choose('computer-guide')
  await shot('computer-guide')
  await panel.getByRole('searchbox').fill('Cherry Belle')
  await choose('plant.cherry-belle')
  await choose('here')
  assert.ok(await panel.locator('.field-plots b').count())
  assert.equal(await panel.locator('.field-plots button').count(), 0)
  await frame()
  await choose('store')
  await choose('stall')
  await shot('computer-stall')
  await choose('offer-0')
  await see('Confirm sale')
  await frame()
  await choose('cancel')
  await choose('store')
  await choose('shop')
  await shot('computer-nursery')
  await choose('italian-roma-bush-start')
  await panel.locator('#quantity').selectOption('2')
  await panel.locator('#delay').selectOption('5')
  await choose('card')
  await frame()
  await choose('back')
  assert.equal(await panel.locator('#quantity').inputValue(), '2')
  assert.equal(await panel.locator('#delay').inputValue(), '5')
  await frame()
  await choose('buy')
  await see('My orders')
  assert.match(await letters.first().innerText(), /2 × Italian Roma Bush.*Live start/)
  assert.ok(await panel.locator('.pc-delivered').count())
  await frame()
  await choose('store')
  await choose('hardware')
  await choose('view-seedBag')
  await frame()
  await choose('buy')
  await see('My orders')
  assert.match(await letters.first().innerText(), /Seed-catching bag/)
  assert.equal(await panel.locator('.pc-pending').count(), 2)
  await frame()
  await shot('computer-mail')
  await tap(letters.first().getByRole('button', { name: 'Cancel & refund' }))
  await see('Refunded')
  await frame()
  await choose('store')
  assert.match(await btn('orders').innerText(), /1/)
  await tap(panel.locator('header [data-do=close]'))
  await see('Inside the house')
  await choose('computer')
  await choose('orders')
  assert.match(await letters.first().innerText(), /Refunded/)
  assert.equal(await panel.locator('.pc-pending').count(), 1)
  await frame()
  await choose('store')

  if (touch) {
    for (const viewport of [
      { width: 320, height: 568 },
      { width: 844, height: 390 },
    ]) {
      await page.setViewportSize(viewport)
      const resized = await panel.boundingBox()
      assert.ok(resized.width <= viewport.width && resized.height <= viewport.height)
      await frame(resized)
      await choose('computer-guide')
      await frame(resized)
      await choose('store')
      await choose('hardware')
      await choose('view-balanced')
      await frame(resized)
      await choose('store')
    }
  }
  await choose('orders')
  await page.keyboard.press('Escape')
  await see('My orders')
  await tap(letters.nth(1).getByRole('button', { name: 'Cancel & refund' }))
  await letters
    .nth(1)
    .getByText(/Refunded/)
    .waitFor()
  assert.equal(await panel.locator('.pc-pending').count(), 0)
  assert.equal(await panel.locator('.pc-taskbar strong').innerText(), originalBalance)
  await choose('store')
  assert.equal(await panel.locator('.pc-badge').count(), 0)
  await choose('orders')
  await tap(panel.locator('header [data-do=close]'))
  await see('Inside the house')
  console.log('Desktop shortcuts, orders, receipts and device boundary passed at ' + width + ' px')
})
