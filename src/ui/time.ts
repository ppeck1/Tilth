import {
  type Garden,
  type Bed,
  type Routine,
  type StopKey,
  type StopNotice,
  advanceLimit,
  attentionLimit,
  equipment,
  inShed,
  irrigation,
  automaticDose,
  dateInput,
  dateLabel,
  dayPartName,
  dayPlan,
  defaultStops,
  gardenYear,
  mm,
  pauseBefore,
  shortageOptions,
  SHORTAGE_WINDOW,
  hasMeter,
  routineLabel,
  seasonLabel,
  stopOptions,
  thinnable,
  tonight,
  weather,
  waterState,
} from '../core/index.ts'
import { pauseText, pendingVisits, plantUpdate, planText, visibleJournal } from './observations.ts'
import { button, close, safe, show, when, type Actions, type Play } from './controls.ts'
import { bindTiming, readTime, routineTime } from './daylight.ts'
import { icon } from './icons.ts'
import { itemArt } from './market.ts'
import { plotSign } from './wateringCan.ts'
import './time.css'

export type Advance = (
  days: number,
  stops: StopKey[],
  after: (next: Garden, reason?: StopNotice) => void,
  continuedShortages?: readonly string[],
) => void
export type TimeLinks = {
  bed: (g: Garden, i: number, id?: string) => void
  calendar: (g: Garden) => void
  drawer: (g: Garden) => void
}

const choices = {
  '1': '1 day',
  '3': '3 days',
  '7': '7 days',
  date: 'Pick date',
  attention: 'Until needed',
}
type Choice = keyof typeof choices
type Draft = { choice: Choice; date: string; stops: StopKey[]; expanded: boolean }

function morning(day: number) {
  return `<b>${dateLabel(day)}</b><small>${seasonLabel(day)} · Year ${gardenYear(day)}</small>`
}

function cropNotes(g: Garden, b: Bed) {
  const trial = b.squash
  if (trial?.stage === 'open' && !trial.pollen)
    return '<small class="time-danger">The squash flowers close today. Leave pollination to bees or brush now.</small>'
  if (trial?.stage === 'ready')
    return '<small class="time-danger">Tender squash ready. Waiting too long can miss the harvest.</small>'
  if (g.living) {
    const update = b.plants?.map((p) => plantUpdate(g, p)).find(Boolean)
    if (update) return `<small>${safe(update)}</small>`
    if (b.plants?.some((p) => p.holeId && thinnable(b, p).length > 1))
      return '<small>Several sprouts share a hole.</small>'
    return ''
  }
  const rows = tonight(g, dayPlan(g, b))
  if (!rows.length) return ''
  const loss = rows.find((r) => r.loss)
  if (loss) return `<small class="time-danger">Risk tonight · ${safe(loss.reason)}</small>`
  if (rows.some((r) => r.dry))
    return '<small class="time-danger">Some plants may run short of water tonight.</small>'
  if (rows.some((r) => r.p.holeId && thinnable(b, r.p).length > 1))
    return '<small>Several sprouts share a hole. Consider thinning.</small>'
  return ''
}

function planRow(g: Garden, b: Bed, i: number) {
  const status = g.living && !hasMeter(g) ? plotSign(g, b) : mm(waterState(g, b).total) + ' mm stored'
  return `<article class="time-plot">
    <div><b>Plot ${i + 1}</b> · ${safe(routineLabel(b))}
      <small>${safe(status)} · ${safe(planText(g, b))}</small>
      ${cropNotes(g, b)}</div>
    ${button('routine-' + i, 'Routine', 'water')}
  </article>`
}

export function timePanel(g: Garden, play: Play, advance: Advance, links: TimeLinks) {
  showTime(g, play, advance, links, {
    choice: '1',
    date: dateInput(g.day + Math.min(7, advanceLimit(g))),
    stops: defaultStops.filter((key) => key !== 'bloom' || g.flowers),
    expanded: false,
  })
}

