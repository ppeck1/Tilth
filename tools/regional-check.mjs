// Weather exposure only, kept separate from the three-year plant trials.
// Use a complete Jan–Dec window and different seeds from the regression bench.
// Air temperature is not root-zone, leaf or fruit temperature.
import { weather } from '../src/core/weather.ts'
import { calendar, dateLabel } from '../src/core/calendar.ts'
const count = 200
const start = 1 + (Date.UTC(2027, 0, 1) - calendar(1).getTime()) / 86400000
const earlySummer = start + 181
for (const region of ['columbus', 'orlando']) {
  let hot = 0,
    cold = 0,
    highSum = 0,
    lowSum = 0
  const lastSpring = [],
    firstFall = []
  const windows =
    region === 'orlando'
      ? [
          [8, 20],
          [9, 3],
          [9, 17],
        ]
      : [[5, 25]]
  const outcomes = windows.map(([month, day]) => ({
    date: month + '/' + day,
    start: start + (Date.UTC(2027, month - 1, day) - Date.UTC(2027, 0, 1)) / 86400000,
    freezes: 0,
  }))
  for (let i = 0; i < count; i++) {
    const g = { region, worldId: 'regional-check-' + i, longevity: true, biologyStart: 1 }
    const freeze = []
    for (let d = start; d < start + 365; d++) {
      const { high, low } = weather(g, d)
      highSum += high
      lowSum += low
      if (high >= 90) hot++
      if (low <= 32) {
        cold++
        freeze.push(d)
      }
    }
    const spring = freeze.findLast((d) => d < earlySummer),
      fall = freeze.find((d) => d >= earlySummer)
    if (spring) lastSpring.push(spring)
    if (fall) firstFall.push(fall)
    for (const w of outcomes) if (freeze.some((d) => d >= w.start && d < w.start + 80)) w.freezes++
  }
  const mean = (x) => +(x / count).toFixed(2)
  console.log(region, count, 'worlds in calendar 2027', {
    meanHigh: mean(highSum / 365),
    meanLow: mean(lowSum / 365),
    hotDays: mean(hot),
    freezeDays: mean(cold),
  })
  if (region === 'columbus') {
    for (const series of [lastSpring, firstFall]) {
      series.sort((a, b) => a - b)
      const quantile = (q) => dateLabel(series[Math.ceil(series.length * q) - 1])
      console.log(
        series === lastSpring ? 'last spring' : 'first fall',
        series.length,
        'mean',
        dateLabel(Math.round(series.reduce((a, b) => a + b) / series.length)),
        '10/50/90%',
        [0.1, 0.5, 0.9].map(quantile),
      )
    }
  }
  for (const w of outcomes)
    console.log(w.date, w.freezes, 'worlds with one or more freezes over 80 days from transplant')
}
