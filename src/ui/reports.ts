import { seedbedTemperature } from '../core/seedbed.ts'
import { waterState } from '../core/hydrology.ts'
import {
  dateLabel,
  gardenYear,
  highSupply,
  soilProfiles,
  type Bed,
  type Garden,
  type Nutrition,
  type SoilSample,
} from '../core/index.ts'
import './reports.css'
import { lowActivity, slowPH } from '../core/soilLife.ts'

const stamp = (day: number) => dateLabel(day) + ' · Year ' + gardenYear(day)

type Reading = Pick<
  SoilSample,
  'life' | 'nutrition' | 'phosphorus' | 'potassium' | 'held' | 'heldP' | 'heldK'
>
function soilLife({ life }: Reading) {
  if (!life) return ''
  const limiting = [slowPH(life) && 'pH', lowActivity(life) && 'low microbial activity'].filter(Boolean)
  const note = limiting.length
    ? 'Nutrient release slowed by ' + limiting.join(' and ') + '.'
    : 'Cold, dry or waterlogged soil can slow nutrient release.'
  return `<p><strong>pH ${life.ph.toFixed(1)}</strong> · Organic matter ${Math.round(life.organic)}/100 · Microbial activity ${life.activity}/100
    <small>Simulated indices. ${note}</small></p>`
}
function breakdown(reading: Reading, prior?: SoilSample) {
  const { nutrition: n, phosphorus: p, potassium: k } = reading
  const columns = [
    {
      symbol: 'N',
      name: 'Nitrogen',
      supply: n,
      held: reading.held,
      last: prior?.nutrition,
      limit: highSupply.n,
    },
    {
      symbol: 'P',
      name: 'Phosphorus',
      supply: p,
      held: reading.heldP,
      last: prior?.phosphorus,
      limit: highSupply.p,
    },
    {
      symbol: 'K',
      name: 'Potassium',
      supply: k,
      held: reading.heldK,
      last: prior?.potassium,
      limit: highSupply.k,
    },
  ]
  const exhausted = columns.filter((c) => c.supply?.available === 0).map((c) => c.name)
  const high = columns.filter((c) => c.supply && c.supply.available > c.limit).map((c) => c.name)
  const delta = columns
    .map(({ symbol, supply, last }) => {
      if (!supply || !last) return ''
      const value = supply.available - last.available
      return symbol + ' ' + (value > 0 ? '+' : '') + value
    })
    .filter(Boolean)
  function row(label: string, value: (supply: Nutrition, held?: number) => number | undefined) {
    const cells = columns.map(
      ({ supply, held }) => `<td>${supply ? (value(supply, held) ?? '—') : '—'}</td>`,
    )
    return `<tr><th scope="row">${label}</th>${cells.join('')}</tr>`
  }
  return `<div class="mineral-readings">
  <b>${n.available} available N points</b>
  ${p && k ? `<strong class="available-p">${p.available} available P points</strong><strong class="available-k">${k.available} available K points</strong>` : '<small>P and K were not measured in this sample.</small>'}
  </div>
  ${prior && delta.length ? `<small>Since ${stamp(prior.day)} · ${delta.join(' · ')}</small>` : ''}
  ${soilLife(reading)}
  ${exhausted.length ? `<small class="mineral-caution">Depleted · ${exhausted.join(', ')}. Growth can pause when a plant needs more.</small>` : ''}
  ${high.length ? `<small class="mineral-caution">High supply · ${high.join(', ')}. More fertilizer can slow growth.</small>` : ''}
  <details class="report-ledger"><summary>Trace the nutrients</summary>
    <table aria-label="Nutrient balance in game points"><thead><tr><th scope="col">Game points</th>${columns.map((c) => `<th scope="col" title="${c.name}">${c.symbol}</th>`).join('')}</tr></thead>
    <tbody>
    ${row('Available', (l) => l.available)}
    ${n.initialReserve !== undefined ? row('Slow reserve', (l) => l.reserve) + row('Released to date', (l) => (l.initialReserve ?? 0) - (l.reserve ?? 0)) : ''}
    ${row('Held in crops', (_, held) => held)}
    ${row('Roots left', (l) => l.roots)}
    ${row('Tops left', (l) => l.tops)}
    ${row('Compost reserve', (l) => l.compost ?? 0)}
    ${row('Removed', (l) => l.exported)}
    ${row('Added', (l) => l.added)}
    </tbody></table>
    <small>N · Nitrogen &nbsp; P · Phosphorus &nbsp; K · Potassium</small>
    ${n.initialReserve !== undefined ? '<small>Slow reserves are finite. Released points have already entered the balance. Compost and crop remains are counted separately.</small>' : ''}
    <small>These game points cannot determine a fertilizer rate.</small></details>`
}

