// Run after the full comparison, with the production preview running.
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { buffer } from 'node:stream/consumers'
import { chromium } from 'playwright-core'
import { decodeGarden } from '../../src/storage/codec.ts'
import { output } from './io.mjs'

const browser = await chromium.launch({ channel: 'chrome', headless: true })
try {
  const report = await browser.newPage({ offline: true })
  const errors = []
  report.on('pageerror', (e) => errors.push(e.message))
  await report.goto(output('Tilth-three-years.html').href)
  const data = JSON.parse(readFileSync(output('summary.json'), 'utf8'))
  for (const summary of await report.locator('details summary').all()) await summary.click()
  for (const width of [1280, 390, 320]) {
    await report.setViewportSize({ width, height: 840 })
    for (const region of ['', 'columbus', 'orlando']) {
      await report.selectOption('#place', region)
      for (const care of ['no-feed', 'leaves', 'rescue']) {
        await report.selectOption('#care', care)
        for (const crop of ['roots', 'fruit', 'blooms']) {
          await report.selectOption('#crop', crop)
          assert.equal(await report.locator('#annual .bar').count(), 6)
          assert.equal(await report.locator('#hands tr').count(), 9)
          assert.equal(await report.locator('#soil tr').count(), 3)
          assert.equal(await report.locator('#grades tr').count(), 3)
          assert.equal(await report.locator('#dates tr').count(), 3)
          if (crop !== 'blooms') assert.equal(await report.locator('#annual .mass strong').count(), 3)
          assert.equal(await report.locator('#consent tr').count(), 7)
          assert.equal(
            await report.locator('#calendar tr').count(),
            (region ? 3 : 6) * (crop === 'roots' ? 2 : 1),
          )
          const arm = data.v19.arms[care],
            detail = region ? arm[region] : arm
          const chart = await report.locator('#annual .current em').allTextContents()
          assert.deepEqual(
            chart,
            detail.annually.map((y) => String(y[crop])),
          )
          const selected = data.care.find(
            (r) =>
              r.version === 19 && r.region === (region || 'both') && r.care === care && r.year === 'all',
          )
          assert.equal(
            await report.locator('#alerts tr').first().locator('td').last().innerText(),
            String(selected.same_day),
          )
          assert.ok(!/NaN|undefined/.test(await report.locator('body').innerText()))
          assert.ok(await report.evaluate(() => document.body.scrollWidth <= innerWidth + 1))
          if (!region && crop === 'roots' && care === 'no-feed') {
            await report.evaluate(() => window.scrollTo(0, 0))
            await report.screenshot({
              path: output('report-' + width + '.png').pathname.replace(/^\/(?=[A-Za-z]:)/, ''),
            })
          }
        }
      }
    }
  }
  for (const path of await report.locator('a').evaluateAll((a) => a.map((x) => x.href)))
    assert.ok(existsSync(new URL(path)))
  await report.close()
  console.log('Offline report passed all 81 filter and width combinations.')
  for (const [width, path] of [
    [1280, new URL('../season-audit/limit-6-plots.garden', output(''))],
    [390, output('active-8-plots-1-7.garden')],
  ]) {
    const source = readFileSync(path)
    const start = await decodeGarden(source.toString('utf8'))
    const page = await browser.newPage({
      viewport: { width, height: 840 },
      hasTouch: width === 390,
      reducedMotion: 'reduce',
    })
    page.setDefaultTimeout(45000)
    page.on('pageerror', (e) => errors.push(e.message))
    await page.addInitScript(() => localStorage.setItem('tilth:skipNotice', '1'))
    await page.goto('http://127.0.0.1:5176/')
    const panel = page.locator('#panel[open]')
    const action = (k) => page.locator('#interface [data-do="' + k + '"]').click()
    const choose = (k) => panel.locator('section [data-do="' + k + '"]').click()
    await action('load')
    const [file] = await Promise.all([page.waitForEvent('filechooser'), choose('import')])
    await file.setFiles({ name: 'audit.garden', mimeType: 'application/json', buffer: source })
    await choose('confirm')
    await panel.waitFor({ state: 'hidden' })
    await action('rest')
    await choose('time-1')
    await choose('rest')
    // Quiet single nights return to the yard without a morning report.
    await panel.locator('[data-do="time-1"]').waitFor({ state: 'hidden' })
    if (await panel.isVisible()) await panel.getByText('Good morning').first().waitFor()
    await page.reload()
    await action('resume')
    await action('menu')
    const [download] = await Promise.all([page.waitForEvent('download'), choose('download')])
    const after = await decodeGarden((await buffer(await download.createReadStream())).toString('utf8'))
    assert.equal(after.day, start.day + 1)
    assert.equal(after.revision, start.revision + 1)
    assert.deepEqual(after.commands.slice(0, -1), start.commands)
    assert.deepEqual(after.journal.slice(0, start.journal.length), start.journal)
    console.log(width, 'px import, play, reopen and export', start.revision, 'to', after.revision)
    await page.context().close()
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
