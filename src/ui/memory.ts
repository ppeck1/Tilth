import {
  dateLabel,
  dayPartName,
  positionLabel,
  gardenYear,
  matchesSowing,
  PLOT_NOTE_LIMIT,
  productFor,
  sowings,
  unloggedPlants,
  weather,
  type Garden,
  type JournalEntry,
  type ScoutStep,
  type Sowing,
} from '../core/index.ts'
import { button, safe, show, when, type Actions, type Play } from './controls.ts'
import { inchesLabel } from './plantingNotes.ts'
import { visibleJournal } from './observations.ts'
import './memory.css'

function stamp(day: number) {
  const [month, d] = dateLabel(day).split(' ')
  return month.slice(0, 3) + ' ' + d + ' · Y' + gardenYear(day)
}

// Keep notes inside the device that opened them. Only the plot can record a physical inspection.
export function noteEditor(
  g: Garden,
  index: number,
  play: Play,
  back: (next: Garden) => void,
  actions: Actions,
) {
  const body = `
  <p>${when(g.day)}</p>
  <label>What did you notice?
    <textarea name="plotNote" rows="4" maxlength="${PLOT_NOTE_LIMIT}" placeholder="The west row looks pale after two rainy days."></textarea>
  </label>
  <small>Saved with this plot. Add your own observations or an idea to try next time.</small>
  <div class="inline">${button('cancel-note', 'Cancel')}${button('save-note', 'Save note', 'book', 'primary', true)}</div>`
  let field: HTMLTextAreaElement
  const content = () => field.value.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim()
  actions['cancel-note'] = () => back(g)
  actions['save-note'] = () => play({ type: 'logPlot', bedId: g.beds[index].id, note: content() }, back)
  return {
    body,
    mount(section: HTMLElement) {
      field = section.querySelector('textarea')!
      const save = section.querySelector<HTMLButtonElement>('[data-do=save-note]')!
      field.oninput = () => {
        save.disabled = !content()
      }
      queueMicrotask(() => field.focus())
    },
  }
}

function addNote(g: Garden, index: number, play: Play, back: (next: Garden) => void) {
  const actions: Actions = {}
  const editor = noteEditor(g, index, play, back, actions)
  editor.mount(show('Note for plot ' + (index + 1), editor.body, actions, 'plot-note', 'book'))
}

function groupSigns(events: JournalEntry[]) {
  const groups = new Map<string, number>()
  const shoots = events.flatMap((e) => e.scout ?? [])
  if (shoots.length) {
    const counts = [
      `${shoots.length} radish ${shoots.length === 1 ? 'shoot' : 'shoots'}`,
      shoots.filter((s) => s.aphids).length + ' with aphids',
      shoots.filter((s) => s.beetles).length + ' with lady beetles',
      shoots.filter((s) => s.curled).length + ' curled',
    ]
    groups.set(counts.join(' · '), 1)
  }
  for (const e of events) {
    if (e.scout) continue
    const text = e.text.replace(/^Plot \d+ · /, '').replace('Practice observation. ', 'Practice · ')
    groups.set(text, (groups.get(text) ?? 0) + 1)
  }
  return Array.from(
    groups,
    ([sign, n]) => `<small>${n > 1 ? '<b>×' + n + '</b> ' : ''}${safe(sign)}</small>`,
  ).join('')
}

export function plotLogBar(
  g: Garden,
  i: number,
  play: Play,
  back: (next: Garden) => void,
  actions: Actions,
) {
  if (!g.memory) return ''
  const bed = g.beds[i]
  const pending = unloggedPlants(g, bed)
  actions['log-plot'] = () => play({ type: 'logPlot', bedId: bed.id }, back)
  actions['plot-note'] = () => addNote(g, i, play, back)
  const log = bed.plants?.length
    ? button(
        'log-plot',
        pending.length ? 'Log plot · ' + pending.length : 'Logged today',
        'lens',
        '',
        !pending.length,
      )
    : ''
  return `<div class="plot-log-bar">
 <div class="inline">${log}${button('plot-note', 'Add note', 'book')}</div>
 ${plotHistory(g, i)}
 </div>`
}

