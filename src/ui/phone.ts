import {
  resultsFor,
  readyToCollect,
  type ProductId,
  GRID_HEIGHT,
  GRID_WIDTH,
  HAND_WATER_MM,
  GROWTH_MM,
  WEED_MM,
  FREEZING_F,
  advanceLimit,
  balance,
  dateLabel,
  dayPartName,
  dayPlan,
  equipment,
  hasMeter,
  pendingItem,
  waterState,
  cellWater,
  barrelState,
  routineLabel,
  targetDays,
  plantLabel,
  siblings,
  thinnable,
  trayStatus,
  trayDays,
  seedbedTemperature,
  type Lot,
  forecast,
  gardenYear,
  groundCover,
  isTomato,
  maxPicks,
  mm,
  plantsIn,
  positionLabel,
  spent,
  tonight,
  type Placed,
  productFor,
  soilProfiles,
  spacingFor,
  waterHistory,
  weather,
  type Bed,
  type Cultivar,
  type Garden,
  type JournalEntry,
} from '../core/index.ts'
import { depthCaption } from './plantingNotes.ts'
import { createGuide } from './guide.ts'
import { pendingVisits, plantUpdate, planText, visibleJournal, visibleStage } from './observations.ts'
import { soilReports } from './reports.ts'
import { compareSowings, plotHistory, noteEditor } from './memory.ts'
import { messageInbox } from './messages.ts'
import { drawPlaced } from '../art/index.ts'
import { button, regionName, safe, show, when, type Actions, type Play } from './controls.ts'
import { icon } from './icons.ts'
import { season } from '../core/calendar.ts'
import { yearPage } from './yearReview.ts'
import { plotSign } from './wateringCan.ts'
import { squareNames } from './plotZoom.ts'
import './phone.css'

const pages = {
  calendar: 'Calendar',
  plots: 'Plots',
  weather: 'Weather',
  water: 'Water',
  messages: 'Messages',
  guide: 'Field guide',
}
type Page = keyof typeof pages

function symbol(page: Page) {
  if (page === 'guide') return icon('book')
  if (page === 'plots') return icon('sprout')
  if (page === 'weather') return icon('sun')
  if (page === 'water') return icon('water')
  const paths =
    page === 'calendar'
      ? '<path fill="#fff3cc" d="M3 4h18v17H3z"/><path fill="#ef805b" d="M3 4h18v5H3z"/><path d="M8 2v5m8-5v5M7 13h2m2 0h2m2 0h2M7 17h2m2 0h2"/>'
      : '<path fill="#ffcd72" d="M21 20v-2H8V9h14v11z"/><path fill="#bbdf96" d="M2 3h16v11H7l-4 4v-4H2z"/><path d="M5 7h10M5 10h6"/>'
  return `<svg aria-hidden="true" class="icon" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#422b2a" stroke-width="1.6">${paths}</svg>`
}

function shortDate(day: number) {
  const [month, number] = dateLabel(day).split(' ')
  return `${month.slice(0, 3)} ${number}`
}

function notes(entries: JournalEntry[], dated = false) {
  return `<ol class="phone-notes">${entries
    .map(
      (entry) =>
        `<li class="${entry.type}">${dated ? `<small>${shortDate(entry.day)} · Year ${gardenYear(entry.day)}</small>` : ''}${safe(entry.text)}</li>`,
    )
    .join('')}</ol>`
}

function report(g: Garden) {
  const week = forecast(g)
  const cold = Math.min(...week.map((d) => d.low))
  const hot = Math.max(...week.map((d) => d.high))
  const scale = (value: number) => (100 * (value - cold)) / Math.max(hot - cold, 1)
  const rows = week.map(
    ({ day, low, high, rain }) =>
      `<tr><th scope="row">${day === g.day ? 'Today' : shortDate(day)}</th>
      <td>${low}°</td>
      <td class="phone-range"><div><i style="left:${scale(low)}%;width:${scale(high) - scale(low)}%"></i></div></td>
      <td>${high}°</td><td>${rain} mm</td></tr>`,
  )
  return `<h3>7-day forecast</h3>
    <p>Simulated air temperatures and rain for ${regionName(g)}, based on 1991–2020 monthly normals.</p>
    <table class="phone-forecast" aria-label="7-day forecast in degrees Fahrenheit and millimeters">
      <thead><tr><th>Day</th><th>Low</th><th>°F</th><th>High</th><th>Rain</th></tr></thead>
      <tbody>${rows.join('')}</tbody></table>
    <div class="phone-tip">${
      g.soil
        ? 'Rain reaches the beds when you end the day. ' +
          (cold <= FREEZING_F
            ? 'A freeze is in the forecast. Check your outdoor tomatoes.'
            : hasMeter(g)
              ? 'Check the water meter to see what the soil already holds.'
              : 'Check how the soil looks before watering.')
        : 'This garden uses the original growth rules. Only hand watering advances your crops.'
    }</div>
    ${button('open-meter', hasMeter(g) ? 'Water meter' : 'Water check', 'water')}`
}

function cropSummary(bed: Bed) {
  if (bed.squash) return 'Squash trial'
  const plants = plantsIn(bed)
  if (!plants.length) return 'Empty now'
  if (plants.length === 1) return productFor(plants[0].productId).crop
  const ready = plants.filter(readyToCollect)
  return `${plants.length} plants${ready.length ? ' · ' + ready.length + ' ready' : ''}`
}

function soilLog(g: Garden, bed: Bed) {
  const n = bed.nutrition
  if (!n) return ''
  const cover = bed.mulch
    ? 'Sheet mulch'
    : { bare: 'Bare soil', sprig: 'Weed sprig', mat: 'Weed mat' }[groundCover(bed)]
  const live = plantsIn(bed).reduce((sum, p) => sum + p.heldN, 0)
  const recent = visibleJournal(
    g,
    g.journal
      .filter(
        (e) =>
          e.bedId === bed.id &&
          [
            'soil',
            'cover',
            'weed',
            'clear',
            'thin',
            'equip',
            'castings',
            'applyProduct',
            'logPlot',
          ].includes(e.type),
      )
      .slice(-5),
  )
  if (g.living) {
    const hasSample = g.samples?.some((s) => s.bedId === bed.id)
    return `<details class="phone-soil"><summary>Soil &amp; reports · ${bed.sensor ? 'Sensor live' : hasSample ? 'Sample history' : cover}</summary>
      ${soilReports(g, bed)}
      ${recent.length ? '<b>Recent changes</b>' + notes(recent.reverse(), true) : ''}
      <div class="inline">${button('guide-soil', 'Reading the soil', 'book')}</div>
      </details>`
  }
  return `<details class="phone-soil"><summary>${cover} · ${n.available} N available</summary>
    <p>Simulated nitrogen points · ${live} in plants, ${n.roots} in roots and ${n.tops} in tops left in the soil.${n.compost ? ' Compost still holds ' + n.compost + '.' : ''}</p>
    <p>Moist soil lets roots, tops and compost release nitrogen as they decay. Tilling speeds root and top decay for three nights. Compost has added ${n.added} points. Harvesting, pruning, thinning and removal have taken out ${n.exported}.</p>
    ${recent.length ? '<b>Recent changes</b>' + notes(recent.reverse(), true) : ''}
    </details>`
}

