import assert from 'node:assert/strict'
import { checkVisit } from './visit.mjs'
import { createGarden, applyCommand, trayStatus } from '../src/core/index.ts'

function readyTray() {
  let g = createGarden({
    name: 'Trial tray',
    worldId: 'tray',
    region: 'orlando',
    soil: 'loam',
    layout: 'plots',
    seedbeds: true,
    seasonal: true,
    living: true,
    memory: true,
    ecology: true,
    flowers: true,
  })
  const act = (action, id = 'act-' + g.revision) => {
    g = applyCommand(g, { ...action, id })
  }
  for (const id of ['a', 'b']) {
    act({ type: 'order', productId: 'italian-roma-bush-seed', quantity: 1 }, id)
    act({ type: 'endDay' })
  }
  act({ type: 'startTray', lotId: 'a', cell: 5 })
  while (g.day < 100 && trayStatus(g, g.trays[0]).wait) act({ type: 'endDay' })
  assert.equal(trayStatus(g, g.trays[0]).wait, '')
  return g
}

await checkVisit(
  async ({ page, act, choose, btn, panel, see, shot, touch, width, visit, close, tap }) => {
    const open = async () => {
      await act('yard-shed')
      assert.equal(await btn('jars').count(), 0)
      await shot('tray-shed')
      await choose('tray')
      await see('Indoor seed tray')
      assert.equal(await panel.locator('.tray-cell').count(), 6)
      assert.equal(await panel.locator('a').count(), 0)
    }
    await page.goto('http://127.0.0.1:5176/')
    await act('demo')
    await see('Practice garden')
    await close()
    await act('yard-house')
    assert.equal(await btn('tray').count(), 0)
    await choose('yard')
    await open()
    const art = panel.locator('#tray-inspect svg.whole-plant')
    const stages = ['Vegetative growth', 'True leaves', 'First sprout', 'Sown']
    const images = new Set()
    for (const [i, stage] of stages.entries()) {
      const key = 'cell' + (i + 1)
      if (!touch && i === 1) await btn(key).press('Space')
      else await choose(key)
      assert.equal(await btn(key).getAttribute('aria-pressed'), 'true')
      assert.ok((await art.getAttribute('aria-label')).includes(stage))
      images.add(await art.innerHTML())
      if (i === 0 || i === 2) await shot('tray-' + stage.split(' ')[0])
    }
    assert.equal(images.size, 4)
    assert.ok(await panel.locator('.tray-care small').isHidden())
    await choose('cell1')
    await see('Circling roots')
    await tap(panel.locator('.tray-care summary'))
    await choose('repot')
    await see('Large pot')
    await choose('shade')
    await see('Dim shelf')
    await choose('lamp')
    await choose('manual')
    const pour = panel.locator('[data-pour]')
    await tap(pour)
    assert.equal(await btn('drain').count(), 0)
    if (touch) {
      const session = await page.context().newCDPSession(page)
      const { x, y, width: w, height: h } = await pour.boundingBox()
      await session.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [{ x: x + w / 2, y: y + h / 2 }],
      })
      await page.waitForTimeout(430)
      await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      await session.detach()
    } else await pour.click({ delay: 430 })
    await see('Waterlogged')
    assert.match(await btn('cell1').getAttribute('aria-label'), /Waterlogged/)
    await shot('tray-care')
    await choose('drain')
    await choose('assist')
    await see('Auto-water · Grow light')
    await choose('cuttings')
    await see('Seed tray · Cuttings')
    await choose('tray')
    await tap(panel.locator('.tray-care summary'))
    await choose('cell6')
    await see('¼ in deep')
    await choose('start0')
    await see('Cell 6 · Sown')
    assert.ok(await btn('out0').isDisabled())
    assert.match(await btn('cell5').getAttribute('aria-label'), /Empty/)
    if (touch) {
      await page.setViewportSize({ width: 320, height: 650 })
      await shot('tray-small')
      await page.setViewportSize({ width, height: 844 })
    }
    await close()
    await visit(readyTray())
    await open()
    assert.equal(await btn('manual').count(), 0)
    assert.equal(await btn('cell5').getAttribute('aria-pressed'), 'true')
    await see('Sheltered shade')
    await choose('out0')
    await see('Already out today')
    await choose('cell4')
    await panel.getByLabel('Seed packet').selectOption('1')
    await shot('tray-select')
    await choose('start0')
    await see('Cell 4 · Sown')
    await choose('cell5')
    await see('Already out today')
    await close()
  },
)
console.log('Tray cell choice, indoor plant stages, packet selection and hardening passed.')