export function plotHistory(g: Garden, i: number) {
  const bed = g.beds[i]
  const entries = g.journal.filter((e) => e.bedId === bed.id && e.type === 'logPlot').reverse()
  const recent = entries.slice(0, 7)
  const checks = new Map(recent.map((e) => [e.commandId, [] as JournalEntry[]]))
  for (const e of g.journal) if (e.type === 'inspect') checks.get(e.commandId)?.push(e)
  const history = recent
    .map((e) => {
      const signs = checks.get(e.commandId)!
      const text = safe(e.text.replace(/^Plot \d+ · /, ''))
      return `<li><b>${stamp(e.day)}</b> · ${text}${signs.length ? groupSigns(signs) : ''}</li>`
    })
    .join('')
  return entries.length
    ? `<details class="plot-log"><summary>Plot log · ${entries.length} ${entries.length === 1 ? 'entry' : 'entries'}</summary>
 <ol>${history}</ol>${entries.length > recent.length ? '<small>Older entries are on the calendar.</small>' : ''}</details>`
    : ''
}

const unknown = 'Not recorded'
function gap(row: Sowing) {
  if (!row.spot || row.unknownGap) return unknown
  return row.closest === undefined ? 'No other hole' : Number(row.closest.toFixed(1)) + ' in'
}
function label(row: Sowing) {
  const crop = productFor(row.planting.productId!)
  const position = row.spot ? ` · ${row.spot.xIn}″ × ${row.spot.yIn}″` : ''
  return `Plot ${row.plot}${position} · ${crop.name} · ${stamp(row.planting.day)}${row.packet?.label ? ' · ' + row.packet.label : ''}`
}

function conditions(g: Garden, row: Sowing) {
  if (!row.spot) return unknown
  const end = row.end ?? g.day
  if (row.planting.day === end) return 'No full day yet'
  let low = Infinity,
    high = -Infinity,
    rainy = 0
  for (let d = row.planting.day; d < end; d++) {
    const w = weather(g, d)
    low = Math.min(low, w.low)
    high = Math.max(high, w.high)
    if (w.rain > 0) rainy++
  }
  return `${low}–${high}°F · ${rainy} rainy ${rainy === 1 ? 'day' : 'days'}`
}

function samples(g: Garden, row: Sowing) {
  const ids = new Set(row.care.filter((e) => e.type === 'sample').map((e) => e.commandId))
  const last = g.samples?.findLast((s) => ids.has(s.id) && s.dueDay <= g.day)
  if (!last) return ids.size ? 'Report pending' : 'No sample'
  return `${stamp(last.day)}<br>N ${last.nutrition.available} · P ${last.phosphorus?.available ?? '?'} · K ${last.potassium?.available ?? '?'}`
}

function elapsed(row: Sowing, event: JournalEntry | undefined) {
  if (!event) return unknown
  const days = event.day - row.planting.day
  return stamp(event.day) + '<br>' + days + (days === 1 ? ' day' : ' days') + ' later'
}
function planted(row: Sowing) {
  const p = productFor(row.planting.productId!)
  const n = row.members.length
  const form =
    row.source === 'volunteer'
      ? 'Volunteer · depth estimated'
      : row.source === 'cutting'
        ? 'Rooted cutting'
        : row.source === 'tray'
          ? 'Indoor start'
          : p.form === 'start'
            ? 'Transplant'
            : n + (row.source === 'saved' ? ' saved' : '') + (n === 1 ? ' seed' : ' seeds')
  return (
    p.name +
    '<br>' +
    form +
    (row.packet?.label ? '<br>' + safe(row.packet.label) + ' · ' + stamp(row.packet.receivedDay) : '')
  )
}
function thatVisit(e: JournalEntry) {
  return stamp(e.day) + ' · ' + safe(e.text.replace(/^Plot \d+ · /, ''))
}