function outlook(g: Garden, bed: Bed, p: Placed) {
  const row = tonight(g, g.seasonal ? dayPlan(g, bed) : bed).find((r) => r.p.id === p.id)
  if (!row) return ''
  const headline = row.loss
    ? 'At risk of loss'
    : p.stage === 'ready'
      ? spent(p)
        ? 'Finished'
        : 'Ready to harvest'
      : row.advances
        ? 'Growth expected'
        : 'Growth paused'
  const reason = safe(row.reason)
  const seedbed =
    g.seedbeds && p.stage === 'sown'
      ? `<small>Modeled seedbed · ${seedbedTemperature(g, bed, p.depthIn)}°F at ${p.depthIn}″</small>`
      : ''
  const nearest = Number.isFinite(row.nearest)
    ? 'Nearest plant ' + Number(row.nearest.toFixed(1)) + '″ away · '
    : ''
  return `<div class="phone-tip phone-outlook">
    <strong>Tonight · ${headline}</strong>
    <p>${reason}</p>
    ${seedbed}
    ${seedbed ? '' : `<small>${nearest}${Math.round(100 * row.shared)}% root area shared · ${Math.round(100 * row.shade)}% shade</small>`}
    <small>${mm(row.received)} / ${row.need} mm ${seedbed ? 'seedbed moisture' : 'water'}</small>
    ${seedbed ? '' : `<small>${p.heldN} N held · ${row.nitrogen} needed for the next step</small>`}</div>`
}

function waterMap(g: Garden, bed: Bed) {
  if (!bed.waterCells) return ''
  const cells = squareNames(bed).map((name, i) => {
    const { total, root, surface, surfaceCapacity, soggy } = cellWater(g, bed, i)
    const label =
      name +
      ' · ' +
      mm(total) +
      ' mm total · ' +
      mm(Math.min(surface, surfaceCapacity)) +
      ' seedbed · ' +
      mm(root) +
      ' root zone' +
      (soggy ? ' · Pooling' : '')
    return `<button type="button" data-read-square="${name}" tabindex="${i === 0 ? 0 : -1}" aria-label="${label}" class="${soggy ? 'pool' : surface >= 2 ? 'wet' : ''}">${name}</button>`
  })
  return `<details class="phone-squares"><summary>Water by square</summary>
    <small>Tap a square or use the arrow keys. Blue shows a damp surface. Orange marks pooling.</small>
    <div role="group" aria-label="Water held per square" style="--cols:${bed.width * 2}">${cells.join('')}</div>
    <output></output></details>`
}
function mountWaterMap(section: HTMLElement, bed: Bed) {
  const cells = [...section.querySelectorAll<HTMLButtonElement>('[data-read-square]')]
  if (!cells.length) return
  const reading = section.querySelector<HTMLOutputElement>('.phone-squares output')!
  const select = (active: HTMLButtonElement) => {
    for (const cell of cells) {
      cell.tabIndex = cell === active ? 0 : -1
      cell.setAttribute('aria-pressed', String(cell === active))
    }
    reading.value = active.getAttribute('aria-label')!
  }
  const width = bed.width * 2
  cells.forEach((cell, i) => {
    cell.onclick = () => select(cell)
    cell.onkeydown = (ev) => {
      const offsets: Record<string, number> = {
        ArrowLeft: i % width ? -1 : 0,
        ArrowRight: (i + 1) % width ? 1 : 0,
        ArrowUp: -width,
        ArrowDown: width,
      }
      if (!Object.hasOwn(offsets, ev.key)) return
      ev.preventDefault()
      const next = cells[i + offsets[ev.key]]
      if (next) {
        select(next)
        next.focus()
      }
    }
  })
  select(cells[0])
}
function waterPage(g: Garden, bed: Bed) {
  const state = waterState(g, bed)
  const actions = `<div class="inline">${button('guide-water', 'Watering guide', 'book')}</div>`
  const sign = safe(plotSign(g, bed))
  if (!hasMeter(g))
    return `
    <div class="phone-tip"><strong>At the surface</strong><p>${sign}</p></div>
    ${actions}
    <div class="phone-meter-locked">
      <b>Water meter</b>
      <p>${pendingItem(g, 'meter') ? 'On its way to the shed tomorrow.' : `Order one for ${equipment.meter.price} coins at the Hardware store on the house computer.`}</p>
      <small>One meter works across your garden. See moisture at two depths, check your watering history and set a level for automatic watering.</small>
    </div>`
  const history = waterHistory(g, bed)
  const timing = history
    .slice()
    .reverse()
    .map(({ day, applied, times, delivered }) => {
      if (!times?.length) return ''
      const loss = delivered !== undefined && applied !== undefined && delivered < applied
      return `<li><b>${shortDate(day)}</b> · ${times.map(dayPartName).join(', ')}${loss ? ` · ${mm(delivered)} of ${mm(applied)} mm reached the soil.` : ''}</li>`
    })
    .join('')
  const rows = history
    .slice()
    .reverse()
    .map(({ day, hand, automatic, rain, applied, count }) => {
      const amount = mm(applied ?? (count ?? 1) * HAND_WATER_MM) + ' mm'
      return `<tr><th scope="row">${day === g.day ? 'Today' : shortDate(day)}</th>
      <td>${hand ? amount : '—'}</td><td>${automatic ? amount : '—'}</td>
      <td>${day === g.day ? 'Pending' : rain + ' mm'}</td></tr>`
    })
  function layer(name: string, held: number, capacity: number) {
    return `<div class="phone-layer"><strong>${name}</strong><span>${mm(held)} / ${mm(capacity)} mm</span>
      <progress aria-label="${name} moisture in millimeters" max="${capacity}" value="${held}"></progress></div>`
  }
  // A flooded corner can coexist with a dry plot average. Subtract
  // localized pooling before reporting how much the surface layer holds.
  const pool = bed.waterCells
    ? bed.waterCells.reduce((sum, c) => sum + Math.max(0, c.moisture - state.capacity), 0) /
      bed.waterCells.length
    : Math.max(0, state.total - state.capacity)
  return `<div class="phone-meter-live">
    <div class="phone-line"><b>Water held now</b><strong>${mm(state.total)} mm</strong></div>
    <small>Plot averages · ${sign}</small>
    ${layer('Seedbed', Math.max(0, state.surface - pool), state.surfaceCapacity)}
    ${layer('Root zone', state.root, state.rootCapacity)}
    ${pool > 0 ? `<div class="phone-line"><strong>Pooling</strong><b>${mm(pool)} mm</b></div>` : ''}
    ${waterMap(g, bed)}
    </div>${actions}
    <h3>Water added · ${history.length === 1 ? 'Today' : history.length + ' days'}</h3>
    <table class="phone-watering" aria-label="Water added by day"><thead><tr><th>Day</th><th>By hand</th><th>Routine</th><th>Rain</th></tr></thead>
    <tbody>${rows.join('')}</tbody></table>
    <small>These are amounts applied. Rain arrives when the day ends.</small>
    ${timing ? `<details class="water-timing" ${history.some((h) => h.delivered !== undefined && h.delivered < h.applied!) ? 'open' : ''}><summary>Time of day &amp; delivery</summary><ol class="phone-notes">${timing}</ol></details>` : ''}`
}

