// Run npm run smoke with the local game already running. Chrome uses disposable
// profiles. The only data transferred between them is a real .garden download.
import assert from 'node:assert/strict'
import { waterByCan } from './watering.mjs'
import { swipeAcross, pullRoot, cutTruss } from './gestures.mjs'
import { buffer } from 'node:stream/consumers'
import { chromium } from 'playwright-core'

const url = 'http://127.0.0.1:5176/'
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const failure = Promise.withResolvers()

async function player(viewport = { width: 1280, height: 800 }) {
  const context = await browser.newContext({ viewport, reducedMotion: 'reduce' })
  const page = await context.newPage()
  await page.context().addInitScript(() => localStorage.setItem('tilth:skipNotice', '1'))
  page.setDefaultTimeout(6000)
  page.setDefaultNavigationTimeout(30000)
  page.on('pageerror', (error) => failure.reject(error))
  page.on('response', (response) => {
    if (response.status() >= 400)
      failure.reject(new Error(`${response.status()} loading ${response.url()}`))
  })
  const panel = page.locator('#panel[open]')
  const hud = page.locator('#interface')
  const click = (key) => hud.locator(`[data-do="${key}"]`).click()
  const choose = (key) =>
    panel.locator(`${key === 'close' ? 'header' : 'section'} [data-do="${key}"]`).click()
  const see = (text) => panel.getByText(text, { exact: true }).first().waitFor()
  const outside = () => panel.waitFor({ state: 'hidden' })
  async function status(day, coins) {
    await hud.locator('.day b').waitFor()
    assert.equal(await hud.locator('.day b').textContent(), `Spring ${day}`)
    assert.equal(
      await hud.locator('.day small').textContent(),
      new Date(Date.UTC(2026, 2, day + 19)).toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        timeZone: 'UTC',
      }) + ' · Year 1',
    )
    assert.equal(await hud.locator('.money b').textContent(), String(coins))
    assert.equal((await hud.locator('.save-state').textContent()).trim(), 'Saved locally')
  }
  async function start(name, region = 'columbus') {
    await click('new')
    await page.getByLabel('Garden name').fill(name)
    await page.getByLabel('Home region').selectOption(region)
    await page.locator('.season-settings summary').click()
    await page.locator('[name=seasonRules]').selectOption('classic')
    await choose('begin')
    await outside()
    await status(1, 250)
  }
  async function backup() {
    await click('menu')
    const [file] = await Promise.all([page.waitForEvent('download'), choose('download')])
    assert.match(file.suggestedFilename(), /\.garden$/)
    const data = await buffer(await file.createReadStream())
    await choose('close')
    return { garden: JSON.parse(data).garden, data }
  }
  async function endDay() {
    await click('rest')
    await choose('rest')
  }
  await page.goto(url)
  await hud.locator('[data-do="new"]').waitFor()
  await page.locator('#scene canvas').waitFor()
  assert.equal(await hud.locator('[data-do="resume"]').count(), 0)
  return { page, panel, click, choose, see, outside, start, status, backup, endDay }
}

async function firstMorning(home) {
  await home.start('Apple Tree')
  await home.click('beds')
  await home.panel.getByRole('button', { name: /Raised bed/ }).click()
  await home.see('130 coins left')
  await home.panel.getByRole('button', { name: 'Rotate' }).click()
  await home.panel.getByRole('gridcell', { name: 'Row 1, column 1, lawn' }).press('ArrowRight')
  await home.panel.getByRole('button', { name: 'Place bed' }).click()
  await home.see('Plot 1 · Raised bed')
  await home.choose('shop')
  await home.choose('computer')
  await home.choose('shop')
  await home.choose('cherry-belle-seed')
  await home.see('Raphanus sativus')
  await home.choose('flip')
  await home.panel.getByText(/24 days from sowing/).waitFor()
  await home.choose('buy')
  await home.see('Due March 21 · 4 coins')
  await home.choose('store')
  await home.choose('shop')
  await home.choose('italian-roma-bush-start')
  await home.panel.locator('#quantity').selectOption('2')
  await home.panel.locator('#delay').selectOption('2')
  await home.see('Total 28 coins · 98 left')
  await home.choose('buy')
  await home.see('Due March 22 · 28 coins')
  await home.choose('close')
  await home.choose('yard')
  await home.status(1, 98)
  const snapshot = await home.backup()
  assert.deepEqual(
    snapshot.garden.journal.map((entry) => entry.type),
    ['build', 'order', 'order'],
  )
  assert.equal(snapshot.garden.beds[0].x, 1)
  assert.equal(snapshot.garden.beds[0].rotated, true)
  assert.deepEqual(snapshot.garden.lots, [])
  return snapshot
}