// Saving a watering routine leaves the current morning unchanged. Preserve
// the chosen date and pause options until the player confirms an advance.
function showTime(g: Garden, play: Play, advance: Advance, links: TimeLinks, draft: Draft) {
  const limit = advanceLimit(g)
  const last = g.day + limit
  const now = weather(g, g.day)
  const shortages = shortageOptions(g)
  const actions: Actions = { rest: confirm }
  const ranges = (Object.keys(choices) as Choice[]).map((key) => {
    actions['time-' + key] = () => {
      if (draft.choice !== key) resetConsent()
      draft.choice = key
      refresh()
    }
    return button('time-' + key, choices[key], undefined, '', !limit || Number(key) > limit)
  })
  const options = (Object.keys(stopOptions) as StopKey[])
    .filter((key) => (key !== 'scout' || g.ecology) && (key !== 'bloom' || g.flowers))
    .map(
      (key) =>
        `<label><input type="checkbox" name="stop" value="${key}" ${draft.stops.includes(key) ? 'checked' : ''}>${safe(stopOptions[key])}</label>`,
    )
  const beds = g.beds.map((b, i) => {
    actions['routine-' + i] = () =>
      routinePanel(g, play, i, (next) => showTime(next, play, advance, links, draft))
    return planRow(g, b, i)
  })
  const orders = pendingVisits(g)
  const section = show(
    'Garden time',
    `
    <div class="time-scroll">
      <div class="time-route">
        <div><small>Today</small>${morning(g.day)}</div>
        <span aria-hidden="true">→</span>
        <div data-target aria-live="polite"></div>
      </div>
      <div class="time-choices" role="group" aria-label="How far to advance">${ranges.join('')}</div>
      <label class="time-date" hidden>Target morning
        <input type="date" name="until" min="${dateInput(g.day + 1)}" max="${dateInput(last)}" required value="${draft.date}">
      </label>
      <small class="time-guide" aria-live="polite"></small>
      <div class="time-warning" role="status" hidden></div>
      <div class="time-preview" data-shortages hidden>
        <b>Recent nutrient losses</b>
        <small id="shortage-scope"></small>
        ${shortages.map(({ plot, count }, i) => `<label class="toggle"><input type="checkbox" name="continue-shortage" value="${i}" aria-describedby="shortage-scope">Plot ${plot} · Continue for ${count === 1 ? '1 stalled plant' : 'all ' + count + ' stalled plants'}</label>`).join('')}
      </div>
      <details class="time-stops" ${draft.expanded ? 'open' : ''} hidden>
        <summary data-do="time-stops">Pause for <span></span></summary>
        <div>${options.join('')}</div>
      </details>
      <div class="time-sky">${icon('sun')}<span>Today · ${now.low}–${now.high}°F · ${now.rain} mm rain forecast</span></div>
      <div class="time-deliveries"></div>
      ${
        beds.length
          ? `<h3>Watering plan</h3><small>Each day, routines run before rain. Hand watering takes priority.</small>${beds.join('')}`
          : '<small>Place a bed to set up a watering routine.</small>'
      }
    </div>
    <footer>${button('close', 'Stay here')}${button('rest', 'End day', 'moon', 'primary')}</footer>`,
    actions,
    'time-sheet',
    'moon',
  )
  const date = section.querySelector<HTMLInputElement>('[name=until]')!
  const stops = section.querySelector<HTMLDetailsElement>('.time-stops')!
  const submit = section.querySelector<HTMLButtonElement>('[data-do=rest]')!
  const warning = section.querySelector<HTMLElement>('.time-warning')!
  const consent = section.querySelector<HTMLElement>('[data-shortages]')!
  const boxes = Array.from(consent.querySelectorAll<HTMLInputElement>('input'))
  const approved = () =>
    boxes.filter((input) => input.checked).map((input) => shortages[Number(input.value)].bedId)
  function resetConsent() {
    for (const box of boxes) box.checked = false
  }
  const start = Date.parse(dateInput(g.day))
  function duration() {
    if (draft.choice === 'attention') return attentionLimit(g)
    if (draft.choice === 'date') return date.validity.valid ? (date.valueAsNumber - start) / 86400000 : 0
    return Number(draft.choice)
  }
  function confirm() {
    const days = duration()
    if (submit.disabled || days < 1 || days > limit) return
    advance(
      days,
      days > 1 ? draft.stops : [],
      (next, reason) => reportMorning(g, next, days, reason, links),
      days > 1 ? approved() : [],
    )
  }
  function refresh() {
    const days = duration()
    const valid = days >= 1 && days <= limit
    const multi = days > 1
    const attention = draft.choice === 'attention'
    for (const key of Object.keys(choices))
      section
        .querySelector(`[data-do=time-${key}]`)!
        .setAttribute('aria-pressed', String(key === draft.choice))
    date.closest('label')!.hidden = draft.choice !== 'date'
    const target = section.querySelector<HTMLElement>('[data-target]')!
    target.innerHTML = valid
      ? `<small>${attention ? 'Latest return' : multi ? 'Target' : 'Tomorrow'}</small>${morning(g.day + days)}`
      : 'Choose a date'
    stops.hidden = !multi
    stops.querySelector('span')!.textContent = draft.stops.length
      ? draft.stops.length + (draft.stops.length === 1 ? ' event type' : ' event types')
      : 'likely losses only'
    const needsStop = attention && multi && !draft.stops.length
    consent.hidden = !valid || !multi || !shortages.length
    if (!consent.hidden)
      consent.querySelector('small')!.textContent =
        `Skip repeat nutrient warnings for up to ${Math.min(days, SHORTAGE_WINDOW)} days on this advance only. Stalled plants may die. Other loss warnings still pause time.`
    const selected = consent.hidden ? [] : approved()
    const halt = valid ? pauseBefore(g, multi ? draft.stops : [], selected) : undefined
    warning.hidden = !halt && !needsStop
    warning.textContent = needsStop
      ? 'Choose at least one event to watch for.'
      : halt
        ? (multi ? 'Already needs attention · ' : 'Before tonight · ') + pauseText(g, halt)
        : ''
    section.querySelector<HTMLElement>('.time-guide')!.textContent = !limit
      ? 'Action limit reached. Download a backup from the garden menu.'
      : !valid
        ? `Choose a date from ${date.min} through ${date.max}.`
        : !multi
          ? 'End today and wake up tomorrow. The garden waits when you leave.'
          : `${attention ? 'Stop at the next selected event or after ' + days + ' days' : 'Advance up to ' + days + ' days, one morning at a time'}. ${selected.length ? 'Selected plants may die before you return.' : 'Pause if a plant is at risk.'}`
    submit.disabled = !valid || needsStop
    submit.querySelector('span')!.textContent = multi
      ? halt
        ? 'Review pause'
        : attention
          ? 'Advance until needed'
          : 'Advance ' + days + ' days'
      : 'End day'
    section.querySelector('.time-deliveries')!.innerHTML = orders
      .filter((o) => valid && o.dueDay <= g.day + days)
      .map((o) => `<small>${dateLabel(o.dueDay)} · ${safe(o.label)}</small>`)
      .join('')
  }
  date.oninput = () => {
    resetConsent()
    draft.date = date.value
    refresh()
  }
  consent.onchange = refresh
  stops.ontoggle = () => {
    draft.expanded = stops.open
  }
  stops.onchange = () => {
    draft.stops = Array.from(
      stops.querySelectorAll<HTMLInputElement>(':checked'),
      (input) => input.value as StopKey,
    )
    refresh()
  }
  refresh()
}

