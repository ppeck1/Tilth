// Exercise the equipment loop entirely through visible controls. Each route
// starts from an empty browser and restores its backup in a second profile.
import assert from 'node:assert/strict'
import { waterByCan } from './watering.mjs'
import { buffer } from 'node:stream/consumers'
import { chromium } from 'playwright-core'

const origin = 'http://127.0.0.1:5176/'
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const failure = Promise.withResolvers()

async function open(viewport, touch) {
  const context = await browser.newContext({ viewport, hasTouch: touch, reducedMotion: 'reduce' })
  const page = await context.newPage()
  await page.context().addInitScript(() => localStorage.setItem('tilth:skipNotice', '1'))
  page.setDefaultTimeout(7000)
  page.on('pageerror', failure.reject)
  page.on('response', (response) => {
    if (response.status() >= 400)
      failure.reject(new Error(response.status() + ' loading ' + response.url()))
  })
  const hud = page.locator('#interface')
  const panel = page.locator('#panel[open]')
  const press = (target) => (touch ? target.tap() : target.click())
  const act = (key) => press(hud.locator('[data-do="' + key + '"]'))
  const button = (key) => panel.locator('section [data-do="' + key + '"]')
  const choose = (key) => press(button(key))
  const see = (value) => panel.getByText(value).first().waitFor()
  const closed = () => panel.waitFor({ state: 'hidden' })
  async function leave() {
    const usingComputer = await panel.evaluate((el) => el.classList.contains('computer'))
    await press(panel.locator('header [data-do=close]'))
    if (usingComputer) await choose('yard')
    await closed()
  }
  async function backup() {
    await act('menu')
    const [file] = await Promise.all([page.waitForEvent('download'), choose('download')])
    const data = await buffer(await file.createReadStream())
    await leave()
    return { data, garden: JSON.parse(data).garden }
  }
  async function shot(name) {
    if (process.env.TILTH_SCREENSHOTS)
      await page.screenshot({ path: '.local/v6-' + name + '-' + viewport.width + '.png' })
  }
  await page.goto(origin)
  return { context, page, hud, panel, press, act, button, choose, see, closed, leave, backup, shot }
}