async function importCopy(copy, snapshot) {
  await copy.click('load')
  await copy.see('No gardens saved in this browser yet.')
  const [file] = await Promise.all([copy.page.waitForEvent('filechooser'), copy.choose('import')])
  await file.setFiles({ name: 'private.garden', mimeType: 'application/json', buffer: snapshot.data })
  await copy.see('Review garden')
  await copy.panel.getByText(/98 coins .* 2 pending orders/).waitFor()
  await copy.choose('confirm')
  await copy.outside()
  await copy.status(1, 98)
  assert.deepEqual((await copy.backup()).garden, snapshot.garden)
}

async function delivery(player) {
  await player.endDay()
  await player.see('Good morning')
  await player.choose('drawer')
  await player.choose('seeds')
  await player.see('12 seeds · Nursery')
  await player.see('2 × Italian Roma Bush · arriving March 22')
  await player.choose('close')
  await player.page.reload()
  await player.click('resume')
  await player.status(2, 98)
  const { garden } = await player.backup()
  assert.deepEqual(
    garden.orders.map((item) => item.status),
    ['delivered', 'pending'],
  )
  assert.equal(garden.journal.filter((entry) => entry.type === 'delivery').length, 1)
  assert.equal(garden.lots.length, 1)
  assert.equal(garden.lots[0].remaining, 12)
  return garden
}

async function harvest(home) {
  await home.click('drawer')
  await home.choose('seeds')
  await home.choose('plant0')
  await home.choose('bed0')
  await home.choose('confirm-plant')
  await home.panel.getByText(/Waiting to emerge · Planted March 21/).waitFor()
  await waterByCan(home.page)
  await home.see('Water again')
  await home.choose('routine')
  await home.panel.locator('[name=mode]').selectOption('assisted')
  await home.choose('save-routine')
  await home.see('Add planting')
  await home.choose('close')
  await home.click('rest')
  for (const [message, link] of [
    [/delivery arrived/, 'close'],
    [/Seedlings have emerged/, 'close'],
    [/radish is ready to pick/, 'time-bed'],
  ]) {
    await home.choose('time-attention')
    await home.choose('rest')
    await home.see('Good morning')
    await home.panel.getByText(message).first().waitFor()
    assert.equal(await home.panel.locator('[data-do=time-again]').count(), 0)
    await home.choose(link)
    if (link === 'close') await home.click('rest')
  }
  await home.choose('harvest')
  await pullRoot(home.page, false)
  await home.outside()
  await home.status(28, 98)
  // The rotated bed at column 2 must match the corresponding lawn hit area.
  const canvas = home.page.locator('#scene canvas')
  const size = await canvas.boundingBox()
  await canvas.click({ position: { x: (size.width * 138) / 480, y: (size.height * 160) / 270 } })
  await home.see('Plot 1 · Raised bed')
  await home.choose('close')
  await home.click('journal')
  await home.panel.getByText(/Harvested Cherry Belle/).waitFor()
  await home.choose('close')
  const { garden } = await home.backup()
  assert.deepEqual(
    garden.lots.map((lot) => lot.remaining),
    [11, 2],
  )
  assert.deepEqual(garden.beds[0].plants, [])
  assert.equal(garden.journal.filter((event) => event.type === 'harvest').length, 1)
}

async function sample(copy, expected) {
  await copy.page.goto(url + '?cultivar=italian-roma-bush&form=start')
  await copy.see('1 live start')
  await copy.choose('sample')
  await copy.click('tend')
  await copy.choose('bed0')
  await copy.see('Italian Roma Bush Tomato')
  await copy.choose('harvest')
  await cutTruss(copy.page, false)
  await copy.outside()
  await copy.click('menu')
  await copy.choose('title')
  await copy.click('resume')
  await copy.status(2, 98)
  assert.deepEqual((await copy.backup()).garden, expected)
}

