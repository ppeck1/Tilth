// Bring an actual replayable crop into an isolated browser using the load
// dialog. All choices after import are made through the garden controls.
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { days } from './flowering.ts'
import { patch, matchedPair } from './scouting.ts'
import { encodeGarden } from '../src/storage/codec.ts'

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
    if (process.env.TILTH_SCREENSHOTS) await page.screenshot({ path: `.local/v8-${k}-${width}.png` })
  }
  const visit = async (g) => {
    await page.goto('http://127.0.0.1:5176/')
    await act('load')
    const [file] = await Promise.all([page.waitForEvent('filechooser'), choose('import')])
    await file.setFiles({
      name: 'insects.garden',
      mimeType: 'application/json',
      buffer: Buffer.from(await encodeGarden(g)),
    })
    await choose('confirm')
    await panel.waitFor({ state: 'hidden' })
  }
  await visit(days(patch(), 8))
  await act('rest')
  await choose('time-7')
  await choose('time-stops')
  const watch = panel.locator('[value=scout]')
  assert.equal(await watch.isChecked(), false)
  await tap(watch)
  await choose('rest')
  await see('Insects are gathering')
  await choose('time-bed')
  await choose('log-plot')
  await see('Logged today')
  await close()
  await act('rest')
  await choose('rest')
  await see('Good morning')
  await close()
  await act('yard-bed-0')
  await choose('lens')
  const leaf = panel.locator('.leaf-detail[data-scout]')
  await leaf.locator('canvas').waitFor()
  await see('12 aphids · 1 lady beetle')
  await see('Last check · March 31 · 9 aphids')
  await leaf.scrollIntoViewIfNeeded()
  await shot('live')
  await tap(panel.locator('.lens-extra summary'))
  await choose('control-guide')
  await see('Should I treat the insects?')
  await close()
  await act('yard-bed-0')
  await choose('lens')
  await tap(panel.locator('.lens-extra summary'))
  await choose('compare')
  await see('Aphids')
  await close()
  await act('yard-bed-0')
  await choose('soil')
  await choose('label-pyrethroid')
  assert.ok(await btn('use').isDisabled())
  await choose('back')
  await choose('back')
  await choose('log-plot')
  await choose('soil')
  await choose('label-pyrethroid')
  await see('Removes lady beetles')
  assert.ok(await btn('use').isEnabled())
  await choose('use')
  await see('Scout again')
  await close()
  await act('yard-bed-0')
  await choose('lens')
  await see('1 aphid · 0 lady beetles')
  await see('Today’s log keeps the earlier count')
  await close()
  await act('rest')
  await choose('time-7')
  await choose('rest')
  await see('Good morning')
  await close()
  await act('yard-bed-0')
  await see('New leaves are curling')
  await choose('lens')
  await see('22 aphids · 1 lady beetle · Curled leaves')
  await leaf.scrollIntoViewIfNeeded()
  await shot('rebound')
  await choose('log')
  await see('Logged today')
  await close()
  await page.reload()
  await act('resume')
  await act('phone')
  await choose('phone-plots')
  await choose('compare-sowings')
  await tap(panel.locator('.memory-scout > summary'))
  const trail = panel.locator('.memory-trail')
  await trail.waitFor()
  const history = await trail.innerText()
  assert.match(history, /22 aphids/)
  assert.match(history, /12 aphids/)
  assert.match(history, /9 aphids/)
  assert.match(history, /Broad spray/)
  assert.match(history, /Curled leaves/)
  assert.equal(
    await panel.locator('.phone-content').evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    true,
  )
  await trail.scrollIntoViewIfNeeded()
  await shot('log')
  await visit(matchedPair())
  await act('yard-bed-0')
  await choose('soil')
  await choose('label-pyrethroid')
  await choose('use')
  await see('Scout again')
  await close()
  await act('rest')
  await choose('time-7')
  await choose('rest')
  await see('Good morning')
  await close()
  for (const i of [0, 1]) {
    await act('yard-bed-' + i)
    await choose('log-plot')
    await see('Logged today')
    await close()
  }
  await act('phone')
  await choose('phone-plots')
  await choose('compare-sowings')
  await tap(panel.locator('.memory-scout > summary'))
  const paired = await trail.allInnerTexts()
  assert.equal(paired.length, 2)
  assert.ok(paired.every((t) => t.includes('12 aphids') && t.includes('9 aphids')))
  assert.ok(paired.some((t) => t.includes('22 aphids') && t.includes('Broad spray')))
  assert.ok(paired.some((t) => t.includes('7 aphids') && !t.includes('Broad spray')))
  await trail.first().scrollIntoViewIfNeeded()
  await shot('paired')
  await page.context().close()
  console.log('Passed scouting reminder, natural enemies, treatment and dated evidence at ' + width)
}
try {
  for (const w of [1280, 390]) await Promise.race([testScreen(w), failures.promise])
} finally {
  await browser.close()
}