async function walk(viewport, touch) {
  const { context, page, hud, panel, press, act, button, choose, see, closed, leave, backup, shot } =
    await open(viewport, touch)
  const threshold = panel.locator('[name=mode] option[value=threshold]')
  const below = panel.locator('[name=below]')
  const pending = panel.locator('.pending-report')
  const meter = panel.locator('.phone-meter-live')
  const history = panel.locator('table.phone-watering tbody tr')
  const live = panel.locator('.live-reading')
  const sample = panel.locator('.sample-report')

  // A repeat action can still be visible while its save is in progress.
  async function refresh(key) {
    const previous = await button(key).elementHandle()
    await choose(key)
    await previous.waitForElementState('hidden')
  }
  async function nextMorning(day) {
    await act('rest')
    await choose('rest')
    await hud.getByText('Spring ' + day, { exact: true }).waitFor()
    if (await panel.isVisible()) {
      await see('Good morning')
      await leave()
    }
    assert.equal(await hud.locator('.money b').innerText(), '155')
  }
  async function unmeasured() {
    assert.doesNotMatch(
      await panel.innerText(),
      /\d+(?:\.\d+)?\s*(?:mm\b|(?:available\s+)?N points)|seedbed estimate|growth days/i,
    )
    assert.equal(await panel.locator('.soil-reading, .phone-meter-live, .phone-watering').count(), 0)
  }
  async function soilOnPhone(points) {
    await act('phone')
    await choose('phone-plots')
    await press(panel.locator('.phone-soil > summary'))
    assert.equal(await live.locator('b').innerText(), points + ' available N points')
  }
  async function reading(total, seedbed, root) {
    assert.equal(await meter.locator('.phone-line strong').first().innerText(), total + ' mm')
    assert.deepEqual(await meter.locator('.phone-layer span').allInnerTexts(), [
      seedbed + ' / 4 mm',
      root + ' / 7 mm',
    ])
  }

  await act('new')
  await page.getByLabel('Garden name').fill('Soil diary')
  await page.getByLabel('Home region').selectOption('orlando')
  await page.getByLabel('Soil texture').selectOption('clay')
  await page.locator('.season-settings summary').click()
  await page.locator('[name=seasonRules]').selectOption('classic')
  await choose('begin')
  await closed()
  await act('yard-plan')
  await press(panel.getByRole('button', { name: 'Place bed' }))
  await choose('free')
  await choose('plant0')
  await choose('confirm-plant')
  await see('Add planting')
  await see('The surface feels dry.')
  await unmeasured()
  await shot('bare-plot')
  await waterByCan(page)
  await see('Water again')
  await unmeasured()
  await choose('soil')
  await unmeasured()
  assert.equal(await button('sample').count(), 0)
  await choose('back')
  await choose('routine')
  assert.ok(await threshold.isDisabled())
  assert.equal(await below.count(), 0)
  await choose('back')
  await choose('meter')
  await panel.locator('.phone-meter-locked').waitFor()
  await unmeasured()
  await choose('phone-plots')
  await press(panel.locator('.phone-soil > summary'))
  await unmeasured()
  await choose('phone-water')
  await choose('guide-water')
  await see('Should I water today?')
  await shot('watering-guide')
  await leave()

  await act('yard-house')
  await choose('computer')
  await see('Garden computer')
  assert.equal(await panel.locator('.pc-shortcuts button').count(), 5)
  await shot('store')
  await choose('shop')
  await see('Cherry Belle')
  await choose('store')
  const items = ['meter', 'kit', 'sensor', 'drip', 'castings']
  for (const [i, item] of items.entries()) {
    await choose('hardware')
    if (!i) await shot('hardware')
    await choose('view-' + item)
    await choose('buy')
    await see('My orders')
    assert.equal(await panel.locator('article').filter({ hasText: 'Due March 21' }).count(), i + 1)
    await choose('store')
  }
  await leave()
  assert.equal(await hud.locator('.money b').innerText(), '155')
  await act('phone')
  await choose('phone-water')
  await see('On its way to the shed tomorrow.')
  await unmeasured()
  await leave()
  await act('yard-shed')
  await choose('orders')
  assert.equal(await panel.locator('article').filter({ hasText: 'Due March 21' }).count(), 5)
  await choose('room')
  await choose('tools')
  assert.equal(await button('meter').count(), 0)
  await choose('room')
  await choose('yard')
  await closed()

  await nextMorning(2)
  await act('yard-shed')
  await see('Inside the shed')
  await panel.locator('section[data-near=seeds]').waitFor()
  await shot('shed')
  if (touch) {
    const area = await panel.locator('.room canvas').boundingBox()
    await page.touchscreen.tap(area.x + area.width * 0.3, area.y + area.height * 0.875)
    await panel.locator('section[data-near=tools]').waitFor()
    await choose('tools')
  } else {
    await page.keyboard.down('ArrowRight')
    await panel.locator('section[data-near=tools]').waitFor()
    await page.keyboard.up('ArrowRight')
    await page.keyboard.press('e')
  }
  await see('Tool rack')
  await see('Vermicompost')
  await shot('tools')
  await choose('meter')
  await reading(3, 2, 1)
  assert.equal(await history.count(), 2)
  await leave()
  const delivery = (await backup()).garden
  assert.deepEqual(delivery.stock, Object.fromEntries(items.map((item) => [item, 1])))
  assert.deepEqual(
    delivery.purchases.map((order) => order.status),
    items.map(() => 'delivered'),
  )

  await act('yard-bed-0')
  await choose('soil')
  await refresh('sample')
  assert.match(await pending.innerText(), /Sample taken March 21 · Year 1/)
  assert.match(await pending.innerText(), /Report due March 23 · Year 1/)
  await refresh('castings')
  await refresh('compost')
  await unmeasured()
  await refresh('equip-sensor')
  assert.equal(await live.locator('b').innerText(), '126 available N points')
  await choose('back')
  await choose('routine')
  await press(panel.locator('.time-lines summary'))
  await refresh('equip-drip')
  assert.ok(await threshold.isEnabled())
  await panel.locator('[name=mode]').selectOption('threshold')
  await below.selectOption('10')
  await choose('save-routine')
  await see('Add planting')
  await leave()

  // Sample was sealed before the castings and two nights of compost release.
  await nextMorning(3)
  await soilOnPhone(129)
  await pending.waitFor()
  assert.equal(await sample.count(), 0)
  await leave()
  await nextMorning(4)
  await soilOnPhone(132)
  await press(sample.locator('> summary'))
  assert.match(await sample.innerText(), /Sample · March 21 · Year 1/)
  assert.match(await sample.innerText(), /Reported March 23 · Year 1/)
  assert.match(await sample.innerText(), /20% sand, 25% silt, 55% clay/)
  assert.equal(await sample.locator('b').innerText(), '120 available N points')
  await shot('soil-reports')
  await choose('phone-water')
  await reading(5, 2, 3)
  for (const yesterday of [1, 2])
    assert.equal(await history.nth(yesterday).locator('td').nth(1).innerText(), '3 mm')
  await shot('meter')
  await leave()

  // Two waterlogged nights pause development despite the automatic routine.
  for (const day of [4, 5]) {
    await act('yard-bed-0')
    for (let i = 0; i < 3; i++) await waterByCan(page)
    assert.ok(await button('water').isDisabled())
    await see('Water is pooling on the surface.')
    await choose('meter')
    assert.equal(await history.first().locator('td').first().innerText(), '18 mm')
    if (day === 4) {
      await reading(23, 4, 7)
      assert.equal(await meter.locator('.phone-line b').last().innerText(), '12 mm')
      await shot('pooling')
    }
    await leave()
    await nextMorning(day + 1)
  }
  const saved = await backup()
  const bed = saved.garden.beds[0]
  assert.equal(bed.wetDays, 2)
  assert.equal(bed.plants[0].progress, 4)
  assert.equal(bed.nutrition.available, 132)
  assert.equal(bed.nutrition.compost, 24)
  assert.ok(bed.sensor && bed.drip)
  assert.deepEqual(saved.garden.stock, { meter: 1, kit: 0, sensor: 0, drip: 0, castings: 0 })
  await context.close()

  const fresh = await open(viewport, touch)
  await fresh.act('load')
  const [file] = await Promise.all([fresh.page.waitForEvent('filechooser'), fresh.choose('import')])
  await file.setFiles({ name: 'soil.garden', mimeType: 'application/json', buffer: saved.data })
  await fresh.see('Review garden')
  await fresh.choose('confirm')
  await fresh.closed()
  assert.deepEqual((await fresh.backup()).garden, saved.garden)
  // Taking the sensor back to the rack must leave the older sample intact.
  await fresh.act('yard-shed')
  await fresh.choose('tools')
  await fresh.choose('sensor')
  await fresh.choose('plot-0')
  await fresh.see('Tool rack')
  await fresh.leave()
  await fresh.act('yard-bed-0')
  await fresh.choose('soil')
  assert.equal(await fresh.panel.locator('.live-reading').count(), 0)
  await fresh.press(fresh.panel.locator('.sample-report > summary'))
  await fresh.see('120 available N points')
  await fresh.leave()

  // A second meter would be redundant. Other orders can still be cancelled
  // from the delivery board before the next morning.
  await fresh.act('yard-house')
  for (const key of ['computer', 'hardware', 'view-meter']) await fresh.choose(key)
  assert.ok(await fresh.button('buy').isDisabled())
  for (const key of ['hardware', 'view-mesh', 'buy']) await fresh.choose(key)
  await fresh.see('My orders')
  await fresh.leave()
  assert.equal(await fresh.hud.locator('.money b').innerText(), '141')
  await fresh.act('yard-shed')
  await fresh.choose('orders')
  await fresh.press(fresh.panel.getByRole('button', { name: 'Cancel & refund' }))
  await fresh.see('Refunded')
  await fresh.leave()
  assert.equal(await fresh.hud.locator('.money b').innerText(), '155')
  await fresh.context.close()
  console.log('Equipment walkthrough passed at ' + viewport.width + ' px')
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
      console.error((await page.locator('body').innerText()).slice(-1200))
  throw error
} finally {
  await browser.close()
}
