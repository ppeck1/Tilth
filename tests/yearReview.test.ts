import test from 'node:test'
import assert from 'node:assert/strict'
import { dateInput, gardenYear, type Garden } from '../src/core/index.ts'
import { season } from '../src/core/calendar.ts'
import { yearReview } from '../src/core/yearReview.ts'
import { seasonLight } from '../src/world/seasonLight.ts'
import { encodeGarden, decodeGarden } from '../src/storage/codec.ts'
import { bedId, act, days, mature } from './flowering.ts'
import { yearGarden } from './yearGarden.ts'

for (const region of ['columbus', 'orlando'] as const) {
  test(
    region + ' keeps food, flowers, seed origins and sampled balances across a winter restore',
    async () => {
      const winter = yearGarden(region)
      assert.equal(dateInput(winter.day), '2026-12-30')
      assert.equal(seasonLight(winter).light, region === 'columbus' ? 'Winter' : 'MildWinter')
      const before = yearReview(winter)
      assert.deepEqual(before.totals, {
        planted: 2,
        harvested: 1,
        cuts: 1,
        packets: 1,
        lost: 0,
        replanted: 0,
      })
      assert.deepEqual(
        before.periods.map((row) => row.harvested),
        [0, 0, 1, 0],
      )
      assert.equal(
        before.periods.find((row) => row.cuts)?.name,
        region === 'columbus' ? 'Summer' : 'Spring',
      )
      assert.equal(before.packets.length, 1)
      const { lot, origin } = before.packets[0]
      assert.equal(lot.headId, 2)
      assert.equal(origin?.plot, 1)
      const reports = before.plots[0].reports
      assert.equal(reports.length, 2)
      assert.ok(reports[0].nutrition.available > reports[1].nutrition.available)
      const restored = await decodeGarden(await encodeGarden(winter))
      let g = days(restored, 80)
      assert.equal(dateInput(g.day), '2027-03-20')
      assert.deepEqual(seasonLight(g), { name: 'Spring', light: undefined })
      assert.deepEqual(yearReview(g, 1), { ...before, current: season(g.day) })
      assert.deepEqual(yearReview(g).previous, before.totals)
      assert.equal(yearReview(g).plots.length, 0)
      assert.deepEqual(g, days(winter, 80))
      if (region === 'columbus') g = days(g, 74)
      g = act(
        g,
        { type: 'plant', lotId: lot.id, bedId, spot: { xIn: 24, yIn: 24, depthIn: 0.25 } },
        'daughter',
      )
      for (let i = 0; i < 100 && g.beds[0].plants![0]?.stage !== 'ready'; i++) g = days(g, 1)
      const flower = g.beds[0].plants![0]
      assert.equal(flower.stage, 'ready')
      assert.equal(flower.lotId, lot.id)
      assert.equal(yearReview(g).totals.replanted, 1)
      assert.equal(yearReview(g, 1).packets[0].lot.remaining, lot.remaining - 1)
      assert.deepEqual(yearReview(g, 1).totals, before.totals)
      assert.deepEqual(await decodeGarden(await encodeGarden(g)), g)
    },
  )
}
test('year review separates seed fruit, pending reports and unmeasured soil from recorded food and soil samples', () => {
  let g = days(mature(1, true, true), 3)
  g = act(g, { type: 'saveSeed', bedId, plantingId: 'crop0' })
  let review = yearReview(g)
  assert.equal(review.totals.harvested, 0)
  assert.equal(review.totals.packets, 1)
  assert.equal(review.packets.length, 0)
  g = act(g, { type: 'purchase', item: 'kit' })
  g = act(days(g, 1), { type: 'sample', bedId })
  g = act(g, { type: 'logPlot', bedId, note: 'Check the opposite corner.' })
  assert.equal(yearReview(g).plots[0].reports.length, 0)
  g = days(g, 5)
  review = yearReview(g)
  assert.equal(review.packets.length, 1)
  assert.equal(review.plots[0].note!.text, 'Check the opposite corner.')
  assert.equal(review.plots[0].reports.length, 1)
  assert.equal(review.plots[0].reports[0].day, g.day - 5)
})
test('calendar boundaries change yard light only in seasonal homes, including leap winter', () => {
  const home = (day: number): Garden => ({ ...base, day })
  const base = yearGarden()
  assert.equal(seasonLight(home(93)).light, undefined)
  assert.equal(seasonLight(home(94)).light, 'Summer')
  assert.equal(seasonLight(home(187)).light, 'MildFall')
  assert.equal(seasonLight({ ...home(187), region: 'columbus' }).light, 'Fall')
  assert.equal(seasonLight({ ...home(187), seasonal: undefined }).light, undefined)
  assert.equal(seasonLight(null).light, undefined)
  assert.equal(dateInput(712), '2028-02-29')
  assert.equal(seasonLight(home(712)).name, 'Winter')
  assert.equal(gardenYear(731), 2)
  assert.equal(gardenYear(732), 3)
})
