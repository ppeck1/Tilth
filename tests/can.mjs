import assert from 'node:assert/strict'
import { buffer } from 'node:stream/consumers'
import { checkVisit } from './visit.mjs'
import { LITRES_PER_TICK, barrelState } from '../src/core/index.ts'

await checkVisit(async ({ page, touch, act, choose, tap, panel, btn, see, shot, close }) => {
  const field = (name) => panel.locator('[name=' + name + ']')
  const cell = (square) => panel.locator('[data-cell=' + square + ']')
  const finish = btn('pour')
  async function backup() {
    await act('menu')
    const [file] = await Promise.all([page.waitForEvent('download'), choose('download')])
    const g = JSON.parse(await buffer(await file.createReadStream())).garden
    await close()
    return g
  }
  async function morning() {
    await act('rest')
    await choose('rest')
    await see('Good morning')
    await close()
  }
  await page.goto('http://127.0.0.1:5176/')
  await act('new')
  // This fixture needs the classic Orlando shower to fill the barrel on day 3.
  await page.locator('.season-settings summary').click()
  await field('seasonRules').selectOption('classic')
  await page.getByLabel('Home region').selectOption('orlando')
  await page.getByLabel('Soil texture').selectOption('loam')
  await choose('begin')
  await panel.waitFor({ state: 'hidden' })
  await act('yard-plan')
  if (touch) await tap(panel.locator('.plan-rotate'))
  await tap(panel.locator('.plan-place'))
  await choose('free')
  await choose('plant0')
  await field('xIn').fill('18')
  await field('yIn').fill('18')
  await choose('confirm-plant')
  await choose('water')
  assert.ok(await finish.isDisabled())
  await tap(cell('B2'))
  await see('1 square')
  assert.ok(await finish.isEnabled())
  assert.doesNotMatch(await panel.innerText(), /\d+ mm/)
  await choose('back')
  await close()
  assert.equal(
    (await backup()).commands.some((c) => c.type === 'pour'),
    false,
  )
  await act('yard-house')
  await choose('computer')
  for (const item of ['meter', 'rainBarrel', 'soaker', 'sprinkler']) {
    await choose('hardware')
    await choose('view-' + item)
    await choose('buy')
    await see('My orders')
    await choose('store')
  }
  await close()
  await morning()
  await act('yard-bed-0')
  await choose('water')
  assert.ok(await field('source').locator('option[value=barrel]').isDisabled())
  await choose('back')
  await choose('routine')
  await field('mode').selectOption('interval')
  await field('routineWhen').selectOption('evening')
  await tap(panel.locator('.time-lines summary'))
  await choose('equip-soaker')
  await see('Irrigation · Soaker hose')
  assert.ok(await btn('equip-sprinkler').isDisabled())
  await shot('irrigation')
  await choose('equip-soaker')
  await see('Irrigation · No fixture')
  await choose('equip-sprinkler')
  await see('Irrigation · Sprinkler')
  assert.equal(await field('mode').inputValue(), 'interval')
  assert.equal(await field('routineWhen').inputValue(), 'evening')
  await choose('save-routine')
  await see('Sprinkler · Every 2 days')
  await close()
  await morning()
  await act('yard-shed')
  await choose('tools')
  await see('16 of 50 L')
  await close()
  await act('yard-bed-0')
  await field('waterWhen').selectOption('evening')
  await choose('water')
  await field('source').selectOption('barrel')
  await panel.locator('.can-grid').scrollIntoViewIfNeeded()
  const point = async (square) => {
    const { x, y, width, height } = await cell(square).boundingBox()
    return { x: x + width / 2, y: y + height / 2 }
  }
  const a = await point('B2'),
    b = await point('C2')
  const cdp = await page.context().newCDPSession(page)
  const send = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [p] : [] })
  if (touch) {
    await send('touchStart', a)
    await send('touchCancel')
    assert.ok(await finish.isDisabled())
    await send('touchStart', a)
  } else {
    await page.mouse.move(a.x, a.y)
    await page.mouse.down()
  }
  // Wait for the held can to reach several drops, independent of event frequency.
  await page.waitForFunction(() => document.querySelector('.can-level progress').value <= 167)
  await shot('can')
  if (touch) await send('touchMove', b)
  else await page.mouse.move(b.x, b.y)
  await see('2 squares')
  if (touch) await send('touchEnd')
  else await page.mouse.up()
  await cdp.detach()
  assert.ok(await field('source').isDisabled())
  await cell('C2').press('ArrowDown')
  await page.keyboard.press('Space')
  await see('3 squares')
  await choose('pour')
  await see('Water again')
  await close()
  const g = await backup()
  const p = g.commands.at(-1)
  assert.equal(p.type, 'pour')
  assert.equal(p.source, 'barrel')
  assert.equal(p.when, 'evening')
  const columns = touch ? 4 : 8
  assert.ok(p.doses[columns + 1] >= 5 && p.doses[columns + 2] >= 1)
  assert.equal(p.doses[2 * columns + 2], 1)
  assert.equal(p.doses.filter(Boolean).length, 3)
  const used = p.doses.reduce((s, v) => s + v, 0) * LITRES_PER_TICK
  assert.ok(Math.abs(barrelState(g).litres - (16 - used)) < 1e-7)
  assert.equal(g.beds[0].sprinkler, true)
  assert.equal(g.beds[0].routine.when, 'evening')
  await page.reload()
  await act('resume')
  await act('yard-bed-0')
  await choose('water')
  await cell('B2').press('ArrowLeft')
  await cell('A2').press('ArrowRight')
  await see('0 mm poured')
  await shot('can-restored')
  await close()
  assert.deepEqual((await backup()).beds[0].waterCells, g.beds[0].waterCells)
  console.log(
    'Can, rain barrel and irrigation passed on ' + (touch ? 'rotated touch plot' : 'desktop plot'),
  )
})