function scoutStep(step: ScoutStep) {
  if (step.kind === 'handPick')
    return `<span class="memory-intervention">Picked off ${step.count} aphid${step.count === 1 ? '' : 's'} by hand</span>`
  if (step.kind !== 'check') {
    const label =
      step.kind === 'mesh'
        ? step.install
          ? 'Mesh installed'
          : 'Mesh removed'
        : step.kind === 'soap'
          ? 'Insecticidal soap'
          : step.targeted
            ? 'Broad spray'
            : 'Broad spray on other shoots'
    return `<span class="memory-intervention">${label}</span>`
  }
  const { reading, previous } = step
  function count(key: 'aphids' | 'beetles', name: string) {
    const n = reading[key]
    const delta = previous ? n - previous[key] : 0
    const change = previous ? ` <strong>(${delta > 0 ? '+' : ''}${delta})</strong>` : ''
    return `<span>${n} ${name}${n === 1 ? '' : 's'}${change}</span>`
  }
  const signs = [step.mesh && 'Under mesh', reading.curled && 'Curled leaves'].filter(Boolean)
  return `${count('aphids', 'aphid')}${count('beetles', 'beetle')}${signs.length ? '<small>' + signs.join(' · ') + '</small>' : ''}`
}

function scoutHistory(row: Sowing, id: string) {
  const trail = row.scouting.get(id)
  if (!trail) return 'No shoot counts logged'
  // Keep treatments in play order within each day. A pre-treatment count
  // must stay above the treatment, even when newer dates come first.
  const byDay = new Map<number, ScoutStep[]>()
  for (const step of trail) {
    const visits = byDay.get(step.day) ?? []
    visits.push(step)
    byDay.set(step.day, visits)
  }
  const items = Array.from(byDay).reverse()
  const list = (days: typeof items) =>
    `<ol class="memory-trail">${days.map(([day, visits]) => `<li><b>${stamp(day)}</b>${visits.map(scoutStep).join('')}</li>`).join('')}</ol>`
  const earlier =
    items.length > 4
      ? `<details><summary>Earlier (${items.length - 4})</summary>${list(items.slice(4))}</details>`
      : ''
  const followUp = !row.active.has(id)
    ? 'Plant removed'
    : trail.at(-1)?.kind !== 'check'
      ? 'Awaiting a new check'
      : ''
  const untreated = trail.every((s) => s.kind === 'check' || s.kind === 'mesh') && trail.length > 1
  return `${list(items.slice(0, 4))}${earlier}${untreated ? '<small>No insect treatment on this shoot since the first check.</small>' : ''}${followUp ? '<small>' + followUp + '</small>' : ''}`
}

function scoutComparison(rows: Sowing[]) {
  if (!rows.some((r) => r.scouting.size)) return ''
  return `<details class="memory-scout"><summary>Aphids &amp; lady beetles</summary>
    <small>One shoot per plant, newest day first. Changes in parentheses compare with its last check.</small>
    <div class="memory-pair">${rows.map(() => '<div data-scout-column></div>').join('')}</div>
  </details>`
}

function mountScouts(section: HTMLElement, rows: Sowing[], picks: Map<Sowing, string>) {
  section.querySelectorAll<HTMLElement>('[data-scout-column]').forEach((column, i) => {
    const row = rows[i]
    const id =
      picks.get(row) ??
      row.members.find((m) => row.active.has(m) && row.scouting.has(m)) ??
      row.members.find((m) => row.scouting.has(m))
    if (!id || !row.scouting.size) {
      column.textContent = 'No shoot counts logged'
      return
    }
    picks.set(row, id)
    const picker =
      row.members.length === 1
        ? rows.some((r) => r.scouting.size && r.members.length > 1)
          ? '<b class="memory-one">Single seed</b>'
          : ''
        : `<select data-scout-plant aria-label="Seedling in sowing ${i === 0 ? 'A' : 'B'}">${row.members.map((m, n) => `<option value="${n}" ${id === m ? 'selected' : ''}>Seed ${n + 1}</option>`).join('')}</select>`
    column.innerHTML = picker + `<div aria-live="polite">${scoutHistory(row, id)}</div>`
    const field = column.querySelector<HTMLSelectElement>('[data-scout-plant]')
    if (field)
      field.onchange = () => {
        const member = row.members[Number(field.value)]
        picks.set(row, member)
        column.querySelector('div')!.innerHTML = scoutHistory(row, member)
      }
  })
}

