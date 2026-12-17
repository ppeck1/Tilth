import assert from 'node:assert/strict'
import { checkVisit } from './visit.mjs'
import { successiveShortages } from './shortages.ts'
import { shortageOptions, pauseBefore } from '../src/core/index.ts'

const { before, after } = successiveShortages()
const critical = pauseBefore(after, []).count
const total = shortageOptions(after)[0].count
await checkVisit(async ({ page, panel, act, choose, see, btn, shot, close, tap, touch, visit }) => {
  await visit(before)
  await act('rest')
  await choose('time-7')
  await see('Severe nutrient shortage')
  const box = panel.getByRole('checkbox', {
    name: 'Plot 1 · Continue for all ' + total + ' stalled plants',
  })
  const scope = panel.locator('#shortage-scope')
  assert.equal(await box.count(), 0)
  assert.match(await btn('rest').innerText(), /Review pause/)
  await choose('rest')
  await see('No time passed')
  await close()
  await act('rest')
  await choose('time-1')
  await choose('rest')
  await see('lost to nutrient shortage')
  await close()

  await act('rest')
  await choose('time-7')
  await see(critical + ' plants at risk tonight')
  assert.equal(await box.getAttribute('aria-describedby'), 'shortage-scope')
  assert.match(await scope.innerText(), /up to 7 days on this advance only.*Stalled plants may die/)
  assert.equal(await box.isChecked(), false)
  if (touch) await tap(box)
  else {
    for (let n = 0; n < 8 && !(await box.evaluate((el) => el === document.activeElement)); n++)
      await page.keyboard.press('Tab')
    assert.equal(await box.evaluate((el) => el === document.activeElement), true)
    await page.keyboard.press('Space')
  }
  assert.equal(await box.isChecked(), true)
  await see('Selected plants may die')
  await choose('time-3')
  assert.equal(await box.isChecked(), false)
  assert.match(await scope.innerText(), /up to 3 days/)
  await tap(box)
  await choose('time-attention')
  assert.match(await scope.innerText(), /up to 7 days/)
  assert.equal(await box.isChecked(), false)
  await tap(box)
  await close()

  await act('rest')
  await choose('time-7')
  assert.equal(await box.isChecked(), false)
  const options = panel.locator('[data-shortages]')
  await options.scrollIntoViewIfNeeded()
  assert.ok(
    await options.evaluate((el) => {
      const area = el.parentElement.getBoundingClientRect()
      const bounds = el.getBoundingClientRect()
      return (
        bounds.top >= area.top - 1 &&
        bounds.bottom <= area.bottom + 1 &&
        el.scrollWidth <= el.clientWidth + 1
      )
    }),
    'The risk, consent duration and control fit together in the morning panel',
  )
  await shot('shortages')
  await tap(box)
  await choose('time-stops')
  await tap(panel.locator('input[name=stop][value=wet]'))
  assert.equal(await box.isChecked(), true)
  assert.match(await btn('rest').innerText(), /Advance 7 days/)
  await choose('rest')
  await see('Advanced 7 days')
  await see(total + ' plants were lost to nutrient shortage')
  await see('calendar for individual losses')
  await shot('shortages-report')
  await close()
  await act('rest')
  await choose('time-7')
  assert.equal(await panel.locator('[name=continue-shortage]').count(), 0)
})
console.log('Nutrient warnings, explicit consent, keyboard and touch passed')
