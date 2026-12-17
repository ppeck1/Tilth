// Bring an actual replayable crop into an isolated browser using the load
// dialog. All choices after import are made through the garden controls.
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { act as apply, mature, leaveForSeed, days } from './flowering.ts'
import { encodeGarden } from '../src/storage/codec.ts'
import { stroke, swipeAcross, cutTruss } from './gestures.mjs'

const browser = await chromium.launch({ channel: 'chrome', headless: true })
const failures = Promise.withResolvers()
async function testScreen(width) {
  const touch = width === 390
  const page = await browser.newPage({
    viewport: { width, height: touch ? 844 : 800 },
    hasTouch: touch,
    reducedMotion: 'reduce',
  })
  await page.context().addInitScript(() => localStorage.setItem('tilth:skipNotice', '1'))
  page.setDefaultTimeout(7000)
  page.on('pageerror', failures.reject)
  const hud = page.locator('#interface'),
    panel = page.locator('#panel[open]')
  const btn = (k) => panel.locator(`section [data-do="${k}"]`)
  const tap = (node) => (touch ? node.tap() : node.click())
  const act = (k) => tap(hud.locator(`[data-do="${k}"]`))
  const choose = (k) => tap(btn(k))
  const see = (txt) => panel.getByText(txt).first().waitFor()
  const close = async () => {
    await tap(panel.locator('header [data-do=close]'))
    await panel.waitFor({ state: 'hidden' })
  }
  const shot = async (k) => {
    assert.equal(
      await panel.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
      true,
      'overflow ' + k,
    )
    if (process.env.TILTH_SCREENSHOTS) await page.screenshot({ path: `.local/v7-${k}-${width}.png` })
  }
  const visit = async (g) => {
    await page.goto('http://127.0.0.1:5176/')
    await act('load')
    const [file] = await Promise.all([page.waitForEvent('filechooser'), choose('import')])
    await file.setFiles({
      name: 'seed.garden',
      mimeType: 'application/json',
      buffer: Buffer.from(await encodeGarden(g)),
    })
    await choose('confirm')
    await panel.waitFor({ state: 'hidden' })
    await act('yard-bed-0')
  }
  const radish = mature(2, false, true)
  await visit(apply(radish, { type: 'flowers' }))
  await choose('lens')
  await panel.locator('.whole-plant').waitFor()
  await see('Food harvest')
  await shot('inspect-root')
  await choose('seed-guide')
  await see('Harvest for food or for seed?')
  await close()
  await act('yard-bed-0')
  await choose('choose-seed')
  await stroke(page, touch, [[0.1, 0.5], panel.locator('.hand-point')])
  await see('Flower stalk rising')
  assert.equal(await btn('harvest').count(), 0)
  await choose('log-plot')
  await see('Logged today')
  await choose('soil')
  await choose('equip-sensor')
  await see('available P points')
  await see('available K points')
  await shot('npk')
  await choose('label-balanced')
  await see('10%')
  await shot('food-label')
  await choose('use')
  await see('Mineral feed applied')
  await choose('label-potash')
  assert.equal(await btn('use').isDisabled(), true)
  await choose('back')
  await choose('label-soap')
  await see('NPK does not apply')
  await choose('use')
  await see('Scout again')
  await close()
  await act('yard-house')
  await choose('computer')
  await choose('hardware')
  await choose('view-pyrethroid')
  await see('Permethrin')
  await shot('spray-label')
  await choose('product-guide')
  await see('Should I treat')
  await choose('back')
  await choose('buy')
  await see('My orders')
  await tap(panel.locator('header [data-do=close]'))
  await choose('yard')
  await act('phone')
  await choose('phone-guide')
  await choose('concepts')
  assert.equal(await panel.locator('.lesson-row').count(), 8)
  await choose('tilth.npk')
  await see('What do the three numbers mean?')
  await shot('concept')
  await close()
  const flowers = leaveForSeed(radish)
  await visit(days(flowers, 14))
  await close()
  await hud.getByRole('button', { name: 'Plot 1 · In bloom' }).waitFor()
  if (process.env.TILTH_SCREENSHOTS) await page.screenshot({ path: `.local/v7-flowers-${width}.png` })
  await act('yard-bed-0')
  await choose('lens')
  await see('Open flowers')
  await shot('inspect-blooms')
  await visit(days(flowers, 50))
  await choose('lens')
  await see('Dry seed pods')
  await shot('inspect-pods')
  await choose('back')
  await choose('choose-seed')
  await swipeAcross(page, touch)
  await panel.locator('[data-do=add]').waitFor()
  await close()
  await act('yard-shed')
  await choose('seeds')
  await see('6 seeds · Saved seed')
  await visit(days(mature(1, true, true), 3))
  await choose('lens')
  await see('Fully ripe')
  await shot('inspect-roma')
  await choose('back')
  await choose('choose-seed')
  await tap(panel.locator('.hand-point'))
  await see(/Still attached/)
  await swipeAcross(page, touch)
  await see(/Still attached/)
  await shot('cut-roma')
  await cutTruss(page, touch)
  await see('Cleaning and drying')
  await close()
  await act('yard-shed')
  await choose('seeds')
  await see('Roma seeds drying')
  await page.context().close()
  console.log('Passed whole-plant inspection, NPK and controls, flower and seed harvest at ' + width)
}
try {
  for (const w of [1280, 390]) await Promise.race([testScreen(w), failures.promise])
} finally {
  await browser.close()
}