function cards(g: Garden, a: Sowing, b: Sowing) {
  function pair(title: string, render: (s: Sowing) => string) {
    const left = render(a),
      right = render(b)
    return `<div class="memory-pair"><b>${title}</b><div>${left}</div><div>${right}</div></div>`
  }
  function watering(r: Sowing) {
    const e = r.care.findLast((e) => e.type === 'water')
    return e
      ? stamp(e.day) + '<br>' + (e.automatic ? 'Routine' : 'By hand') + ' · ' + (e.when ?? 'time unknown')
      : 'None logged'
  }
  function care(r: Sowing) {
    const actions = r.care.filter((e) =>
      ['soil', 'equip', 'castings', 'applyProduct', 'weed'].includes(e.type),
    )
    const last = visibleJournal(g, actions.slice(-3))
    return last.map(thatVisit).join('<br>') || 'None logged'
  }
  function signs(r: Sowing) {
    const last = r.events.findLast((e) => e.type === 'inspect')
    if (!last) return 'No observations'
    const observations = r.events.filter((e) => e.type === 'inspect' && e.day === last.day)
    return stamp(last.day) + groupSigns(observations)
  }
  const isFlower = (s: Sowing) => s.planting.productId === 'garden-zinnia-seed'
  const showFlowers = [a, b].some(isFlower)
  function flowers(s: Sowing) {
    if (!isFlower(s)) return 'Different crop'
    const opened = s.events.filter((e) => e.milestone === 'bloom').length
    const cut = s.events.filter((e) => e.type === 'flower' && e.color).length
    const last = s.events.findLast((e) => e.type === 'flower' || e.type === 'deadhead')
    return `${opened} opened · ${cut} cut${last ? '<br>' + thatVisit(last) : ''}`
  }
  function seedSaving(s: Sowing) {
    if (s.savedHeads.length) {
      return s.savedHeads.map((lot) => stamp(lot.receivedDay) + ' · ' + safe(lot.label!)).join('<br>')
    }
    const e = s.events.findLast(
      (e) =>
        e.type === 'saveSeed' ||
        e.type === 'seedStage' ||
        e.type === 'reserveSeed' ||
        e.milestone === 'seedReady',
    )
    return e ? thatVisit(e) : unknown
  }
  const hint =
    a.planting.productId !== b.planting.productId
      ? 'These plantings have different crops or starting forms. Try two sowings from the same packet for a closer comparison.'
      : a.spot && b.spot && a.spot.depthIn !== b.spot.depthIn
        ? 'The depths differed. Try a second pair at the same spacing and compare emergence.'
        : a.members.length !== b.members.length
          ? 'The holes started with different counts. Try keeping one seedling in each and compare harvests.'
          : a.planting.when && b.planting.when && a.planting.when !== b.planting.when
            ? 'The planting times differed. Try that comparison again at the same depth with the same watering plan.'
            : 'What would you change next time? Try varying just one thing, such as the gap between holes.'
  return `<div class="memory-page">
   <div class="memory-pair memory-pins"><div>${button('memory-view-A', 'A · Plot ' + a.plot)}</div><div>${button('memory-view-B', 'B · Plot ' + b.plot)}</div></div>
   ${pair('Planted', (s) => planted(s) + '<br>' + stamp(s.planting.day) + '<br>' + (s.planting.when ? dayPartName(s.planting.when) : 'Time unknown'))}
   ${pair('Position from top left', (s) => (s.spot ? positionLabel(s.spot) : unknown))}
   ${pair('Depth · seed cover or stem buried', (s) => (s.spot ? inchesLabel(s.spot.depthIn) : unknown))}
   ${pair('Closest other hole while growing', gap)}
   ${pair('Outcomes', (s) => Array.from(s.outcomes).join(' · ') || unknown)}
   ${pair('First emergence', (s) =>
     productFor(s.planting.productId!).form === 'start'
       ? 'Already a start'
       : elapsed(
           s,
           s.events.find((e) => e.milestone === 'emergence'),
         ),
   )}
   ${pair(
     showFlowers
       ? isFlower(a) && isFlower(b)
         ? 'First bloom'
         : 'First bloom or food harvest'
       : 'First harvest',
     (s) =>
       elapsed(
         s,
         s.events.find((e) => (isFlower(s) ? e.milestone === 'bloom' : e.type === 'harvest')),
       ),
   )}
   ${showFlowers ? pair('Flowers & latest care', flowers) : ''}
   ${
     [a, b].some(
       (s) =>
         s.savedHeads.length ||
         s.events.some(
           (e) =>
             e.type === 'saveSeed' ||
             e.type === 'seedStage' ||
             e.type === 'reserveSeed' ||
             e.milestone === 'seedReady',
         ),
     )
       ? pair('Seed saving', seedSaving)
       : ''
   }
   ${
     [a, b].some((s) => s.events.some((e) => ['aging', 'progress', 'loss'].includes(e.type)))
       ? pair('Last change in growth or condition', (s) => {
           const e = s.events.findLast((e) => ['aging', 'progress', 'loss'].includes(e.type))
           return e ? thatVisit(e) : unknown
         })
       : ''
   }
   ${scoutComparison([a, b])}
   <details><summary>Care &amp; weather</summary>
    ${pair('Last watering', watering)}
    ${pair('Recent plot work', care)}
    ${pair('Simulated weather · complete days', (s) => conditions(g, s))}
    ${pair('Last reported sample · game points', (s) => samples(g, s))}
    <small>Only samples taken while these plants were in the plot count. A question mark means the test omitted that value.</small>
   </details>
   <details><summary>Notes &amp; scouting</summary>
    ${pair(g.ecology ? 'Last observations' : 'Last practice observations', signs)}
    ${pair(
      'Recent plot entries',
      (s) =>
        s.care
          .filter((e) => e.type === 'logPlot')
          .slice(-3)
          .map(thatVisit)
          .join('<br>') || 'None logged',
    )}
   </details>
   <div class="phone-tip">${hint}<small>These records show differences. They cannot establish a cause on their own.</small></div>
 </div>`
}