function meter(g: Garden, bed: Bed, selected: Placed | undefined) {
  if (g.living) return waterPage(g, bed)
  const soil = g.soil && soilProfiles[g.soil]
  const history = waterHistory(g, bed)
  const hands = history.filter((d) => d.hand).length
  const automatic = history.filter((d) => d.automatic).length
  const rain = history.reduce((sum, d) => sum + d.rain, 0)
  const planned = dayPlan(g, bed)
  const result = balance(g, planned)
  const added = planned === bed ? 0 : HAND_WATER_MM
  const drained = result.overflow + added - ((planned.moisture ?? 0) - (bed.moisture ?? 0))
  const plants = plantsIn(bed)
  const picker =
    selected && bed.plants
      ? `<label>Plant forecast<select data-meter-plant>${plants.map((p, i) => `<option value="${i}" ${p.id === selected.id ? 'selected' : ''}>#${i + 1} · ${productFor(p.productId).crop} · ${plantLabel(p)}${p.inferred ? ' (inferred)' : ''}</option>`).join('')}</select></label>` +
        outlook(g, bed, selected)
      : ''
  const projected =
    bed.plant && bed.plant.stage !== 'ready'
      ? ` ${productFor(bed.plant.productId).name} would ${result.cold ? 'pause at a low of ' + result.low + '°F' : result.grows ? 'advance' : 'pause'} (${GROWTH_MM} mm needed).`
      : ''
  const rule = bed.plants
    ? 'Seeds share moisture at the planting site. As roots spread, they compete for water. Mulch slows evaporation.'
    : 'Daily loss is up to 3 mm, or 5 mm from 85°F.'
  const retained = soil
    ? `
    <div class="phone-balance">
      <strong>Water held now</strong><b>${mm(bed.moisture ?? 0)} / ${soil.capacity} mm</b>
      <progress aria-label="Water held in millimeters" value="${bed.moisture ?? 0}" max="${soil.capacity}"></progress>
      <small>${soil.name} · ${soil.sand}% sand · ${soil.silt}% silt · ${soil.clay}% clay</small>
    </div>
    ${picker}
    <p><strong>If you end the day now</strong><br>${added ? added + ' mm by routine · ' : ''}${result.rain} mm rain · ${mm(drained)} mm drained · ${mm(result.available)} mm available.${result.weeds ? ' Weeds would take ' + mm(result.weeds) + ' mm.' : ''}${projected} The bed would use ${mm(result.used)} mm at ${result.high}°F and keep ${mm(result.left)} mm for tomorrow.</p>
    ${soilLog(g, bed)}
    <details><summary>How the game counts water</summary>
    <p>The can adds ${HAND_WATER_MM} mm. Extra water drains past the bed’s capacity. A dense weed mat uses up to ${WEED_MM} mm before the growth check. ${bed.plants ? 'Check the forecast for each plant’s needs.' : 'Growth usually requires ' + GROWTH_MM + ' mm.'} ${rule} These are playtest settings.</p></details>`
    : '<p>In this garden, the game records hand watering only. One watered day gives a growing plant one day of progress.</p>'
  const rows = history
    .slice()
    .reverse()
    .map(
      ({ day, hand, automatic, rain }) =>
        `<tr><th scope="row">${day === g.day ? 'Today' : shortDate(day)}</th>
      <td>${hand ? (soil ? HAND_WATER_MM + ' mm' : 'Watered') : '—'}</td>
      ${g.seasonal ? `<td>${automatic ? HAND_WATER_MM + ' mm' : '—'}</td>` : ''}
      ${soil ? `<td>${day === g.day ? 'Pending' : rain + ' mm'}</td>` : ''}</tr>`,
    )
  return `${retained}
    <h3>Water added · ${history.length === 1 ? 'Today' : history.length + ' days'}</h3>
    <p>${
      soil
        ? `${hands * HAND_WATER_MM} mm by hand + ${g.seasonal ? automatic * HAND_WATER_MM + ' mm by routine + ' : ''}${rain} mm rain so far.`
        : `Watered by hand on ${hands} of ${history.length} days.`
    }</p>
    <table aria-label="Water added by day"><thead><tr><th>Day</th><th>By hand</th>${g.seasonal ? '<th>Routine</th>' : ''}${soil ? '<th>Rain</th>' : ''}</tr></thead>
    <tbody>${rows.join('')}</tbody></table>`
}

function map(g: Garden, index: number, selected?: string) {
  const beds = g.beds.map((bed, i) => {
    const { x, y, width, height } = bed
    const markers = plantsIn(bed).map(
      (p, j) => `<canvas width="24" height="30" data-plant="${i}" data-stem="${j}" aria-hidden="true"
      class="${p.id === selected ? 'chosen' : ''}" style="left:calc(${(100 * p.xIn) / (24 * width)}% + ${((p.seedIndex ?? 1) - ((p.seedCount ?? 1) + 1) / 2) * 5}px);bottom:${100 - (100 * p.yIn) / (24 * height)}%"></canvas>`,
    )
    return `<button type="button" data-do="phone-bed-${i}" aria-pressed="${index === i}" ${g.beds.length === 1 ? 'disabled' : ''}
      aria-label="Plot ${i + 1}, ${cropSummary(bed)}"
      style="grid-area:${y + 1}/${x + 1}/span ${height}/span ${width}">
      <b>${i + 1}</b>${markers.join('')}
    </button>`
  })
  return `<div class="phone-map" role="group" aria-label="${g.beds.length === 1 ? 'Plot location' : 'Choose a garden plot'}" style="--columns:${GRID_WIDTH};--rows:${GRID_HEIGHT}">${beds.join('')}</div>`
}