async function concurrentTabs(home) {
  const peer = await home.page.context().newPage()
  peer.setDefaultTimeout(6000)
  await peer.goto(url)
  await peer.locator('[data-do="resume"]').click()
  await home.endDay()
  await home.outside()
  await home.status(29, 98)
  await peer.locator('#interface [data-do="rest"]').click()
  await peer.locator('#panel [data-do="rest"]').click()
  await peer.getByText('Unsaved changes', { exact: true }).first().waitFor()
  await peer.locator('#panel [data-do="reload"]').click()
  await peer.locator('#panel[open]').waitFor({ state: 'hidden' })
  assert.equal(await peer.locator('.day b').textContent(), 'Spring 29')
  assert.equal(await peer.locator('.money b').textContent(), '98')
  await peer.close()
}

async function fieldGuide(home) {
  const { panel, page, choose, click, backup } = home
  await click('new')
  await page.getByLabel('Garden name').fill('Sweet corn')
  await page.getByLabel('Home region').selectOption('orlando')
  await page.getByLabel('Soil texture').selectOption('sand')
  await choose('customize')
  await page.getByLabel('Garden hat').check()
  await page.getByLabel('Overalls').uncheck()
  await panel.locator('[name="shirt"][value="3"]').check()
  await choose('turn')
  await choose('apply')
  assert.equal(await page.getByLabel('Garden name').inputValue(), 'Sweet corn')
  await choose('begin')
  await home.outside()
  const yard = page.locator('#scene canvas')
  const rect = await yard.boundingBox()
  await yard.click({ position: { x: rect.width * 0.86, y: rect.height * 0.37 } })
  await choose('computer')
  await choose('computer-guide')
  await panel.getByRole('searchbox').fill('Cherry Belle')
  await choose('plant.cherry-belle')
  await panel
    .getByText(/Raphanus sativus/)
    .first()
    .waitFor()
  await choose('store')
  await choose('close')
  await choose('wardrobe')
  assert.ok(await page.getByLabel('Garden hat').isChecked())
  await choose('back')
  await choose('yard')
  await yard.click({ position: { x: rect.width * 0.19, y: rect.height * 0.39 } })
  assert.equal(await panel.locator('[data-do=guide]').count(), 0)
  await choose('close')
  await click('phone')
  await choose('phone-guide')
  await choose('plant')
  await choose('weed')
  assert.ok((await panel.locator('.field-row:visible').count()) >= 1)
  assert.equal(await panel.locator('.field-row[data-do^="plant."]:visible').count(), 0)
  await choose('weed.common-chickweed')
  await panel
    .getByText(/opposite leaves/)
    .first()
    .waitFor()
  await choose('list')
  await choose('all')
  await panel.getByRole('searchbox').fill('Italian Roma')
  await choose('plant.italian-roma-bush')
  await choose('here')
  await panel
    .getByText(/central Florida/)
    .first()
    .waitFor()
  await panel
    .getByText(/sandy beds/)
    .first()
    .waitFor()
  await choose('close')
  await click('phone')
  await choose('phone-weather')
  assert.equal(await panel.locator('tbody tr').count(), 7)
  await choose('phone-messages')
  await choose('phone-contact-0')
  await choose('phone-send-0')
  await panel
    .getByText(/My first radishes/)
    .first()
    .waitFor()
  await choose('close')
  await page.reload()
  await click('resume')
  const { garden } = await backup()
  assert.equal(garden.look.shirt, 3)
  assert.equal(garden.look.hat, true)
  assert.equal(garden.look.overalls, false)
  assert.equal(garden.soil, 'sand')
  assert.equal(garden.region, 'orlando')
  assert.equal(garden.day, 1)
  assert.deepEqual(
    garden.commands.map((c) => c.type),
    ['message'],
  )
  await click('menu')
  await choose('title')
  // The short listing sample stays independent of the full practice garden.
  await page.goto(url + '?cultivar=cherry-belle&form=seed')
  await choose('sample')
  await click('phone')
  await choose('phone-plots')
  await choose('phone-bed-1')
  await panel
    .getByText(/Growth ·/)
    .first()
    .waitFor()
  await choose('phone-card')
  await choose('back')
  assert.equal(await panel.locator('[data-bed]').inputValue(), '1')
  assert.equal(await panel.locator('[data-do="phone-inspect"]').count(), 0)
  await choose('close')
  await click('yard-bed-1')
  await choose('lens')
  await panel
    .getByText(/A lower leaf/)
    .first()
    .waitFor()
  await choose('compare')
  await panel
    .getByText(/Early blight of tomato/)
    .first()
    .waitFor()
  await choose('close')
  await click('yard-bed-1')
  await choose('lens')
  await choose('log')
  await home.see('Logged today')
  await choose('back')
  await choose('meter')
  await panel.getByText(/Water held now/).waitFor()
  await choose('phone-plots')
  await panel
    .getByText(/Last check/)
    .first()
    .waitFor()
  await choose('close')
  await click('drawer')
  await choose('tools')
  await choose('choose-lens')
  await choose('lens0')
  await panel
    .getByText(/pear-shaped/)
    .first()
    .waitFor()
  await panel.locator('.lens-extra summary').click()
  await choose('ground')
  await home.see('Common chickweed')
  await choose('close')
  await click('yard-bed-0')
  await choose('weed')
  await pullRoot(page, false)
  await panel.locator('.tend-map').waitFor()
  await panel.locator('[data-do="weed"]').waitFor({ state: 'detached' })
  await choose('close')
  await click('menu')
  await choose('title')
  await click('resume')
  assert.deepEqual((await backup()).garden, garden)
}

