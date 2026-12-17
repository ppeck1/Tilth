// A single device should fit short entries and long pages identically.
import assert from 'node:assert/strict'
import { checkVisit } from './visit.mjs'
import { practiceGarden, applyCommand } from '../src/core/index.ts'

await checkVisit(async ({ page, width, panel, btn, tap, act, choose, see, close, shot, visit }) => {
  const garden = practiceGarden()
  const doses = Array(32).fill(0)
  doses[0] = 24
  await visit(
    applyCommand(garden, {
      type: 'pour',
      bedId: garden.beds[0].id,
      id: 'pour-spot',
      doses,
      source: 'tap',
      when: 'morning',
    }),
  )
  await act('phone')
  const box = await panel.boundingBox()
  async function checkFrame() {
    assert.deepEqual(await panel.boundingBox(), box)
    assert.equal(
      await panel.evaluate((el) =>
        [el, ...el.querySelectorAll('section,.phone-content')].every(
          (e) => e.scrollWidth <= e.clientWidth + 1,
        ),
      ),
      true,
    )
    assert.equal(await btn('phone-time').count(), 0)
  }
  await checkFrame()
  for (const tab of ['year', 'weather', 'messages', 'plots', 'water']) {
    await choose('phone-' + tab)
    await checkFrame()
  }
  await see('Pooling')
  await tap(panel.locator('.phone-squares summary'))
  const first = panel.locator('[data-read-square=A1]')
  await first.press('ArrowRight')
  assert.match(await panel.locator('.phone-squares output').innerText(), /B1/)
  await tap(first)
  assert.match(await panel.locator('.phone-squares output').innerText(), /A1.*Pooling/)
  await checkFrame()
  await shot('guide-meter')
  await choose('phone-plots')
  await panel.locator('[data-bed]').selectOption('5')
  await see('Volunteer from head')
  assert.doesNotMatch(await panel.locator('.phone-content').innerText(), /Seed packet ·/)
  await choose('phone-parent')
  await see('Volunteer from head')
  await checkFrame()
  await choose('phone-guide')
  await checkFrame()
  const references = panel.getByRole('searchbox', { name: 'Search references' })
  const ordinaryPage = async () => assert.equal(await panel.locator('a[href]').count(), 0)
  await ordinaryPage()
  assert.equal(await panel.locator('.field-tabs [data-do="weed"]').count(), 0)
  await choose('tilth.growing')
  assert.equal(await panel.locator('.field-step').count(), 7)
  await tap(panel.locator('.field-step > summary').nth(3))
  await ordinaryPage()
  await checkFrame()
  await shot('guide-how')
  await choose('list')
  await choose('plant')
  await choose('weed')
  await choose('tilth.volunteers')
  await see('Should I keep this volunteer?')
  await choose('list')
  assert.equal(await btn('weed.common-chickweed').isVisible(), true)
  await choose('weed.common-chickweed')
  await see('opposite leaves')
  await choose('list')
  await choose('herbs')
  await choose('plant.sweet-basil')
  await see('Reference only')
  await tap(panel.locator('.seed-notes summary'))
  await see('Unknown')
  await checkFrame()
  await choose('list')
  await choose('tilth.packets')
  await see('How do I read a seed packet?')
  await ordinaryPage()
  await choose('list')
  const search = panel.getByRole('searchbox')
  for (const [query, id, phrase] of [
    ['determinate', 'italian-roma-bush', 'Open-pollinated'],
    ['indeterminate', 'sun-gold', 'F1 hybrid'],
    ['lettuce romaine', 'parris-island-cos', 'Heirloom'],
    ['bok choy', 'toy-choy', 'Non-GMO'],
    ['tatsoi', 'rosette-tatsoi', 'Turnips'],
    ['summer squash', 'black-beauty', 'Bees move pollen'],
    ['winter squash', 'waltham-butternut', 'seed maturity'],
    ['sweet corn', 'ambrosia', 'silks'],
    ['popcorn', 'strawberry-popcorn', 'popping quality'],
  ]) {
    await search.fill(query)
    if (query === 'determinate') assert.equal(await btn('plant.sun-gold').isVisible(), false)
    await choose('plant.' + id)
    if (id !== 'italian-roma-bush') await see('Reference only')
    await tap(panel.locator('.seed-notes summary'))
    await see(phrase)
    await ordinaryPage()
    await checkFrame()
    if (id === 'ambrosia') await shot('guide-corn')
    await choose('list')
    assert.equal(await search.inputValue(), query)
  }
  await choose('references')
  const urls = await panel.locator('a[href]').evaluateAll((items) => items.map((a) => a.href))
  assert.ok(urls.length > 35)
  assert.equal(new Set(urls).size, urls.length)
  assert.ok(urls.every((u) => u.startsWith('https://')))
  assert.equal(await panel.locator('a[target="_blank"][rel="noopener noreferrer"]').count(), urls.length)
  for (const [term, host] of [
    ['Columbus climate', 'ncei.noaa.gov'],
    ['Orlando climate', 'climatecenter.fsu.edu'],
    ['hardening off', 'extension.umn.edu'],
    ['Cherry Belle central Florida', 'ask.ifas.ufl.edu'],
    ['Sun Gold indeterminate', 'johnnyseeds.com'],
    ['heirloom tomato', 'botanicalinterests.com'],
    ['tatsoi pollination', 'seedsavers.org.au'],
  ]) {
    await references.fill(term)
    const hit = panel
      .locator('.source-entry:not([hidden])')
      .filter({ has: page.locator('a[href*="' + host + '"]') })
      .first()
    await tap(hit.locator('summary'))
    assert.ok(await hit.locator('a').isVisible())
    if (term === 'Sun Gold indeterminate') await hit.getByText('Accessed').first().waitFor()
    await checkFrame()
    await tap(hit.locator('summary'))
  }
  await references.fill('Missing reference')
  await see('No matches')
  await references.fill('pollination')
  await shot('guide-references')
  await choose('list')
  assert.equal(await search.inputValue(), 'popcorn')
  await search.clear()
  await choose('pest')
  await choose('chewing')
  await choose('pest.tomato-hornworm')
  await see('Manduca quinquemaculata')
  await checkFrame()
  await choose('list')
  await choose('disease')
  await choose('coatings')
  await choose('disease.powdery-mildew')
  await see('Powdery mildew of zinnia')
  await checkFrame()
  await choose('list')
  await choose('all')
  await search.fill('missing.term')
  await see('No matches')
  await search.fill('Ocimum')
  await choose('plant.sweet-basil')
  await choose('list')
  assert.equal(await search.inputValue(), 'Ocimum')
  await checkFrame()
  await search.clear()
  await shot('guide-home')
  await choose('plant')
  await choose('roots')
  await checkFrame()
  await shot('guide-plants')
  await close()
  await act('yard-house')
  await choose('computer')
  await choose('computer-guide')
  await choose('references')
  await references.fill('Seed Savers')
  assert.ok((await panel.locator('.source-entry:not([hidden])').count()) > 1)
  await choose('list')
  await ordinaryPage()
  await choose('disease')
  await choose('coatings')
  await choose('disease.powdery-mildew')
  await see('Powdery mildew of zinnia')
  await shot('guide-computer')
  console.log('Phone and field guide passed at ' + width + ' px with ' + urls.length + ' sources')
})