const origins = {
  nursery: 'Nursery',
  community: 'Swap box',
  cutting: 'Rooted cuttings',
  tray: 'Indoor trays',
  saved: 'Saved seed',
  volunteer: 'Volunteers',
} satisfies Record<Lot['source'], string>

function resultRows(g: Garden, id: ProductId, source?: Lot['source']) {
  return resultsFor(g, id, source)
    .filter((r) => !g.living || r.label !== 'Germinated')
    .filter((r) => r.completed + r.pending + r.removed + r.unknown + r.thinned)
    .map(
      (r) => `<div><b>${r.label}</b>
    <strong>${r.completed ? `${r.success} of ${r.completed} · ${Math.round((100 * r.success) / r.completed)}%` : 'No results yet'}</strong>
    <small>${r.pending} pending · ${r.removed} removed early${r.thinned ? ' · ' + r.thinned + ' thinned' : ''}${r.unknown ? ' · ' + r.unknown + ' unknown' : ''}</small></div>`,
    )
    .join('')
}
function gardenResults(g: Garden, id: ProductId) {
  const rows = resultRows(g, id)
  if (!rows) return ''
  const name = productFor(id)
  // A volunteer is first seen at emergence. There is no count of all the
  // loose seeds that fell, so keep it out of sowing success rates.
  const sources = (Object.keys(origins) as Lot['source'][]).filter(
    (source) =>
      source !== 'volunteer' && g.lots.some((lot) => lot.source === source && lot.productId === id),
  )
  const volunteerNote = g.lots.some((lot) => lot.source === 'volunteer' && lot.productId === id)
    ? ' Volunteers are excluded because we don’t know how many seeds fell.'
    : ''
  const filter =
    sources.length > 1
      ? `<label>Source<select data-origin="${id}"><option value="">All sources</option>${sources.map((s) => `<option value="${s}">${origins[s]}</option>`).join('')}</select></label>`
      : ''
  return `<details class="phone-results"><summary>Your results · ${name.name} ${name.form === 'seed' ? 'seeds' : 'starts'}</summary>
    <p>All plots in this garden, from the first planting with a recorded position. Site and care can vary.${volunteerNote}</p>
    ${filter}<div data-results>${rows}</div>
    <small>Each ${name.form === 'seed' ? 'seed' : 'start'} counts separately. Only known outcomes count toward each percentage. Removing a plant keeps any milestones it already reached. These results describe this simulated garden.</small></details>`
}

// Join by planting ID. Several crops can share a lot, day, or position over time.
function plantingRecords(g: Garden, bed: Bed) {
  const crops = new Map(plantsIn(bed).map((p) => [p.id, p]))
  const commands = new Map(g.commands.filter((c) => c.type === 'plant').map((c) => [c.id, c]))
  const logs = new Map<string, JournalEntry[]>()
  // Only a plant still in the ground during conversion got a default spot.
  let legacyId: string | undefined
  let inferredId: string | undefined
  for (const e of g.journal) {
    if (e.type === 'expand') inferredId = legacyId
    if (e.bedId !== bed.id || !e.plantingId) continue
    if (e.type === 'plant') legacyId = e.plantingId
    if (e.type === 'harvest') legacyId = undefined
    if (!logs.has(e.plantingId)) logs.set(e.plantingId, [])
    logs.get(e.plantingId)!.push(e)
  }
  return Array.from(logs, ([id, history]) => {
    const planting = history.find((e) => e.type === 'plant')!
    const product = productFor(planting.productId!)
    const active = crops.get(id)
    const inferred = id === inferredId || !!planting.spot
    const spot =
      commands.get(planting.commandId)?.spot ??
      planting.spot ??
      (inferred
        ? { xIn: bed.width * 12, yIn: bed.height * 12, depthIn: spacingFor(product.id).depthIn }
        : undefined)
    const outcome = history.findLast(
      (e) =>
        e.type === 'loss' ||
        e.type === 'clear' ||
        e.type === 'harvest' ||
        e.type === 'thin' ||
        e.type === 'saveSeed',
    )
    const status = active
      ? active.seasonal
        ? visibleStage(g, active)
        : spent(active)
          ? 'Finished'
          : active.stage === 'ready'
            ? 'Ready for harvest'
            : active.stage === 'sown'
              ? active.establishment === 'germinated'
                ? 'Germinated'
                : 'Waiting to emerge'
              : active.stage
      : outcome?.type === 'loss'
        ? 'Lost'
        : outcome?.type === 'thin'
          ? 'Thinned'
          : outcome?.type === 'clear'
            ? 'Cleared'
            : outcome?.type === 'saveSeed'
              ? 'Seed saved'
              : 'Harvested'
    return { id, planting, product, active, status, spot, inferred, history, outcome }
  }).reverse()
}
type RecordSet = ReturnType<typeof plantingRecords>