async function depthAndSpacing(home) {
  const { click, choose, page, panel, see } = home
  await click('new')
  await page.getByLabel('Soil texture').selectOption('sand')
  // This case asserts a specific freeze on the scripted Columbus calendar.
  await page.locator('.season-settings summary').click()
  await page.locator('[name=seasonRules]').selectOption('classic')
  await choose('begin')
  await home.outside()
  await click('yard-house')
  await choose('computer')
  await choose('shop')
  await choose('italian-roma-bush-start')
  await panel
    .getByText(/Freeze forecast/)
    .first()
    .waitFor()
  await panel.locator('#delay').selectOption('14')
  await panel.getByText(/Beyond the seven-day forecast/).waitFor()
  assert.equal(
    await panel
      .locator('.order-timing')
      .getByText(/Freeze forecast/)
      .count(),
    0,
  )
  await choose('close')
  await choose('yard')
  await click('yard-plan')
  await panel.getByRole('button', { name: 'Place bed' }).click()
  await choose('free')
  await choose('plant0')
  const depth = panel.locator('select[name=depthIn]')
  await depth.selectOption('0.125')
  await see('Sow ⅛ in deep · Morning')
  await see('⅜ in shallower than the packet')
  await depth.selectOption('4')
  await panel.getByText(/Well beyond the packet depth/).waitFor()
  await choose('reset-depth')
  await see('Sow ½ in deep · Morning')
  await choose('confirm-plant')
  await choose('add')
  await choose('plant0')
  await panel.locator('input[name=xIn]').fill('49')
  await see('Thin later')
  assert.doesNotMatch(await panel.innerText(), /Estimated soil|[0-9] mm|N points/)
  await panel.locator('input[name=xIn]').fill('50')
  await see('Room to grow')
  await choose('back')
  await choose('lens')
  assert.equal(await panel.locator('.depth-caption b').innerText(), '½ in')
  await choose('close')
  const { garden } = await home.backup()
  assert.equal(garden.lots[0].remaining, 11)
  assert.equal(garden.beds[0].plants[0].depthIn, 0.5)
  assert.equal(garden.day, 1)
}