function reportMorning(
  g: Garden,
  next: Garden,
  requested: number,
  reason: StopNotice | undefined,
  links: TimeLinks,
) {
  const passed = next.day - g.day
  const news = visibleJournal(next, next.journal.slice(g.journal.length))
  if (requested === 1 && !news.length && !reason) return close()
  const actions: Actions = {
    drawer: () => links.drawer(next),
    'time-calendar': () => links.calendar(next),
  }
  const visits: string[] = []
  const visited = new Set<number>()
  for (const notice of reason ? [reason, ...(reason.also ?? [])] : []) {
    const plot = next.beds.findIndex((b) => b.id === notice.bedId)
    if (plot < 0 || visited.has(plot)) continue
    const key = visited.size ? 'time-bed-' + plot : 'time-bed'
    actions[key] = () => links.bed(next, plot, notice.plantingId)
    visits.push(button(key, 'Visit plot ' + (plot + 1), 'sprout'))
    visited.add(plot)
  }
  if (
    (reason?.kind === 'care' && !reason.bedId) ||
    news.some((e) => e.type === 'delivery' || e.type === 'rooting') ||
    (reason?.kind === 'delivery' && !reason.bedId) ||
    (reason?.kind === 'loss' && !reason.bedId)
  )
    visits.push(button('drawer', 'Open shed', 'seeds'))
  const waterings = news.filter((e) => e.type === 'water' && e.automatic)
  const totals = next.beds.flatMap((b, i) => {
    const pours = waterings.filter((e) => e.bedId === b.id)
    if (!pours.length) return []
    const timing = pours[0].when
    const description = 'Plot ' + (i + 1) + (timing ? ' · ' + dayPartName(timing) : '')
    if (!hasMeter(next)) return timing ? [description] : []
    const applied = pours.reduce((a, e) => a + (e.applied ?? automaticDose(b)), 0)
    const delivered = pours.reduce((a, e) => a + (e.delivered ?? e.applied ?? automaticDose(b)), 0)
    return [
      description +
        ' · ' +
        mm(applied) +
        ' mm applied' +
        (delivered < applied ? ' · ' + mm(delivered) + ' mm reached the soil' : ''),
    ]
  })
  const losses = next.resilient
    ? next.beds.flatMap((b, i) => {
        const count = news.filter((e) => e.bedId === b.id && e.fieldLoss === 'exhaustion').length
        return count
          ? [
              `Plot ${i + 1} · ${count} ${count === 1 ? 'plant was' : 'plants were'} lost to nutrient shortage.`,
            ]
          : []
      })
    : []
  const events = news.filter(
    (e) => (!e.automatic || e.type !== 'water') && !(next.resilient && e.fieldLoss === 'exhaustion'),
  )
  const important = events.filter((e) => e.type !== 'conditions')
  const visible = (important.length ? important : events).slice(-5)
  const remaining = events.length - visible.length
  show(
    passed ? 'Good morning' : 'Garden paused',
    `<div class="time-scroll">
    <h3>${when(next.day)}</h3>
    ${requested > 1 ? `<small>${passed ? 'Advanced ' + passed + (passed === 1 ? ' day' : ' days') + ' from ' + dateLabel(g.day) : next.stewardship ? 'No time passed. To accept today’s risk, return to the yard and choose End day → 1 day.' : 'No time passed.'}</small>` : ''}
    ${reason ? `<div class="time-warning"><b>${passed ? 'Stopped here' : 'Check today'}</b> · ${safe(pauseText(next, reason))}</div>` : ''}
    ${losses.length ? `<div class="time-warning">${losses.join('<br>')}<small>See the calendar for individual losses.</small></div>` : ''}
    <div class="inline">${visits.join('')}${button('time-calendar', 'Calendar', 'phone')}</div>
    ${waterings.length ? `<div class="time-sky">${icon('water')}<div>${waterings.length} scheduled watering${waterings.length === 1 ? '' : 's'}<small>${totals.join('<br>')}</small></div></div>` : ''}
    ${visible.length ? `<ol class="journal">${visible.map((e) => `<li>${requested > 1 ? '<small>' + dateLabel(e.day) + '</small>' : ''}${safe(e.text)}</li>`).join('')}</ol>` : !news.length && !reason ? '<p>No new garden activity.</p>' : ''}
    ${remaining ? `<small>${remaining} more updates in the calendar.</small>` : ''}
    </div>
    <footer>${button('close', 'Back to yard', 'sun', 'primary')}</footer>`,
    actions,
    'time-sheet',
    'sun',
  )
}