function timeline(g: Garden, bed: Bed, record: RecordSet[number], descendants: Map<string, Lot>) {
  if (!g.seasonal) return ''
  const { planting, active, history, product, outcome } = record
  const end = active ? g.day : (outcome?.day ?? g.day)
  const elapsed = end - planting.day
  const conversion = g.journal.findIndex((e) => e.type === 'season')
  const converted = conversion > g.journal.indexOf(planting)
  const emergence = history.find((e) => e.milestone === 'emergence')
  const bloom = history.find((e) => e.milestone === 'bloom')
  const cut = history.find((e) => e.type === 'flower' && e.color)
  const firstPick = history.find((e) => e.type === 'harvest')
  const seedSaved = history.find(
    (e) =>
      e.type === 'saveSeed' || (e.type === 'flower' && descendants.get(e.commandId)?.source === 'saved'),
  )
  const stamps = [
    emergence && 'Emerged ' + shortDate(emergence.day),
    bloom && 'First bloom ' + shortDate(bloom.day),
    cut && 'First cut ' + shortDate(cut.day),
    firstPick && 'First harvest ' + shortDate(firstPick.day),
    seedSaved && 'Seed saved ' + shortDate(seedSaved.day),
  ].filter(Boolean)
  const target = active ? targetDays(active) : 0
  function growth() {
    if (g.living && active) {
      const update = plantUpdate(g, active)
      return update ? `<small>${safe(update)}</small>` : ''
    }
    if (g.living || !active || spent(active)) return ''
    const remaining = target - active.progress
    if (active.picks)
      return remaining
        ? `<small>${remaining} growth ${remaining === 1 ? 'day' : 'days'} until the next pick</small>`
        : '<small>The second cluster is ready.</small>'
    return `<small>${active.progress} of ${target} growth days</small>
      <progress aria-label="Growth days" value="${active.progress}" max="${target}"></progress>`
  }
  return `<div class="phone-timeline">
    ${active ? `<canvas data-plant="${g.beds.indexOf(bed)}" data-stem="${plantsIn(bed).indexOf(active)}" width="24" height="30" aria-hidden="true"></canvas>` : ''}
    <div>
      <b>${elapsed} calendar ${elapsed === 1 ? 'day' : 'days'} in the bed</b>
      ${growth()}
      ${stamps.length ? `<small>${stamps.join(' · ')}</small>` : ''}
      ${converted ? '<small>Includes days recorded under the accelerated rules.</small>' : ''}
    </div></div>
    ${g.living ? '' : `<small><b>Packet timing</b> · ${safe(product.maturity)}${product.id === 'italian-roma-bush-seed' ? ' The game adds seedling time for direct sowing.' : ''}</small>`}`
}

function seedNumber(event: JournalEntry) {
  return (event.seedCount ?? 1) > 1 ? ` · Seed ${event.seedIndex} of ${event.seedCount}` : ''
}

function packetOrigin(lot: Lot) {
  return `${safe(lot.label!)} · ${shortDate(lot.receivedDay)} · Y${gardenYear(lot.receivedDay)}`
}

function flowerRecord(history: JournalEntry[], descendants: Map<string, Lot>) {
  const blooms = history.filter((e) => e.milestone === 'bloom').length
  if (!blooms) return ''
  const cut = history.filter((e) => e.type === 'flower' && e.color).length
  const packets = Array.from(descendants.values()).filter((lot) => lot.source === 'saved' && lot.label)
  const rows = packets
    .map(
      (lot) =>
        `<li>${packetOrigin(lot)}<small>${lot.remaining ? lot.remaining + ' left in shed' : 'None left in shed'}</small></li>`,
    )
    .join('')
  return `<details class="phone-flowers"><summary>Flowers · ${blooms} opened · ${cut} cut · ${packets.length} ${packets.length === 1 ? 'packet' : 'packets'}</summary>
    ${rows ? `<p>Saved heads · The color is the parent’s. Seedlings may differ.</p><ol class="phone-notes">${rows}</ol>` : '<p>No seeds collected from this plant.</p>'}
    <small>See the planting log for each head’s dates and care.</small></details>`
}
function seedGroup(bed: Bed, p: Placed) {
  if ((p.seedCount ?? 1) < 2) return ''
  const living = siblings(bed, p).length
  const emerged = thinnable(bed, p).length
  if (living < 2) return '<p>One remains in this hole.</p>'
  return `<div class="phone-tip phone-hole">
    <strong>${living} in this hole · ${emerged} emerged</strong>
    ${emerged > 1 ? 'Snip only the seedlings you want to remove.' : 'Check for extra seedlings after the next watering.'}
    </div>`
}