async function repeatedSowing(home) {
  const { click, choose, page, panel, see } = home
  await home.start('Three sowings', 'orlando')
  await click('yard-plan')
  await panel.getByRole('button', { name: 'Place bed' }).click()
  await choose('free')
  await choose('plant0')
  const count = panel.locator('select[name=count]')
  const depth = panel.locator('[name=depthIn]')
  const x = panel.locator('[name=xIn]')
  const y = panel.locator('[name=yIn]')
  const go = panel.locator('[data-do=plant-next]')
  const next = async () => {
    const old = await go.elementHandle()
    await choose('plant-next')
    await old.waitForElementState('hidden')
    await panel.locator('[data-sow-progress]').waitFor()
    assert.equal(await panel.locator('[data-do=plant0]').count(), 0)
  }
  await x.fill('12')
  await y.fill('12')
  await count.selectOption('3')
  await depth.selectOption('1')
  await next()
  assert.equal(await depth.inputValue(), '1')
  assert.equal(await count.inputValue(), '3')
  await x.fill('12')
  await y.fill('12')
  assert.ok(await go.isDisabled())
  assert.ok(await panel.locator('[data-do=confirm-plant]').isDisabled())
  const gap = panel.locator('[name=gapIn]')
  if (!(await gap.isVisible())) await panel.getByText('Set exact spacing').click()
  await gap.fill('6')
  await panel.locator('[name=direction]').selectOption({ label: 'Right' })
  await choose('apply-gap')
  assert.equal(await x.inputValue(), '18')
  await next()
  assert.equal(await x.inputValue(), '24')
  assert.equal(await y.inputValue(), '12')
  assert.equal(await depth.inputValue(), '1')
  assert.equal(await count.inputValue(), '3')
  if (process.env.TILTH_SCREENSHOTS)
    await page.screenshot({ path: '.local/spring-continue-' + page.viewportSize().width + '.png' })
  await depth.selectOption('0.5')
  await count.selectOption('2')
  await next()
  await see('Done')
  await choose('back')
  await see('Add planting')
  assert.equal(await panel.locator('[data-plant-picker] option').count(), 8)
  await choose('close')
  const saved = (await home.backup()).garden
  assert.deepEqual(
    saved.commands
      .filter((c) => c.type === 'plant')
      .map((c) => [c.spot.xIn, c.spot.yIn, c.spot.depthIn, c.count]),
    [
      [12, 12, 1, 3],
      [18, 12, 1, 3],
      [24, 12, 0.5, 2],
    ],
  )
  assert.equal(saved.lots[0].remaining, 4)
  await page.reload()
  await click('resume')
  assert.deepEqual((await home.backup()).garden, saved)
  await click('yard-bed-0')
  await choose('add')
  await choose('plant0')
  await count.selectOption('3')
  await next()
  assert.equal(await count.inputValue(), '1')
  assert.ok(await go.isDisabled())
  await choose('confirm-plant')
  await see('Add planting')
  await choose('close')
  const final = (await home.backup()).garden
  assert.equal(final.beds[0].plants.length, 12)
  assert.equal(final.lots[0].remaining, 0)
  assert.equal(final.commands.filter((c) => c.type === 'plant').length, 5)
}