export function routinePanel(
  g: Garden,
  play: Play,
  index: number,
  onReturn: (g: Garden) => void,
  editing?: Routine,
) {
  const bed = g.beds[index]
  const measured = hasMeter(g)
  const state = waterState(g, bed)
  const saved: Routine = bed.routine ?? { mode: 'manual' }
  const current = editing ?? saved
  const installed = irrigation(bed)
  const controls: Actions = { back: () => onReturn(g), 'save-routine': save }
  const lines = (['drip', 'soaker', 'sprinkler'] as const)
    .map((item) => {
      const here = installed === item
      if (!here && !inShed(g, item)) return ''
      const key = 'equip-' + item
      controls[key] = () => {
        const keep = routine()
        play({ type: 'equip', item, bedId: bed.id, install: !here }, (next) =>
          routinePanel(next, play, index, onReturn, keep),
        )
      }
      const note = {
        drip: 'Light · At soil level',
        soaker: 'Medium · At soil level',
        sprinkler: 'Heavy · Overhead',
      }[item]
      return `<article>${itemArt(item)}<div><b>${equipment[item].name}</b><small>${note}</small></div>${button(key, here ? 'Remove' : 'Install', undefined, '', !here && !!installed)}</article>`
    })
    .join('')
  const fixed = current.mode === 'interval' ? current : undefined
  const prior = fixed && fixed.firstDay < g.day
  const every = fixed?.every ?? 2
  const below = current.mode === 'threshold' ? current.below : Math.min(state.capacity, 3)
  const wateringModes = {
    manual: ['Manual', 'Water this plot yourself whenever you visit.'],
    interval: ['Fixed interval', 'Water on a schedule. Check for dry spells or excess water.'],
    threshold: [
      measured ? 'Below a water level' : 'Below a level · Meter required',
      'Water only when the total falls below your chosen level.',
    ],
    assisted: [
      'Assisted watering',
      'Check current crop needs each morning and water when supplies are low.',
    ],
  }
  function numbers(max: number, value: number, unit: string) {
    return Array.from(
      { length: max },
      (_, i) =>
        `<option value="${i + 1}" ${value === i + 1 ? 'selected' : ''}>${i + 1} ${unit}${unit === 'day' && i ? 's' : ''}</option>`,
    ).join('')
  }
  const section = show(
    'Watering routine',
    `
   <div class="time-scroll">
     <div class="time-store"><span>${icon('water')}<b>Plot ${index + 1}${installed ? ' · ' + equipment[installed].name : ''}</b></span>
      ${
        measured
          ? `<small>${bed.waterCells ? 'Average · ' : ''}${mm(state.total)} mm · ${state.soggy ? 'Pooling' : 'Capacity ' + state.capacity + ' mm'}</small>
      <progress max="${state.capacity}" value="${Math.min(state.total, state.capacity)}" aria-label="Water stored"></progress>`
          : `<small>${safe(plotSign(g, bed))}</small>`
      }
     </div>
     ${
       g.living
         ? `<details class="time-lines" ${editing ? 'open' : ''}>
       <summary>Irrigation · ${installed ? equipment[installed].name : 'No fixture'}</summary>
       ${lines || '<small>Find irrigation supplies in the Hardware store on your computer.</small>'}
       <small>${installed ? 'Remove this fixture before installing another. ' : ''}Fixtures change the dose on scheduled days. You can schedule help without a fixture.</small>
     </details>`
         : ''
     }
     <label>Watering routine
       <select name="mode">${Object.entries(wateringModes)
         .map(
           ([key, value]) =>
             `<option value="${key}" ${!measured && key === 'threshold' ? 'disabled' : ''} ${current.mode === key ? 'selected' : ''}>${value[0]}</option>`,
         )
         .join('')}</select>
     </label>
     <small data-advice></small>
     ${routineTime(g, { ...bed, routine: current })}
     <div class="time-frequency" hidden>
      <label>Water every<select name="every">${numbers(30, every, 'day')}</select></label>
      <label>Start<select name="firstDay">
        ${prior ? '<option value="-1">Keep schedule</option>' : ''}
        <option value="0">Today</option>
        <option value="1" ${fixed?.firstDay === g.day + 1 ? 'selected' : ''}>Tomorrow</option>
      </select></label>
     </div>
     ${measured ? `<label hidden>Water below<select name="below">${numbers(state.capacity, below, 'mm')}</select></label>` : ''}
     <div class="time-preview" role="status"></div>
     <small>Routines water${measured ? ' ' + automaticDose(bed) + ' mm' : ''} at most once a day, before rain. They skip empty plots and plots watered by hand.</small>
     ${measured ? '' : '<small>Find the water meter in the computer’s Hardware store to set a water level.</small>'}
   </div>
   <footer>${button('back', 'Cancel')}${button('save-routine', 'Save routine', 'check', 'primary')}</footer>`,
    controls,
    'time-sheet',
    'water',
  )
  const field = (name: string) => section.querySelector<HTMLSelectElement>(`[name=${name}]`)!
  const method = field('mode')
  const start = field('firstDay')
  bindTiming(section)
  function routine(): Routine {
    const mode = method.value as Routine['mode']
    const timing = readTime(section, 'routineWhen')
    if (mode === 'interval') {
      if (fixed && start.value === '-1') return { ...fixed, ...timing }
      return {
        mode,
        every: Number(field('every').value),
        firstDay: g.day + Number(start.value),
        ...timing,
      }
    }
    if (mode === 'threshold') return { mode, below: Number(field('below').value), ...timing }
    return mode === 'assisted' ? { mode, ...timing } : { mode }
  }
  function refresh() {
    if (prior) {
      const earlier = start.options[0]
      earlier.disabled = Number(field('every').value) !== every
      if (earlier.disabled && start.value === '-1') start.value = '0'
    }
    const draft = routine()
    if (g.memory) section.querySelector<HTMLElement>('.garden-hour')!.hidden = draft.mode === 'manual'
    const candidate = { ...bed, routine: draft }
    section.querySelector<HTMLElement>('.time-frequency')!.hidden = draft.mode !== 'interval'
    if (measured) field('below').closest('label')!.hidden = draft.mode !== 'threshold'
    section.querySelector('[data-advice]')!.textContent = wateringModes[draft.mode][1]
    section.querySelector('.time-preview')!.innerHTML = `<b>${safe(planText(g, candidate))}</b>
      <small>${weather(g, g.day).rain} mm rain forecast</small>
      ${cropNotes(g, candidate)}`
  }
  function save() {
    const next = routine()
    if (JSON.stringify(saved) === JSON.stringify(next)) return onReturn(g)
    play({ type: 'routine', bedId: bed.id, routine: next }, onReturn)
  }
  section.onchange = refresh
  refresh()
}