function insights(
  g: Garden,
  bed: Bed,
  records: RecordSet,
  selected: string | undefined,
  actions: Actions,
  viewCard: (cultivar: Cultivar) => void,
  jump: (plot: number, id: string) => void,
) {
  const current = records.find((r) => r.id === selected) ?? records.find((r) => r.active) ?? records[0]
  if (!current) return (bed.squash ? '' : '<p>No plantings recorded in this plot.</p>') + soilLog(g, bed)
  const { id, planting, product, active, status, spot, inferred, history, outcome } = current
  const choices = records.map(
    ({ id, planting, product, active, status, spot }, i) =>
      `<option value="${i}" ${current.id === id ? 'selected' : ''}>${active ? 'Now' : status + ' #' + (records.length - i)} · ${planting.spot ? 'Volunteer ' : ''}${product.crop} · ${active && spot ? positionLabel(spot) : shortDate(planting.day) + ' Y' + gardenYear(planting.day)}${seedNumber(planting)}</option>`,
  )
  const position = spot
    ? `<small class="phone-location">${inferred ? 'Inferred · ' : ''}${positionLabel(spot)} from top left${seedNumber(planting)}${depthCaption(product.id, spot.depthIn)}</small>`
    : '<small>Position and depth were not recorded.</small>'
  const lot = g.lots.find((l) => l.id === planting.lotId)
  function relative(event: JournalEntry | undefined, key: string, title: string) {
    if (!event?.plantingId) return ''
    const plot = g.beds.findIndex((b) => b.id === event.bedId)
    actions[key] = () => jump(plot, event.plantingId!)
    return button(key, `${title} · Plot ${plot + 1} · ${shortDate(event.day)}`)
  }
  const ancestor = (parentId: string | undefined, key: string, title: string) =>
    parentId
      ? relative(
          g.journal.find((e) => e.type === 'plant' && e.plantingId === parentId),
          key,
          title,
        )
      : ''
  const parent =
    ancestor(
      lot?.parentId,
      'phone-parent',
      lot?.source === 'saved' || lot?.source === 'volunteer' ? 'Seed parent' : 'Parent plant',
    ) + ancestor(lot?.pollenId, 'phone-pollen', 'Pollen donor')
  const descendants = new Map(
    g.lots.filter((l) => l.parentId === id || l.pollenId === id).map((l) => [l.id, l]),
  )
  const children = descendants.size
    ? g.journal
        .filter(
          (e) => e.type === 'plant' && e.lotId && descendants.has(e.lotId) && (e.seedIndex ?? 1) === 1,
        )
        .map((e, j) => {
          const child = descendants.get(e.lotId!)!
          const title =
            child.source === 'volunteer'
              ? 'Volunteer' + (child.headId ? ' from head ' + child.headId : '')
              : child.headId
                ? 'Head ' + child.headId + ' sown'
                : child.source === 'saved'
                  ? 'Saved seed'
                  : 'Rooted cutting'
          return relative(e, 'phone-child-' + j, title)
        })
        .join('')
    : ''
  const observation = history.findLast((e) => e.type === 'inspect')
  function plantingLabel() {
    switch (lot?.source) {
      case 'volunteer':
        return 'Volunteer' + (lot.headId ? ' from head ' + lot.headId : '') + ' ·'
      case 'saved':
        return 'Saved seed sown'
      case 'tray':
        return 'Indoor start planted'
      case 'cutting':
        return 'Rooted cutting planted'
      default:
        return product.form === 'seed' ? 'Sown' : 'Transplanted'
    }
  }
  const heading = `
    ${records.length > 1 ? `<label>Planting history<select data-history>${choices.join('')}</select></label>` : ''}
    <h3>${product.name.endsWith(product.crop) ? product.name : product.name + ' ' + product.crop}</h3>
    <p>${plantingLabel()} ${dateLabel(planting.day)}, Year ${gardenYear(planting.day)}${planting.when ? ' · ' + dayPartName(planting.when) : ''} · <b>${status}</b></p>
    ${position}
    ${lot?.label && lot.source === 'saved' ? `<small class="phone-location">Seed packet · ${packetOrigin(lot)}</small>` : ''}
    ${timeline(g, bed, current, descendants)}
    ${active ? seedGroup(bed, active) : ''}`
  actions['phone-card'] = () => viewCard(product.cultivar)
  if (g.living) {
    const publicHistory = visibleJournal(g, history)
    const last = publicHistory.at(-1)
    return `${heading}
    ${button('phone-card', 'Plant card', 'seeds')}
    ${last ? `<div class="phone-tip"><strong>Last entry · ${shortDate(last.day)}</strong><br>${safe(last.text)}</div>` : ''}
    ${product.cultivar === 'garden-zinnia' ? flowerRecord(history, descendants) : ''}
    ${parent || children ? `<div class="inline">${parent}${children}</div>` : ''}
    ${gardenResults(g, product.id)}
    <details><summary>Planting log (${publicHistory.length})</summary>${notes(publicHistory.slice().reverse(), true)}</details>
    ${soilLog(g, bed)}`
  }
  const lastEvidence = history.findLast((e) => e.type === 'conditions')
  const picks = history.filter((e) => e.type === 'harvest')
  const progress = active?.progress
  const end =
    active?.stage === 'ready' ? (history.findLast((e) => e.type === 'growth')?.day ?? g.day) : g.day
  const pauses = active && bed.plants ? active.pauses : Math.max(0, end - planting.day - (progress ?? 0))
  const explanation =
    !active && outcome
      ? safe(outcome.text)
      : active?.lastReason
        ? safe(active.lastReason)
        : lastEvidence
          ? safe(lastEvidence.text)
          : !g.soil
            ? 'In this garden, hand watering allows growth overnight. A dry day pauses progress.'
            : 'After your first night, the log will show what affected growth.'
  const harvest =
    active && bed.plants && isTomato(active)
      ? active.trusses && active.trusses.early === undefined
        ? 'Waiting for fruit set'
        : maxPicks(active)
          ? `${active.picks - (active.droppedPicks ?? 0)} of ${maxPicks(active)} fruit picks${active.droppedPicks ? ' · ' + active.droppedPicks + ' dropped' : ''}`
          : 'No fruit to harvest'
      : picks.length
        ? `${picks.length} ${picks.length === 1 ? 'harvest' : 'harvests'} · Last on ${shortDate(picks.at(-1)!.day)}`
        : ''
  return `${heading}
    ${active?.quality && !active.readyDay ? `<small>Root quality · ${active.quality}</small>` : ''}
    ${active?.readyDay ? `<small>Ready since ${dateLabel(active.readyDay)}${active.quality ? ' · Root quality · ' + active.quality : ''}</small>` : ''}
    ${button('phone-card', 'Plant card', 'seeds')}
    <div class="phone-tip"><strong>Growth insights</strong>
      ${active ? `<p>${g.seasonal ? '' : `${progress} of ${targetDays(active)} accelerated growth days · `}${pauses} ${pauses === 1 ? 'pause' : 'pauses'}${active.inferred && bed.plants ? ' since conversion' : ''}</p>` : ''}
      ${harvest ? `<p>${harvest}</p>` : ''}
      ${explanation}
      ${observation ? `<p><b>Last check · ${shortDate(observation.day)}</b><br>${safe(observation.text)}</p>` : ''}</div>
    ${active && bed.plants ? outlook(g, bed, active) + button('open-meter', 'Water meter', 'water') : ''}
    ${parent || children ? `<div class="inline">${parent}${children}</div>` : ''}
    ${gardenResults(g, product.id)}
    <details><summary>Planting log (${history.length})</summary>${bed.plants ? `<small>Includes ${g.seasonal ? 'stage changes' : 'growth days'} and changes during the first four pauses. The live insight keeps the latest result.</small>` : ''}${notes(history.slice().reverse(), true)}</details>
    ${soilLog(g, bed)}`
}

/** Device tabs can read garden records and write notes or messages. All
 * tools, inspections and visits stay in the yard behind the phone. */