async function succession(home) {
  const { click, choose, page, panel, see } = home
  const shot = async (name) => {
    if (process.env.TILTH_SCREENSHOTS) await page.screenshot({ path: `.local/spring-${name}.png` })
  }
  const count = panel.locator('select[name=count]')
  const locate = async (x, n) => {
    await panel.locator('[name=xIn]').fill(String(x))
    await count.selectOption(String(n))
    await panel.locator('[name=depthIn]').selectOption('0.5')
  }
  await click('new')
  await page.getByLabel('Home region').selectOption('orlando')
  await page.getByLabel('Soil texture').selectOption('sand')
  await page.locator('.season-settings summary').click()
  await page.locator('[name=seasonRules]').selectOption('classic')
  await choose('begin')
  await home.outside()
  await click('yard-plan')
  await panel.getByRole('button', { name: 'Place bed' }).click()
  await choose('free')
  await choose('plant0')
  await locate(15, 3)
  await see('Sow 3 seeds · ½ in deep · Morning')
  await shot('group')
  await choose('confirm-plant')
  await see('Add planting')
  await waterByCan(page)
  await see('Water again')
  await choose('routine')
  await panel.locator('[name=mode]').selectOption('assisted')
  await choose('save-routine')
  await see('Add planting')
  await choose('close')
  await click('rest')
  await choose('time-7')
  await shot('garden-time')
  await choose('rest')
  await see('Good morning')
  await panel.getByText(/Check spacing and thinning/).waitFor()
  await shot('stopped')
  await choose('time-bed')
  await see('Thin seedlings')
  await shot('bed')
  await choose('add')
  await choose('plant0')
  await locate(15, 2)
  assert.ok(await panel.locator('[data-do=confirm-plant]').isDisabled())
  await locate(42, 2)
  await choose('confirm-plant')
  await see('Thin seedlings')
  assert.equal(await panel.locator('[data-plant-picker] option').count(), 5)
  await choose('thin')
  await panel.getByRole('button', { name: 'Snip seedling #2' }).focus()
  assert.doesNotMatch(await panel.innerText(), /growth days|dry days|N points|\d+ mm/)
  await shot('keeper')
  await choose('back')
  await choose('thin')
  await swipeAcross(page, false, panel.getByRole('button', { name: 'Snip seedling #1' }))
  await panel.getByText('2 stems left').waitFor()
  await panel.getByRole('button', { name: 'Snip seedling #3' }).press('Enter')
  await panel.getByText(/Press again to snip/).waitFor()
  await panel.getByRole('button', { name: 'Snip seedling #3' }).press('Enter')
  await panel.getByText('One stem left').waitFor()
  await choose('back')
  await panel.locator('[data-plant-picker]').waitFor()
  assert.equal(await panel.locator('[data-do=thin]').count(), 0)
  assert.equal(await panel.locator('[data-plant-picker] option').count(), 3)
  await panel.locator('.plant-extra summary').click()
  await choose('history')
  assert.match(await panel.locator('.phone-location').innerText(), /Seed 2 of 3/)
  await panel.locator('.phone-results summary').click()
  await panel
    .getByText(/2 thinned/)
    .first()
    .waitFor()
  await choose('phone-guide')
  await panel.getByRole('searchbox').fill('Cherry Belle')
  await choose('plant.cherry-belle')
  await shot('guide')
  await choose('close')
  const saved = (await home.backup()).garden
  assert.equal(saved.lots[0].remaining, 7)
  assert.deepEqual(
    saved.beds[0].plants.map((p) => [p.seedIndex, p.xIn, p.stage]),
    [
      [2, 15, 'sprout'],
      [1, 42, 'sown'],
      [2, 42, 'sown'],
    ],
  )
  assert.equal(saved.journal.filter((e) => e.type === 'thin').length, 2)
  await page.reload()
  await click('resume')
  assert.deepEqual((await home.backup()).garden, saved)
  await click('yard-house')
  await shot('house')
  await choose('computer')
  await choose('shop')
  await choose('italian-roma-bush-seed')
  await choose('buy')
  await panel
    .getByText(/Due March 27/)
    .first()
    .waitFor()
  await choose('close')
  await choose('yard')
  await home.endDay()
  await see('Good morning')
  await choose('close')
  await click('yard-shed')
  await choose('tray')
  await choose('start0')
  await panel.locator('[data-do=out0]').waitFor()
  assert.ok(await panel.locator('[data-do=out0]').isDisabled())
  await shot('tray')
  await choose('close')
  assert.equal((await home.backup()).garden.trays.length, 1)
}

async function oldGarden(home) {
  await home.click('load')
  const [file] = await Promise.all([home.page.waitForEvent('filechooser'), home.choose('import')])
  await file.setFiles('tests/fixtures/planted-v2.json')
  await home.panel.getByText(/inferred centers/).waitFor()
  await home.choose('confirm')
  await home.outside()
  await home.click('phone')
  await home.choose('phone-plots')
  await home.panel.getByText(/Inferred · 48″ × 24″/).waitFor()
  await home.choose('close')
  const saved = (await home.backup()).garden
  assert.deepEqual(
    saved.commands.slice(-7).map((c) => c.type),
    ['expand', 'adopt', 'season', 'living', 'memory', 'ecology', 'flowers'],
  )
  assert.ok(saved.beds.every((b) => b.plants[0].inferred))
  await home.page.reload()
  await home.click('resume')
  assert.deepEqual((await home.backup()).garden, saved)
}

