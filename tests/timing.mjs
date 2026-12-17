// Exercise a row crossing from one square to another, then return to a
// particular group for thinning. All evidence comes from public controls or
// the same private backup a player can download.
import assert from 'node:assert/strict'
import { waterByCan } from './watering.mjs'
import { swipeAcross } from './gestures.mjs'
import { buffer } from 'node:stream/consumers'
import { chromium } from 'playwright-core'

const browser = await chromium.launch({ channel: 'chrome', headless: true })
const failure = Promise.withResolvers()

async function walk(viewport, touch) {
  const context = await browser.newContext({ viewport, hasTouch: touch, reducedMotion: 'reduce' })
  const page = await context.newPage()
  await page.context().addInitScript(() => localStorage.setItem('tilth:skipNotice', '1'))
  page.setDefaultTimeout(7000)
  page.on('pageerror', failure.reject)
  page.on('response', (response) => {
    if (response.status() >= 400)
      failure.reject(new Error(response.status() + ' loading ' + response.url()))
  })
  const panel = page.locator('#panel[open]')
  const hud = page.locator('#interface')
  const press = (target) => (touch ? target.tap() : target.click())
  const act = (key) => press(hud.locator('[data-do="' + key + '"]'))
  const button = (key) => panel.locator('section [data-do="' + key + '"]')
  const choose = (key) => press(button(key))
  const field = (key) => panel.locator('[name="' + key + '"]')
  const see = (text) => panel.getByText(text).first().waitFor()
  const square = field('plotSquare')
  const zoom = panel.locator('[data-map-zoom]')
  const map = panel.locator('.plot-surface.zoomed')
  const options = panel.locator('[data-plant-picker] option')
  async function leave() {
    await press(panel.locator('header [data-do=close]'))
    await panel.waitFor({ state: 'hidden' })
  }
  async function backup() {
    await act('menu')
    const [file] = await Promise.all([page.waitForEvent('download'), choose('download')])
    const data = await buffer(await file.createReadStream())
    await leave()
    return JSON.parse(data).garden
  }
  async function shot(name) {
    if (process.env.TILTH_SCREENSHOTS)
      await page.screenshot({ path: '.local/v7-' + name + '-' + viewport.width + '.png' })
  }

  await page.goto('http://127.0.0.1:5176/')
  await act('new')
  await page.getByLabel('Home region').selectOption('orlando')
  await page.getByLabel('Soil texture').selectOption('loam')
  await page.locator('.season-settings summary').click()
  await page.locator('[name=seasonRules]').selectOption('classic')
  await choose('begin')
  await panel.waitFor({ state: 'hidden' })
  await act('rest')
  await choose('time-date')
  await field('until').fill('2026-03-25')
  await choose('rest')
  await see('Good morning')
  await leave()
  await act('yard-plan')
  await press(panel.getByRole('button', { name: 'Place bed' }))
  await choose('free')
  await square.selectOption('B2')
  await map.waitFor()
  await see('No plants in this square')
  await choose('plant0')
  await field('plantWhen').waitFor()
  assert.equal(await square.inputValue(), 'B2')
  assert.equal(await field('xIn').inputValue(), '18')
  assert.equal(await field('yIn').inputValue(), '18')
  const rect = await map.boundingBox()
  assert.ok(Math.abs(rect.width - rect.height) < 2)
  const position = { x: (rect.width * 3.5) / 12, y: (rect.height * 6.5) / 12 }
  if (touch) await map.tap({ position })
  else await map.click({ position })
  assert.equal(await field('xIn').inputValue(), '15')
  assert.equal(await field('yIn').inputValue(), '18')
  await field('xIn').fill('23')
  await map.press('ArrowRight')
  assert.equal(await square.inputValue(), 'C2')
  await map.press('ArrowLeft')
  assert.equal(await square.inputValue(), 'B2')
  await field('count').selectOption('3')
  await field('plantWhen').selectOption('midday')
  await see(/Bare soil dries/)
  assert.match(await panel.locator('#sow-summary').innerText(), /½ in deep · Midday/)
  await shot('sow-square')
  await choose('plant-next')
  await see('1 hole saved')
  assert.equal(await square.inputValue(), 'C2')
  assert.equal(await field('xIn').inputValue(), '25')
  assert.equal(await field('plantWhen').inputValue(), 'midday')
  await field('count').selectOption('2')
  await field('plantWhen').selectOption('evening')
  await choose('confirm-plant')
  await field('waterWhen').waitFor()
  assert.equal(await square.inputValue(), 'C2')
  assert.equal(await options.count(), 2)
  await press(zoom)
  assert.equal(await square.inputValue(), 'all')
  assert.equal(await options.count(), 5)
  await field('waterWhen').selectOption('midday')
  await see(/Some water will evaporate/)
  await waterByCan(page)
  await see('Water again')
  await choose('routine')
  await field('mode').selectOption('assisted')
  await field('routineWhen').selectOption('evening')
  await choose('save-routine')
  await see('Assisted · Evening')
  await leave()
  await act('rest')
  await choose('time-7')
  await choose('rest')
  await see(/Check spacing and thinning/)
  await see(/Plot 1 · Evening/)
  await choose('time-bed')
  await see('Thin seedlings')
  await press(zoom)
  await map.waitFor()
  assert.equal(await square.inputValue(), 'B2')
  assert.equal(await options.count(), 3)
  assert.equal(await map.locator('.plot-marker:visible').count(), 1)
  await press(map.locator('.plot-marker:visible'))
  assert.equal(await square.inputValue(), 'B2')
  await shot('thin-square')
  await choose('thin')
  await swipeAcross(page, touch, panel.getByRole('button', { name: 'Snip seedling #1' }))
  await see('2 stems left')
  await swipeAcross(page, touch, panel.getByRole('button', { name: 'Snip seedling #3' }))
  await see('One stem left')
  await choose('back')
  await map.waitFor()
  assert.equal(await square.inputValue(), 'B2')
  assert.equal(await options.count(), 1)
  assert.equal(await button('thin').count(), 0)
  await square.selectOption('C2')
  await see('Thin seedlings')
  assert.equal(await options.count(), 2)
  await press(zoom)
  assert.equal(await options.count(), 3)
  await leave()
  const saved = await backup()
  assert.deepEqual(
    saved.beds[0].plants.map((p) => [p.xIn, p.yIn, p.when, p.seedIndex]),
    [
      [23, 18, 'midday', 2],
      [25, 18, 'evening', 1],
      [25, 18, 'evening', 2],
    ],
  )
  const pours = saved.journal.filter((e) => e.type === 'water')
  assert.deepEqual(
    pours.map((e) => [e.when, e.applied, e.delivered]),
    [
      ['midday', 6, 5],
      ['evening', 6, 6],
      ['evening', 6, 6],
      ['evening', 6, 6],
    ],
  )
  await page.reload()
  await act('resume')
  await panel.waitFor({ state: 'hidden' })
  assert.deepEqual(await backup(), saved)
  await context.close()
  console.log('Plot zoom, day parts and selective thinning passed at ' + viewport.width + ' px')
}

try {
  await Promise.race([
    (async () => {
      await walk({ width: 1280, height: 800 }, false)
      await walk({ width: 390, height: 844 }, true)
    })(),
    failure.promise,
  ])
} catch (error) {
  for (const context of browser.contexts())
    for (const page of context.pages())
      console.error((await page.locator('body').innerText()).slice(-1300))
  throw error
} finally {
  await browser.close()
}