export function phone(
  g: Garden,
  play: Play,
  tab: Page = 'calendar',
  bedIndex = 0,
  selectedId?: string,
  cardId?: string,
) {
  const guide = createGuide(render, cardId)
  const inbox = messageInbox(render)
  let previousPage: Page | undefined
  let comparing = false
  let writing = false
  let reviewYear: number | undefined
  let day = g.day
  let first = Math.max(1, g.day - 3)
  function updated(next: Garden) {
    g = next
    writing = false
    render()
  }

  function schedule() {
    if (!g.seasonal) return ''
    const today = season(g.day)
    if (tab === 'calendar')
      return g.memory && (g.stewardship || today.year > 1 || today.name !== 'Spring')
        ? button('phone-year', 'Year in review', 'book')
        : ''
    const bed = g.beds[bedIndex]
    if (!bed) return ''
    return `<small class="phone-plan"><b>${safe(routineLabel(bed))}</b> · ${safe(planText(g, bed))}</small>`
  }

  function tasks() {
    const crowded = g.beds.flatMap((bed, i) =>
      plantsIn(bed)
        .filter((p) => p.seedCount && p.seedCount > 1 && p.stage !== 'sown')
        .filter((p) => {
          const group = thinnable(bed, p)
          return group.length > 1 && group[0].id === p.id
        })
        .map(() => i + 1),
    )
    const alerts: string[] = []
    if (crowded.length) {
      const plots = [...new Set(crowded)]
      alerts.push(
        `<small><b>Check for thinning</b> · ${crowded.length} ${crowded.length === 1 ? 'hole' : 'holes'} in ${plots.length === 1 ? 'plot' : 'plots'} ${plots.join(', ')}.</small>`,
      )
    }
    const rooting = (g.cuttings ?? []).filter((c) => c.status === 'rooting')
    if (g.seasonal && rooting.length) {
      const due = Math.min(...rooting.map((c) => c.refreshed + 2))
      alerts.push(
        `<small><b>Rooting cuttings · ${rooting.length}</b> · Change the water ${due <= g.day ? 'today' : 'by ' + shortDate(due)}. Shed → Seed tray → Cuttings.</small>`,
      )
    }
    const trays = g.trays ?? []
    if (trays.length) {
      const statuses = trays.map((t) => trayStatus(g, t))
      const due = statuses.filter((t, i) => !trays[i].autoHarden && !t.wait).length
      const helped = trays.filter((t) => t.autoHarden).length
      const dry = statuses.filter((t) => t.dry).length
      const wet = statuses.filter((t) => t.wet).length
      const next = Math.min(...statuses.map((t) => g.day + trayDays(g) - t.growth))
      const reminders = []
      if (dry) reminders.push(dry === 1 ? 'One needs water.' : `${dry} need water.`)
      if (wet) reminders.push(wet === 1 ? 'One needs draining.' : `${wet} need draining.`)
      if (helped) reminders.push('Assisted outings for ' + helped + '.')
      if (due) reminders.push(`${due} ready for an outing today.`)
      if (!reminders.length)
        reminders.push(
          next > g.day
            ? `Check again on ${dateLabel(next)}.`
            : 'Check the forecast before the next outing.',
        )
      alerts.push(
        `<small><b>Shed → Seed tray · ${trays.length} Roma</b> · ${reminders.join(' ')}</small>`,
      )
    }
    return alerts.length ? `<div class="phone-tip">${alerts.join('')}</div>` : ''
  }

  function calendar(actions: Actions) {
    actions['phone-year'] = () => {
      const visit = season(Math.min(g.day, day))
      reviewYear = visit.year
      if (day === g.day && visit.name === 'Spring' && visit.year > 1) reviewYear--
      render()
    }
    actions['year-back'] = () => {
      reviewYear = undefined
      render()
    }
    if (reviewYear) return yearPage(g, reviewYear)
    const orders = pendingVisits(g)
    const journal = visibleJournal(g, g.journal)
    const marked = new Set([...journal.map((e) => e.day), ...orders.map((o) => o.dueDay)])
    const last = g.day + (g.seasonal ? Math.max(30, advanceLimit(g)) : 30)
    function visit(target: number, start: number) {
      day = Math.max(1, Math.min(last, target))
      first = Math.max(1, Math.min(last - 6, start))
      render()
    }
    actions.prev = () => visit(first - 1, first - 7)
    actions.next = () => visit(first + 7, first + 7)
    actions.today = () => visit(g.day, g.day - 3)
    actions.delivery = () => visit(orders[0].dueDay, orders[0].dueDay - 3)
    const days = Array.from({ length: 7 }, (_, i) => {
      const d = first + i
      actions['phone-day-' + d] = () => visit(d, first)
      const [month, number] = shortDate(d).split(' ')
      return `<button type="button" data-do="phone-day-${d}" aria-pressed="${day === d}"
        aria-label="${when(d)}${marked.has(d) ? ', activity' : ''}" ${d === g.day ? 'aria-current="date"' : ''}>
        <small>${month}</small>${number}<i class="${marked.has(d) ? 'marked' : ''}"></i></button>`
    })
    const daily = journal.filter((e) => e.day === day)
    // Keep plot sweeps to one line here. The plot and individual histories
    // retain all the observations behind that summary.
    const logs = new Set(daily.filter((e) => e.type === 'logPlot').map((e) => e.commandId))
    const records = daily.filter((e) => e.type !== 'inspect' || !logs.has(e.commandId))
    const reports = records
      .filter((e) => e.type === 'report')
      .map((e, i) => {
        const index = g.beds.findIndex((b) => b.id === e.bedId)
        const key = 'phone-report-' + i
        actions[key] = () => {
          bedIndex = index
          selectedId = undefined
          tab = 'plots'
          render()
          const record = document.querySelector<HTMLDetailsElement>('#panel .phone-soil')
          if (record) {
            record.open = true
            queueMicrotask(() => record.scrollIntoView({ block: 'start' }))
          }
        }
        return button(key, 'Soil report · Plot ' + (index + 1), 'folder')
      })
    const arriving = orders.filter((o) => o.dueDay === day).map((o) => `<p>${safe(o.label)}</p>`)
    const climate = g.soil && day <= g.day + 6 ? weather(g, day) : null
    const planted = g.beds.flatMap(plantsIn)
    const ready = planted.filter(readyToCollect).length
    return `<div class="phone-line">
      ${button('prev', '‹ Week', undefined, '', first === 1)}${button('today', 'Today')}${button('next', 'Week ›', undefined, '', first + 6 === last)}</div>
      <div class="phone-dates" role="group" aria-label="Dates with a dot have garden activity">${days.join('')}</div>
      <h3>${when(day)}</h3>
      ${climate ? `<p class="phone-air">${day < g.day ? 'Game weather' : 'Forecast'} · ${climate.low}–${climate.high}°F · ${climate.rain} mm rain</p>` : ''}
      ${schedule()}
      ${
        day === g.day
          ? `${planted.length ? `<small>${planted.length} planted · ${ready} ready</small>` : ''}${tasks()}`
          : ''
      }
      ${arriving.join('')}${reports.length ? '<div class="inline">' + reports.join('') + '</div>' : ''}${records.length ? notes(records.reverse()) : !arriving.length ? `<p>${day > g.day ? 'Nothing scheduled.' : 'No entries for this day. See Plots for planting history.'}</p>` : ''}
      ${orders.length && orders[0].dueDay !== day ? button('delivery', 'Next arrival · ' + shortDate(orders[0].dueDay), 'folder') : ''}`
  }

  function render() {
    const bed = g.beds[bedIndex]
    const actions: Actions = {
      back: () => open(previousPage ?? 'calendar'),
      'open-meter': () => open('water'),
      'guide-water': () => open('guide', 'tilth.water'),
      'guide-soil': () => open('guide', 'tilth.soil'),
    }
    function open(page: Page, card?: string) {
      comparing = false
      writing = false
      reviewYear = undefined
      if (page === 'guide') {
        if (tab !== 'guide') previousPage = tab
        if (card || tab === 'guide') guide.select(card)
      }
      if (page === 'messages') inbox.list()
      tab = page
      render()
    }
    const navigation = (Object.keys(pages) as Page[]).map((page) => {
      actions['phone-' + page] = () => open(page)
      return `<button type="button" data-do="phone-${page}" aria-pressed="${page === tab}" aria-label="${pages[page]}">${symbol(page)}${page === 'guide' ? 'Guide' : pages[page]}</button>`
    })
    const crops = bed ? plantsIn(bed) : []
    const records = bed && tab === 'plots' ? plantingRecords(g, bed) : []
    const focus = crops.find((p) => p.id === selectedId) ?? crops.at(-1)
    function choose(i: number, id?: string) {
      comparing = false
      bedIndex = i
      selectedId = id
      render()
    }
    const comparison = comparing
      ? compareSowings(g, bedIndex, selectedId, actions, () => open('plots'), choose)
      : undefined
    const editor = writing ? noteEditor(g, bedIndex, play, updated, actions) : undefined
    function plotActions() {
      if (!g.memory) return ''
      actions['plot-note'] = () => {
        writing = true
        render()
      }
      actions['compare-sowings'] = () => {
        comparing = true
        render()
      }
      return `<div class="plot-log-bar">
        <div class="inline">${button('compare-sowings', 'Compare sowings', 'book')}${button('plot-note', 'Add note')}</div>
        ${plotHistory(g, bedIndex)}
        ${
          bed.squash
            ? notes(
                g.journal
                  .filter(
                    (e) => e.bedId === bed.id && e.type === 'squash' && e.day >= bed.squash!.opened - 1,
                  )
                  .slice(-4)
                  .reverse(),
                true,
              )
            : ''
        }
      </div>`
    }
    function plots() {
      if (editor)
        return `<div class="plot-note"><h3>Note for plot ${bedIndex + 1}</h3>${editor.body}</div>`
      if (comparison) return comparison.body
      const title = tab === 'plots' ? 'Plot records' : hasMeter(g) ? 'Water meter' : 'Watering'
      const barrels = barrelState(g)
      const storage =
        tab === 'water' && barrels.count
          ? `<div class="phone-line phone-reserve"><b>Rain storage</b><span>${mm(barrels.litres)} / ${barrels.capacity} L</span></div>`
          : ''
      if (!bed)
        return `<h3>${title}</h3>${storage}<p>Place a bed in the yard to start tracking plantings and water here.</p>${schedule()}`
      const options = g.beds.map((b, i) => {
        actions['phone-bed-' + i] = () => choose(i)
        return `<option value="${i}" ${i === bedIndex ? 'selected' : ''}>Plot ${i + 1} · ${b.kind === 'raised' ? 'Raised' : 'In-ground'} · ${cropSummary(b)}</option>`
      })
      const single = g.beds.length === 1 && tab === 'plots'
      return `${single ? `<div class="phone-single">${map(g, bedIndex, selectedId ?? focus?.id)}<h3>Plot 1<small>${cropSummary(bed)}</small></h3></div>` : `<label>${title}<select data-bed>${options.join('')}</select></label>`}
        ${tab === 'plots' && g.living ? '' : schedule()}
        ${
          tab === 'plots'
            ? (single ? '' : map(g, bedIndex, selectedId ?? focus?.id)) +
              plotActions() +
              insights(
                g,
                bed,
                records,
                selectedId,
                actions,
                (cultivar) => open('guide', 'plant.' + cultivar),
                choose,
              )
            : storage + meter(g, bed, focus)
        }`
    }
    const body =
      tab === 'guide'
        ? guide.body(g, actions)
        : tab === 'calendar'
          ? calendar(actions)
          : tab === 'weather'
            ? report(g)
            : tab === 'messages'
              ? inbox.body(g, actions, play, updated)
              : plots()
    const back = reviewYear
      ? button('year-back', '‹ Calendar')
      : tab === 'guide' && previousPage
        ? button('back', '‹ ' + pages[previousPage])
        : ''
    const previousFocus = document.querySelector<HTMLElement>('#panel.phone :focus-visible')
    const section = show(
      'Garden phone',
      `<div class="phone-status">${regionName(g)}${g.living ? '' : ' · ' + (g.soil ? soilProfiles[g.soil].name : 'Hand water only')}${g.seasonal ? '' : ' · Accelerated'}<b>${shortDate(g.day)} · Y${gardenYear(g.day)}</b></div>
      <nav aria-label="Garden phone">${navigation.join('')}</nav>
      <div class="phone-content" role="region" aria-label="${pages[tab]}" tabindex="0">${body}</div>
      ${back ? '<footer>' + back + '</footer>' : ''}`,
      actions,
      'phone',
    )
    if (tab === 'guide') guide.mount(section)
    if (tab === 'messages') inbox.mount(section)
    editor?.mount(section)
    if (tab === 'water' && bed) mountWaterMap(section, bed)
    comparison?.mount(section)
    // Keep keyboard focus on the selected date, tab or bed after the panel refreshes.
    if (previousFocus) {
      const key = previousFocus.dataset.do
      const selector = key
        ? `button[data-do="${CSS.escape(key)}"]`
        : previousFocus.hasAttribute('data-year')
          ? '[data-year]'
          : previousFocus.hasAttribute('data-history')
            ? '[data-history]'
            : previousFocus.hasAttribute('data-meter-plant')
              ? '[data-meter-plant]'
              : '[data-bed]'
      if (key || previousFocus instanceof HTMLSelectElement)
        queueMicrotask(() => section.querySelector<HTMLElement>(selector)?.focus())
    }
    section.onchange = (event) => {
      const field = event.target as HTMLSelectElement
      if (field.hasAttribute('data-year')) {
        reviewYear = Number(field.value)
        render()
      }
      if (field.hasAttribute('data-bed')) choose(Number(field.value))
      if (field.hasAttribute('data-history')) choose(bedIndex, records[Number(field.value)].id)
      if (field.hasAttribute('data-origin')) {
        const source = field.value || undefined
        section.querySelector('[data-results]')!.innerHTML =
          resultRows(g, field.dataset.origin as ProductId, source as Lot['source'] | undefined) ||
          '<p>No records from this source yet.</p>'
      }
      if (field.hasAttribute('data-meter-plant')) choose(bedIndex, crops[Number(field.value)].id)
    }
    for (const canvas of section.querySelectorAll<HTMLCanvasElement>('canvas[data-plant]')) {
      const plant = plantsIn(g.beds[Number(canvas.dataset.plant)])[Number(canvas.dataset.stem)]
      drawPlaced(canvas.getContext('2d')!, 12, 29, plant)
    }
  }
  render()
}