// Keep the first planting's history over four calendar years, including
// Feb 29. Plant again, restore into a fresh profile and compare 30 mornings.
// Only the new endDay receipt IDs should differ between independent visits.
async function fourYears(home) {
  for (let i = 0; i < 4; i++) {
    await home.click('rest')
    await home.choose('time-attention')
    await home.choose('rest')
    await home.panel.getByText(/Advanced 365 days/).waitFor()
    await home.choose('close')
  }
  await home.endDay()
  await home.outside()
  await home.click('drawer')
  await home.choose('seeds')
  await home.choose('plant0')
  await home.choose('bed0')
  await home.choose('confirm-plant')
  await home.see('Add planting')
  await home.choose('close')
  const snapshot = await home.backup()
  assert.equal(snapshot.garden.day, 1490)
  assert.equal(snapshot.garden.coins, 98 + 16 * 30)
  assert.equal(snapshot.garden.beds[0].routine.mode, 'assisted')
  const copy = await player({ width: 390, height: 844 })
  await copy.click('load')
  const [file] = await Promise.all([copy.page.waitForEvent('filechooser'), copy.choose('import')])
  await file.setFiles({
    name: 'garden-year-five.garden',
    mimeType: 'application/json',
    buffer: snapshot.data,
  })
  await copy.see('Review garden')
  await copy.choose('confirm')
  await copy.outside()
  assert.deepEqual((await copy.backup()).garden, snapshot.garden)
  async function nextMonth(game) {
    await game.click('rest')
    await game.choose('time-date')
    await game.panel.locator('[name=until]').fill('2030-05-17')
    await game.choose('time-stops')
    for (const input of await game.panel.locator('[name=stop]').all()) await input.uncheck()
    await game.choose('rest')
    await game.panel.getByText(/Advanced 30 days/).waitFor()
    await game.choose('close')
    const { garden } = await game.backup()
    assert.equal(garden.day, 1520)
    assert.equal(garden.beds[0].plants[0].stage, 'ready')
    const ids = new Map()
    for (const [i, c] of garden.commands.slice(snapshot.garden.commands.length).entries()) {
      assert.equal(c.type, 'endDay')
      ids.set(c.id, 'morning-' + i)
      c.id = ids.get(c.id)
    }
    for (const e of garden.journal) if (ids.has(e.commandId)) e.commandId = ids.get(e.commandId)
    return garden
  }
  assert.deepEqual(await nextMonth(home), await nextMonth(copy))
}

// Release each independent Phaser scene before starting the next profile.
async function isolated(check, viewport) {
  const home = await player(viewport)
  try {
    await check(home)
  } finally {
    await home.page.context().close()
  }
}

async function run() {
  await isolated(repeatedSowing)
  await isolated(repeatedSowing, { width: 360, height: 740 })
  console.log(
    'Passed repeated sowing, row spacing, depth changes, Done, reload and last seed on desktop and mobile',
  )
  await isolated(succession, { width: 390, height: 844 })
  console.log(
    'Passed multiple seeds per hole, later planting, selective thinning, phone history, reload and indoor starts',
  )
  await isolated(depthAndSpacing, { width: 375, height: 715 })
  console.log('Passed yard tags, cold warning, seed depth, reset, seedbed check and canceled placement')
  await isolated(oldGarden)
  console.log('Passed v0.2 planted backup conversion, inferred position and reload')
  const home = await player()
  const snapshot = await firstMorning(home)
  const copy = await player()
  await importCopy(copy, snapshot)
  const original = await delivery(home)
  const restored = await delivery(copy)
  assert.deepEqual(restored.lots, original.lots)
  assert.deepEqual(restored.orders, original.orders)
  console.log('Passed purchase, backup, fresh-profile import, single delivery and reload')
  await sample(copy, restored)
  await copy.page.context().close()
  await harvest(home)
  console.log('Passed isolated cultivar sample, growing, second delivery and harvest')
  await concurrentTabs(home)
  console.log('Passed stale-tab detection and explicit reload')

  await fourYears(home)
  await home.page.context().close()
  console.log('Passed four years, replanting, fresh-profile restore and 30 matched mornings')
  const quiet = await player({ width: 390, height: 844 })
  await quiet.start('Quiet yard', 'orlando')
  await quiet.endDay()
  await quiet.outside()
  await quiet.status(2, 250)
  const { garden } = await quiet.backup()
  assert.equal(garden.region, 'orlando')
  assert.deepEqual(
    garden.commands.map((cmd) => cmd.type),
    ['endDay'],
  )
  assert.deepEqual(garden.journal, [])
  await quiet.page.context().close()
  console.log('Passed a no-spend day on a narrow screen')
  await isolated(fieldGuide, { width: 390, height: 844 })
  console.log(
    'Passed wardrobe, soil, house, shed, card search, local guidance, messages, inspection and weed removal',
  )
}

try {
  await Promise.race([run(), failure.promise])
} finally {
  await browser.close()
}
