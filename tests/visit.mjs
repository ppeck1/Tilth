// Each visit uses an isolated browser context and ordinary UI controls.
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { encodeGarden } from '../src/storage/codec.ts'
export async function checkVisit(run, { showNotice = false } = {}) {
  const browser = await chromium.launch({ channel: 'chrome', headless: true })
  const failures = Promise.withResolvers()
  try {
    for (const width of [1280, 390]) {
      const touch = width === 390
      const page = await browser.newPage({
        viewport: { width, height: touch ? 844 : 800 },
        hasTouch: touch,
        reducedMotion: 'reduce',
      })
      if (!showNotice)
        await page.context().addInitScript(() => localStorage.setItem('tilth:skipNotice', '1'))
      page.setDefaultTimeout(7000)
      page.setDefaultNavigationTimeout(30000)
      page.on('pageerror', failures.reject)
      const hud = page.locator('#interface'),
        panel = page.locator('#panel[open]')
      const btn = (k) => panel.locator(`section [data-do="${k}"]`)
      const tap = (node) => (touch ? node.tap() : node.click())
      const act = (k) => tap(hud.locator(`[data-do="${k}"]`))
      const choose = (k) => tap(btn(k))
      const see = (txt) => panel.getByText(txt).first().waitFor()
      const close = async () => {
        const usingComputer = await panel.evaluate((el) => el.classList.contains('computer'))
        await tap(panel.locator('header [data-do=close]'))
        if (usingComputer) await choose('yard')
        await panel.waitFor({ state: 'hidden' })
      }
      const shot = async (k) => {
        assert.equal(
          await panel.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
          true,
          'overflow ' + k,
        )
        if (process.env.TILTH_SCREENSHOTS) await page.screenshot({ path: `.local/v10-${k}-${width}.png` })
      }
      const visit = async (g) => {
        await page.goto('http://127.0.0.1:5176/')
        await act('load')
        const [file] = await Promise.all([page.waitForEvent('filechooser'), choose('import')])
        await file.setFiles({
          name: 'example.garden',
          mimeType: 'application/json',
          buffer: Buffer.from(await encodeGarden(g)),
        })
        await choose('confirm')
        await panel.waitFor({ state: 'hidden' })
      }

      try {
        await Promise.race([
          run({ width, touch, page, hud, panel, btn, tap, act, choose, see, close, shot, visit }),
          failures.promise,
        ])
      } catch (error) {
        console.log((await panel.innerText({ timeout: 500 }).catch(() => '')).slice(0, 450))
        throw error
      } finally {
        await page.context().close()
      }
    }
  } finally {
    await browser.close()
  }
}