export function compareSowings(
  g: Garden,
  i: number,
  id: string | undefined,
  actions: Actions,
  back: () => void,
  visit: (plot: number, id: string) => void,
) {
  const rows = sowings(g)
  const a =
    rows.find((r) => id && r.members.includes(id)) ?? rows.find((r) => r.plot === i + 1) ?? rows[0]
  const b =
    rows.find((r) => r !== a && r.planting.productId === a.planting.productId) ??
    rows.find((r) => r !== a)
  actions['memory-back'] = back
  const picks = new Map<Sowing, string>()
  if (a && id && a.members.includes(id)) picks.set(a, id)
  const header = `<div class="phone-line"><h3>Compare sowings</h3>${button('memory-back', '‹ Plots')}</div>`
  if (!b)
    return {
      body:
        header +
        '<p>Plant a second hole to compare it with the first. Each hole keeps all its seedlings together, even after thinning or harvest.</p>' +
        (a?.scouting.size ? `<div class="memory-page">${label(a)}${scoutComparison([a])}</div>` : ''),
      mount: (section: HTMLElement) => mountScouts(section, rows, picks),
    }
  let left = a,
    right = b
  const open = (r: Sowing) =>
    visit(r.plot - 1, picks.get(r) ?? r.active.values().next().value ?? r.members[0])
  actions['memory-view-A'] = () => open(left)
  actions['memory-view-B'] = () => open(right)
  const crop = (row: Sowing) => productFor(row.planting.productId!).name
  function options(items: string[]) {
    return (
      '<option value="">All</option>' +
      Array.from(new Set(items), (s) => `<option>${safe(s)}</option>`).join('')
    )
  }
  const body = `${header}
 <details class="memory-filters"><summary>Search &amp; filter</summary>
  <label>${g.flowers ? 'Variety, plot, seed label, insects or note' : g.ecology ? 'Variety, plot, insects or note' : 'Variety, plot or note'}<input type="search" name="memorySearch" autocomplete="off"></label>
  <div class="memory-grid">
    <label>Plot<select name="memoryPlot">${options(rows.map((r) => String(r.plot)))}</select></label>
    <label>Season<select name="memorySeason">${options(rows.map((r) => r.season))}</select></label>
    <label>Variety<select name="memoryCrop">${options(rows.map(crop))}</select></label>
    <label>Outcome<select name="memoryOutcome">${options(rows.flatMap((r) => Array.from(r.outcomes)))}</select></label>
  </div>
  <div class="phone-line"><small role="status"></small>${button('memory-reset', 'Reset')}</div>
  <small>Choose a match below. Your current pair stays selected until you change it.</small>
 </details>
 <div class="memory-pickers">
   <label>A<select name="memoryA" aria-label="Sowing A"></select></label>
   <label>B<select name="memoryB" aria-label="Sowing B"></select></label>
 </div><div data-comparison></div>`
  function mount(section: HTMLElement) {
    const filters = section.querySelector<HTMLElement>('.memory-filters')!
    const choice = (name: string) =>
      section.querySelector<HTMLSelectElement>('[name=memory' + name + ']')!
    const one = choice('A'),
      two = choice('B')
    const labels = rows.map(label)
    function filter() {
      const [search, plot, season, variety, outcome] = [
        'Search',
        'Plot',
        'Season',
        'Crop',
        'Outcome',
      ].map((n) => choice(n).value)
      const matches = rows.map(
        (r) =>
          (!plot || String(r.plot) === plot) &&
          (!season || r.season === season) &&
          (!variety || crop(r) === variety) &&
          (!outcome || r.outcomes.has(outcome)) &&
          (!search || matchesSowing(r, search)),
      )
      filters.querySelector('[role=status]')!.textContent =
        matches.filter(Boolean).length + ' of ' + rows.length + ' match'
      function list(pick: Sowing) {
        return rows
          .map((r, index) =>
            matches[index] || r === pick
              ? `<option value="${index}" ${r === pick ? 'selected' : ''}>${safe(labels[index])}${matches[index] ? '' : ' · pinned'}</option>`
              : '',
          )
          .join('')
      }
      one.innerHTML = list(left)
      two.innerHTML = list(right)
    }
    function update() {
      filter()
      section.querySelector('[data-comparison]')!.innerHTML = cards(g, left, right)
      mountScouts(section, [left, right], picks)
    }
    one.onchange = () => {
      const next = rows[Number(one.value)]
      if (next === right) right = left
      left = next
      update()
    }
    two.onchange = () => {
      const next = rows[Number(two.value)]
      if (next === left) left = right
      right = next
      update()
    }
    filters.oninput = filter
    filters.querySelector<HTMLButtonElement>('[data-do=memory-reset]')!.onclick = () => {
      filters.querySelectorAll<HTMLInputElement | HTMLSelectElement>('input,select').forEach((el) => {
        el.value = ''
      })
      filter()
    }
    update()
  }
  return { body, mount }
}
