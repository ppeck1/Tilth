// Run node tests/season.mjs against the local game. Replays the seasonal garden
// experiments through public controls, then checks a downloaded .garden backup.
import assert from 'node:assert/strict'
import { waterByCan } from './watering.mjs'
import { stroke, swipeAcross, pullRoot, cutTruss } from './gestures.mjs'
import { buffer } from 'node:stream/consumers'
import { chromium } from 'playwright-core'

const origin = 'http://127.0.0.1:5176/'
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

  const hud = page.locator('#interface')
  const panel = page.locator('#panel[open]')
  const press = (item) => (touch ? item.tap() : item.click())
  const act = (key) => press(hud.locator('[data-do="' + key + '"]'))
  const choose = (key) => press(panel.locator('section [data-do="' + key + '"]'))
  const field = (name) => panel.locator('[name="' + name + '"]')
  const see = (text) => panel.getByText(text).first().waitFor()
  const closed = () => panel.waitFor({ state: 'hidden' })
  async function backToYard() {
    const usingComputer = await panel.evaluate((el) => el.classList.contains('computer'))
    await press(panel.locator('header [data-do="close"]'))
    if (usingComputer) await choose('yard')
    await closed()
  }
  async function backup() {
    await act('menu')
    const [file] = await Promise.all([page.waitForEvent('download'), choose('download')])
    const data = await buffer(await file.createReadStream())
    await backToYard()
    return JSON.parse(data).garden
  }
  async function nextMorning(day) {
    await act('rest')
    await choose('rest')
    await hud.getByText('Spring ' + day, { exact: true }).waitFor()
    if (await panel.isVisible()) {
      await see('Good morning')
      await backToYard()
    }
    assert.equal(await hud.locator('.money b').innerText(), '42')
    assert.equal((await hud.locator('.save-state').textContent()).trim(), 'Saved locally')
  }
  async function tend(plot) {
    await act('tend')
    await choose('bed' + (plot - 1))
    await panel
      .locator('h2')
      .filter({ hasText: 'Plot ' + plot + ' ·' })
      .waitFor()
  }
  async function shot(name) {
    if (process.env.TILTH_SCREENSHOTS)
      await page.screenshot({ path: '.local/v5-' + name + '-' + viewport.width + '.png' })
  }
  async function goTo(day, expected = day, fromPhone = false) {
    if (fromPhone) {
      await act('phone')
      assert.equal(await panel.locator('[data-do=phone-time]').count(), 0)
      await backToYard()
    }
    await act('rest')
    await choose('time-date')
    await field('until').fill(new Date(Date.UTC(2026, 2, day + 19)).toISOString().slice(0, 10))
    await choose('time-stops')
    for (const opt of await field('stop').all()) await opt.uncheck()
    if (fromPhone) await shot('calendar')
    await choose('rest')
    await see('Good morning')
    if (day !== expected) await see(/Change the cutting water/)
    assert.equal(await hud.locator('.day b').innerText(), 'Spring ' + expected)
    await backToYard()
  }
  async function schedule(plot, mode) {
    await tend(plot)
    await choose('routine')
    assert.equal(await field('mode').inputValue(), 'manual')
    await field('mode').selectOption(mode)
    if (mode === 'interval') await field('every').selectOption('1')
    if (mode === 'threshold') await field('below').selectOption('3')
    if (mode === 'assisted') await shot('assisted')
    await choose('save-routine')
    await see('Add planting')
    await backToYard()
  }
  async function place(lot, x, y, depth, gap) {
    const more = panel.locator('.tend-stock:not([open]) summary')
    if (await more.isVisible()) await press(more)
    await choose('plant' + lot)
    const confirm = panel.locator('[data-do="confirm-plant"]')
    await field('xIn').fill(String(x))
    await field('yIn').fill(String(y))
    if (gap) {
      await see('Spot already taken')
      assert.ok(await confirm.isDisabled())
      await press(panel.getByText('Set exact spacing'))
      await field('gapIn').fill(String(gap))
      await field('direction').selectOption({ label: 'Right' })
      await choose('apply-gap')
      assert.equal(await field('xIn').inputValue(), String(x + gap))
      if (gap === 1) await see('Thin later')
    }
    await field('depthIn').selectOption(String(depth))
    const value = depth === 0.5 ? '½ in' : '1 in'
    assert.equal(await panel.locator('.sow-depth-value').innerText(), value)
    assert.ok((await panel.locator('footer').innerText()).includes(value))
    assert.ok(await confirm.isEnabled())
    await choose('confirm-plant')
    await panel.locator('select[data-plant-picker]').waitFor()
    assert.equal(await panel.locator('.depth-caption b').innerText(), value)
  }

  await page.goto(origin)
  await act('new')
  await page.getByLabel('Garden name').fill('Spring observations')
  await page.getByLabel('Home region').selectOption('orlando')
  await page.getByLabel('Soil texture').selectOption('loam')
  await page.locator('.season-settings summary').click()
  await page.locator('[name=seasonRules]').selectOption('classic')
  await choose('begin')
  await closed()
  for (let plot = 1; plot <= 3; plot++) {
    await act(plot === 1 ? 'yard-plan' : 'beds')
    if (plot === 1) await press(panel.getByRole('button', { name: /Raised bed/ }))
    await press(panel.getByRole('button', { name: 'Place bed' }))
    await see('Plot ' + plot + ' ·')
    await backToYard()
  }
  await act('yard-house')
  assert.equal(await panel.locator('.room canvas').getAttribute('width'), '150')
  await choose('computer')
  await choose('shop')
  await choose('cherry-belle-seed')
  await choose('buy')
  await see('Due March 21 · 4 coins')
  await choose('store')
  await choose('shop')
  await choose('italian-roma-bush-start')
  await panel.locator('#quantity').selectOption('2')
  await see('Total 28 coins · 98 left')
  await choose('buy')
  await see('Due March 21 · 28 coins')
  await backToYard()
  await act('yard-house')
  await choose('computer')
  for (const key of ['meter', 'sensor']) {
    await choose('hardware')
    await choose('view-' + key)
    await choose('buy')
    await see('My orders')
    await choose('store')
  }
  await backToYard()
  await nextMorning(2)

  // Equal spacing with distinct depths. Then equal depth with different gaps.
  await act('yard-bed-0')
  await place(0, 12, 12, 0.5)
  await place(0, 12, 12, 1, 6)
  await backToYard()
  await tend(2)
  await place(0, 12, 12, 0.5)
  await place(0, 12, 12, 0.5, 1)
  await place(0, 30, 12, 0.5)
  await place(0, 30, 12, 0.5, 6)
  await backToYard()
  await tend(3)
  await place(1, 24, 24, 1)
  await place(1, 24, 24, 1, 36)
  await backToYard()
  await schedule(1, 'threshold')
  await schedule(2, 'interval')
  await schedule(3, 'assisted')
  await goTo(8, 8, true)
  const before = await backup()
  assert.deepEqual(
    before.beds.map((b) => b.routine.mode),
    ['threshold', 'interval', 'assisted'],
  )
  assert.equal(before.journal.filter((e) => e.automatic && e.bedId === before.beds[1].id).length, 6)
  assert.deepEqual(
    before.beds[0].plants.map((p) => [p.xIn, p.depthIn, p.stage]),
    [
      [12, 0.5, 'sprout'],
      [18, 1, 'sown'],
    ],
  )
  assert.deepEqual(
    before.lots.map((l) => l.remaining),
    [6, 0],
  )
  await act('phone')
  await choose('phone-plots')
  await see('18″ × 12″ from top left')
  assert.equal(await panel.locator('.depth-caption').innerText(), 'Seed depth 1 in · Packet ½ in')
  assert.doesNotMatch(await panel.innerText(), /Depth delay|Germinated below|growth days|N points/)
  assert.match(before.beds[0].plants[1].lastReason, /Depth delay/)
  await press(panel.locator('.phone-results summary'))
  await see('Emerged')
  await see('5 of 5 · 100%')
  await see('1 pending · 0 removed early')
  await press(panel.locator('.phone-results summary'))
  await panel.locator('[data-history]').selectOption('1')
  await see('12″ × 12″ from top left')
  assert.equal(await panel.locator('.depth-caption').innerText(), 'Seed depth ½ in')
  assert.equal(await panel.locator('[data-do="phone-tend"]').count(), 0)
  await backToYard()
  await tend(1)
  await see('Plot 1 · Raised bed')
  await panel.locator('[data-plant-picker]').selectOption('0')
  assert.equal(await panel.locator('[data-plant-picker]').inputValue(), '0')
  await backToYard()

  await goTo(23)
  await shot('growing')
  await tend(3)
  await panel.locator('[data-plant-picker]').selectOption('0')
  await choose('prune')
  await swipeAcross(page, touch, panel.getByRole('button', { name: 'Snip upper sucker' }))
  await see('Upper shoot in the shed')
  await choose('back')
  await panel.locator('[data-plant-picker]').waitFor()
  await backToYard()

  for (const day of [25, 27, 29, 31]) {
    await goTo(33, day)
    await act('yard-shed')
    await choose('tray')
    await choose('cuttings')
    await choose('refresh0')
    await panel.locator('[data-do="refresh0"]:enabled').waitFor({ state: 'detached' })
    await backToYard()
  }
  await goTo(33)

  await act('phone')
  await choose('phone-plots')
  await choose('phone-bed-1')
  await see('Ready for harvest')
  await panel.locator('[data-history]').selectOption('3')
  assert.doesNotMatch(await panel.innerText(), /root area shared|% shade|growth days/)
  await choose('phone-water')
  await panel.locator('.phone-meter-live').waitFor()
  await see(/Root zone/)
  await backToYard()
  const pairs = (await backup()).beds[1].plants
  assert.ok(pairs[0].pauses > pairs[3].pauses)
  assert.equal(pairs[3].stage, 'ready')
  await tend(3)
  await choose('soil')
  await choose('equip-sensor')
  await panel.locator('.live-reading').waitFor()
  await backToYard()

  await tend(1)
  await place(1, 48, 24, 1)
  await backToYard()
  await goTo(82)
  await shot('ready')
  await tend(3)
  await panel.locator('[data-plant-picker]').selectOption('0')
  await choose('harvest')
  await cutTruss(page, touch)
  await closed()

  // Fruit, roots and tops each have their own destination.
  await tend(3)
  for (const [roots, tops] of [
    ['cut', 'leave'],
    ['pull', 'remove'],
  ]) {
    await panel.locator('[data-plant-picker]').selectOption('0')
    if (await panel.locator('.plant-extra [data-do=clear]').count())
      await press(panel.locator('.plant-extra summary'))
    await choose('clear')
    await field('roots').selectOption(roots)
    await field('tops').selectOption(tops)
    if (roots === 'cut') await swipeAcross(page, touch)
    else await pullRoot(page, touch)
    await panel.locator('[data-do="soil"]').waitFor()
  }
  await backToYard()
  const cleared = await backup()
  const [parent, other] = before.beds[2].plants
  assert.deepEqual(
    cleared.cuttings.map((c) => [c.parentId, c.status]),
    [[parent.id, 'rooted']],
  )
  assert.deepEqual(
    cleared.journal.filter((e) => e.type === 'harvest').map((e) => e.plantingId),
    [parent.id],
  )
  assert.deepEqual(
    cleared.journal.filter((e) => e.type === 'clear').map((e) => e.plantingId),
    [parent.id, other.id],
  )
  assert.equal(cleared.beds[0].plants[2].lotId, cleared.cuttings[0].id)
  assert.deepEqual(cleared.beds[2].nutrition, {
    available: 96,
    roots: 3,
    tops: 6,
    exported: 15,
    added: 0,
  })

  await tend(3)
  await choose('soil')
  const till = panel.locator('[data-do="till"]')
  await choose('mulch')
  await see('Sheet mulch in place')
  assert.ok(await till.isDisabled())
  await choose('uncover')
  await see('Uncovered ground')
  assert.ok(await till.isEnabled())
  await choose('till')
  for (let i = 0; i < 4; i++) {
    const x = (19 + 30 * i) / 128
    await stroke(page, touch, [
      [x, 0.1],
      [x, 0.9],
    ])
  }
  await choose('finish-till')
  await see('Tilled today')
  await choose('compost')
  await see('Added today')
  await backToYard()
  await tend(3)
  await waterByCan(page)
  await see('Water again')
  await backToYard()
  await nextMorning(83)
  const saved = await backup()
  const n = saved.beds[2].nutrition
  // After turning, compost releases half the usual dose. N is conserved.
  assert.deepEqual([n.available, n.roots, n.tops, n.exported, n.added], [101.5, 1, 4, 15, 30])
  assert.equal(n.compost, 28.5)
  assert.equal(n.available + n.roots + n.tops + n.exported + n.compost, 120 + n.added)
  assert.equal(saved.beds[0].plants[2].establishment, 'established')
  assert.deepEqual(
    saved.journal
      .filter((e) => e.type === 'growth' && e.text.includes('Emerged') && e.bedId === saved.beds[0].id)
      .map((e) => e.day),
    [8, 9],
  )
  await page.reload()
  await act('resume')
  await act('phone')
  await choose('phone-plots')
  await see(/Rooted cutting planted/)
  await choose('phone-parent')
  await see(/Cut at soil level/)
  await press(panel.locator('.phone-soil > summary'))
  await panel.locator('.phone-soil .live-reading').waitFor()
  await see('101.5 available N points')
  await choose('phone-child-0')
  await see('48″ × 24″ from top left')
  assert.equal(await panel.locator('.depth-caption').innerText(), 'Stem buried 1 in')
  await shot('memory')
  await choose('phone-water')
  assert.equal(await panel.locator('tbody tr').count(), 7)
  await backToYard()
  assert.deepEqual(await backup(), saved)
  await context.close()
  console.log('Passed Spring 1–83 walkthrough at ' + viewport.width + ' × ' + viewport.height)
}

try {
  const run = async () => {
    await walk({ width: 1280, height: 800 }, false)
    await walk({ width: 390, height: 844 }, true)
  }
  await Promise.race([run(), failure.promise])
} finally {
  await browser.close()
}
