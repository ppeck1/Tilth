import { assessExposure, OUTDOOR_LIGHT, type OutdoorLight } from '../core/hardening.ts'
import { trayStatus, trayOutings, dateLabel, type Garden, type Tray } from '../core/index.ts'
import { button, show, type Actions, type Play } from './controls.ts'

type Visit = (next: Garden) => void

export function assistance(t: Tray) {
  return t.autoHarden
    ? button('manualHardening', 'Stop assisted outings')
    : button('assistHardening', 'Assist hardening', 'sun')
}

export function harden(
  g: Garden,
  t: Tray,
  play: Play,
  back: Visit,
  seeds: Visit,
  paint: (canvas: HTMLCanvasElement, light: OutdoorLight) => void,
) {
  const { wait, plan, step } = trayStatus(g, t)
  if (!plan) return
  let light = plan.light
  const actions: Actions = {
    tray: () => back(g),
    assistHardening: () => play({ type: 'trayCare', trayId: t.id, care: 'assistHardening' }, back),
    manualHardening: () => play({ type: 'trayCare', trayId: t.id, care: 'manualHardening' }, back),
    outside: () =>
      play({ type: 'harden', trayId: t.id, hours: range.valueAsNumber, light }, (next) => {
        if (next.trays?.some((tray) => tray.id === t.id)) return back(next)
        show(
          'Roma hardened off',
          '<p>Your start is in the shed. Check the forecast and let the soil warm up before planting outside.</p>' +
            `<footer>${button('tray', 'Seed tray', 'sprout')}${button('seeds', 'Seeds & starts', 'seeds', 'primary')}</footer>`,
          {
            tray: () => back(next),
            seeds: () => seeds(next),
          },
          '',
          'sprout',
        )
      }),
  }
  const choices = Object.keys(OUTDOOR_LIGHT) as OutdoorLight[]
  const places = choices
    .map((key) => {
      actions[key] = () => {
        light = key
        preview()
      }
      return `<button type="button" data-do="${key}" aria-pressed="${key === light}"><canvas width="28" height="36" aria-hidden="true"></canvas>${OUTDOOR_LIGHT[key]}</button>`
    })
    .join('')
  const panel = show(
    'Harden off · Cell ' + t.cell,
    `<h3>${t.outings} / ${trayOutings(g)} steps complete</h3>
    <small>${dateLabel(g.day)} · ${plan.high}°F high · ${plan.wind} · ${plan.rain} mm rain</small>
    ${
      wait
        ? `<p>${wait}. Next step · ${step}</p>`
        : `<div class="outing-light" role="group" aria-label="Outdoor light">${places}</div>
      <label class="outing-hours">Hours outside <input type="range" aria-label="Hours outside" min="1" max="8" step="1" value="${plan.hours}"><output></output></label>
      <small class="outing-note" role="status"></small>
      ${button('outside', t.autoHarden ? 'Take out myself today' : 'Take outside', 'sun', 'primary')}`
    }
    <small>Tilth brings the pot in at night. Assistance follows the plan on suitable days. Watering stays separate.</small>
    <footer>${button('tray', 'Seed tray', 'sprout')}${assistance(t)}</footer>`,
    actions,
    'tray-outing',
    'sun',
  )
  if (wait) return
  const range = panel.querySelector<HTMLInputElement>('input')!
  const note = panel.querySelector<HTMLElement>('.outing-note')!
  const pots = panel.querySelectorAll<HTMLButtonElement>('.outing-light button')
  pots.forEach((pot, i) => paint(pot.querySelector('canvas')!, choices[i]))
  const preview = () => {
    const hours = range.valueAsNumber
    panel.querySelector('output')!.textContent = hours + ' h'
    pots.forEach((pot, i) => pot.setAttribute('aria-pressed', String(light === choices[i])))
    const result = assessExposure(plan, hours, light)
    note.dataset.result = result
    const hint =
      result === 'rest'
        ? 'Too much exposure. The pot will need a day to recover.'
        : result === 'repeat'
          ? 'Too little exposure. Repeat this step another day.'
          : plan.shorten
            ? 'A shorter outing suits today’s conditions.'
            : light === 'shade'
              ? 'Shade protects tender leaves as they adjust.'
              : light === 'morning'
                ? 'Gentle morning light prepares leaves for stronger sun.'
                : 'The pot can now spend longer in direct sun.'
    const duration = plan.minHours === plan.maxHours ? plan.minHours : `${plan.minHours}–${plan.maxHours}`
    note.textContent = `${step} · ${duration} h. ${hint}`
  }
  range.oninput = preview
  preview()
}
