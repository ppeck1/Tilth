import { seasonMemory } from '../core/seasonMemory.ts'
import { dateLabel, gardenYear, productFor, type Garden, type SoilSample } from '../core/index.ts'
import { calendar } from '../core/calendar.ts'
import { yearReview, type YearCounts } from '../core/yearReview.ts'
import { safe } from './controls.ts'
import './yearReview.css'

const amount = (n: number, one: string, many = one + 's') => n + ' ' + (n === 1 ? one : many)
const annual = (t: YearCounts) =>
  [
    t.planted + ' planted',
    amount(t.harvested, 'food harvest'),
    t.cuts + ' cut',
    amount(t.packets, 'packet'),
  ].join(' · ')

function gardenMemory(g: Garden, year: number) {
  const rows = seasonMemory(g, year)
  function line(v: (typeof rows)[number]['current']) {
    return [
      v.weighed && `${v.picked} g picked · ${v.usable} g usable`,
      v.volunteers &&
        amount(v.volunteers, 'volunteer') +
          (v.priorSeed ? ' · ' + v.priorSeed + ' from an earlier year’s plants' : ''),
      v.kept && amount(v.kept, 'decision to keep a volunteer', 'decisions to keep volunteers'),
      v.checks &&
        `${amount(v.checks, 'shoot check')} · most aphids seen at once ${v.peaks} · ${v.larvae} checks with larvae`,
      v.hand && amount(v.hand, 'hand removal'),
      v.sprays && amount(v.sprays, 'spray'),
      v.lost && amount(v.lost, 'loss to nutrient shortage', 'losses to nutrient shortage'),
    ]
      .filter(Boolean)
      .join(' · ')
  }
  const notes = rows
    .reverse()
    .map(({ name, current, previous }) => {
      const thisYear = line(current),
        last = line(previous)
      if (!thisYear && !last) return ''
      return `<div class="year-soil"><b>${name}</b><small>${thisYear || 'No records yet.'}</small>${last ? `<small>Year ${year - 1} · ${last}</small>` : ''}</div>`
    })
    .join('')
  return notes
    ? `<details class="year-plot"><summary>Season by season</summary><small>Weighed food at harvest, including later sales. Insects reflect logged checks only. ${year > 1 ? 'Compare the same season last year. The current season compares days elapsed.' : ''}</small>${notes}</details>`
    : ''
}
function samples(records: SoilSample[]) {
  const rows = records.filter((r) => !r.basic)
  if (!rows.length) return ''
  const latest = rows[rows.length - 1]
  const pair = rows.length > 1 ? [rows[0], latest] : [latest]
  return `<div class="year-soil"><b>Soil samples · game points</b>${pair.map((r) => `<div>${dateLabel(r.day)} · N ${r.nutrition.available} · P ${r.phosphorus?.available ?? '—'} · K ${r.potassium?.available ?? '—'}</div>`).join('')}<small>${rows.length > 2 ? 'First and last samples. ' : ''}Readings from those dates only.${pair.some((r) => !r.phosphorus) ? ' A dash means unmeasured.' : ''}</small></div>`
}

export function yearPage(g: Garden, year: number) {
  const { current, periods, totals, previous, plots, packets } = yearReview(g, year)
  const options = Array.from({ length: current.year }, (_, i) => {
    const value = current.year - i
    return `<option value="${value}" ${value === year ? 'selected' : ''}>Year ${value}${value === current.year ? ' · to date' : ''}</option>`
  })
  const table = periods
    .map(
      (s) =>
        `<tr><th scope="row" class="year-${s.name}">${s.name}</th><td>${s.planted}</td><td>${s.harvested}</td><td>${s.cuts}</td><td>${s.packets}</td></tr>`,
    )
    .join('')
  const plotsList = plots
    .map((p) => {
      const beginnings = Array.from(
        p.firstPlanting,
        ([id, day]) => `<li>${safe(productFor(id).name)} ${productFor(id).form} · ${dateLabel(day)}</li>`,
      ).join('')
      const note = p.note
        ? `<p>“${safe(p.note.text)}”<small>My note · ${dateLabel(p.note.day)}</small></p>`
        : ''
      return `<details class="year-plot" ${plots.length === 1 ? 'open' : ''}><summary>Plot ${p.plot} · ${p.counts.planted} planted${p.reports.length ? ' · ' + amount(p.reports.length, 'sample') : ''}</summary>
    ${plots.length > 1 ? `<small>${annual(p.counts)}</small>` : ''}
    ${beginnings ? `<b>First planting dates</b><ul>${beginnings}</ul>` : ''}
    ${note}${samples(p.reports)}</details>`
    })
    .join('')
  const inventory = packets.map(({ lot, origin }) => {
    const source = origin ? `Parent planted ${dateLabel(origin.day)} · Y${gardenYear(origin.day)}` : ''
    const label = lot.label ?? (origin ? 'Plot ' + origin.plot : '')
    return `<li><b>${safe(productFor(lot.productId).name)} · ${amount(lot.remaining, 'seed')}</b><small>${safe(label)} · ${dateLabel(lot.receivedDay)} · Y${gardenYear(lot.receivedDay)}</small>${source ? `<small>${source}</small>` : ''}</li>`
  })
  const firstYear = calendar(1).getUTCFullYear() + year - 1
  const end =
    year === current.year
      ? dateLabel(g.day) + ', ' + calendar(g.day).getUTCFullYear()
      : 'March 19, ' + (firstYear + 1)
  const start = 'March 20, ' + firstYear
  return `<article class="year-review">
    <div class="year-heading"><h3>Year in review</h3>${current.year === 1 ? '<strong>Year 1</strong>' : `<select aria-label="Garden year" data-year>${options.join('')}</select>`}</div>
    <small>${start === end ? start : start + ' – ' + end}${year === current.year ? ' · so far' : ''}</small>
    <table aria-label="Seasonal harvests"><thead><tr><th scope="col">Season</th><th scope="col">Planted</th><th scope="col">Food</th><th scope="col">Cuts</th><th scope="col">Packets</th></tr></thead>
    <tbody>${table}</tbody>
    <tfoot><tr><th scope="row">Year ${year}</th><td>${totals.planted}</td><td>${totals.harvested}</td><td>${totals.cuts}</td><td>${totals.packets}</td></tr></tfoot>
    </table>
    <small>Individual seeds and starts, food harvests, cut flowers and packets saved.${totals.replanted ? ' ' + totals.replanted + ' planted from saved seed.' : ''}${totals.lost ? ' ' + amount(totals.lost, 'plant') + ' lost.' : ''}</small>
    ${g.stewardship ? gardenMemory(g, year) : ''}
    ${previous ? `<p class="year-previous"><b>Full year ${year - 1}</b><small>${annual(previous)}</small></p>` : ''}
    ${packets.length ? `<div class="year-seed"><b>In the shed now</b><ul>${inventory[0]}</ul>${inventory.length > 1 ? `<details><summary>${inventory.length - 1} more saved</summary><ul>${inventory.slice(1).join('')}</ul></details>` : ''}<small>Try a new spot or change the date. Compare both sowings in Plots.</small></div>` : ''}
    ${plotsList || '<p>No planting, note or sample recorded yet for this year.</p>'}
    </article>`
}