const caveat =
  '<small>Game points describe the simulation only. They cannot tell you how much fertilizer to use.</small>'
function basic(s: SoilSample) {
  const band = (n: Nutrition | undefined, max: number) =>
    !n ? 'Unknown' : n.available < max / 5 ? 'Low' : n.available > max ? 'High' : 'Moderate'
  return `<p>${s.life ? 'pH about ' + (Math.round(s.life.ph * 2) / 2).toFixed(1) + ' · ' : ''}${soilProfiles[s.soil].name}</p>
    <p>N · ${band(s.nutrition, highSupply.n)} &nbsp; P · ${band(s.phosphorus, highSupply.p)} &nbsp; K · ${band(s.potassium, highSupply.k)}</p><small>Approximate ranges on the sample date. A lab report adds detail.</small>`
}
function instrument(g: Garden, b: Bed, model: string) {
  if (!g.stewardship) return model
  const w = waterState(g, b)
  return `<p><b>Soil temperature · ${Math.round(seedbedTemperature(g, b, 2))}°F</b> at 2 in<br>Moisture · ${Math.round((100 * w.total) / w.capacity)}% of storage capacity</p>
    <small>Simulated plot average · ${w.sign} Use a soil test for nutrients.</small>
    <details class="simulation-ledger"><summary>Behind the simulation · Game points</summary>${caveat}${model}</details>`
}
// Historical readings come from the sealed sample, never the current plot.
// Keep the optional game ledger separate from the live instrument.
export function soilReports(g: Garden, b: Bed) {
  const samples = (g.samples ?? []).filter((s) => s.bedId === b.id).reverse()
  const live =
    b.sensor && b.nutrition
      ? `<div class="soil-reading live-reading"><small>● Live sensor · ${stamp(g.day)}</small>
 ${instrument(
   g,
   b,
   breakdown({
     life: b.life,
     nutrition: b.nutrition,
     phosphorus: b.phosphorus,
     potassium: b.potassium,
     held: b.plants!.reduce((sum, p) => sum + p.heldN, 0),
     heldP: b.plants!.reduce((sum, p) => sum + (p.heldP ?? 0), 0),
     heldK: b.plants!.reduce((sum, p) => sum + (p.heldK ?? 0), 0),
   }),
 )}</div>`
      : ''
  const reports = samples
    .map((s, i) => {
      if (s.dueDay > g.day)
        return `<p class="pending-report">Sample taken ${stamp(s.day)}<small>Report due ${stamp(s.dueDay)}</small></p>`
      const soil = soilProfiles[s.soil]
      return `<details class="soil-reading sample-report">
   <summary>${s.lab ? 'Lab analysis' : s.basic ? 'Basic sample' : 'Sample'} · ${stamp(s.day)}</summary>
   <small>Reported ${stamp(s.dueDay)} · 0–${s.depthIn} in composite · ${s.mulch ? 'Sheet mulch' : 'Uncovered'}</small>
   ${
     s.basic
       ? basic(s)
       : `${s.lab ? caveat : ''}<p>${soil.name} · ${soil.sand}% sand, ${soil.silt}% silt, ${soil.clay}% clay</p>
   ${breakdown(
     s,
     samples.slice(i + 1).find((x) => !x.basic),
   )}
   <small>Snapshot from the day you sampled. Game units only.</small>`
   }
   </details>`
    })
    .join('')
  return `<div class="soil-reports">${live}${reports}${live || reports ? '' : '<small>For a dated soil report, take a sample in Soil care. Install a soil sensor for live ' + (g.stewardship ? 'moisture and temperature' : 'nutrient readings') + '. Find both at the hardware store on the house computer.</small>'}</div>`
}
