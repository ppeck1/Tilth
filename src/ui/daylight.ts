import {
  canWater,
  canTicks,
  dayPartName,
  dayParts,
  hotMidday,
  weather,
  type Bed,
  type DayPart,
  type Garden,
} from '../core/index.ts'
import './daylight.css'

type Picker = 'waterWhen' | 'plantWhen' | 'routineWhen'

// These are choices for individual actions in the current garden day.
// Changing a picker never advances the clock or commits an action.
function picker(name: Picker, label: string, selected: DayPart = 'morning', hint = '') {
  return `<div class="garden-hour">
    <label>${label}
      <select name="${name}" aria-describedby="${name}-hint">
      ${dayParts.map((time) => `<option value="${time}" ${selected === time ? 'selected' : ''}>${dayPartName(time)}</option>`).join('')}
      </select>
    </label>
    <small id="${name}-hint" role="status" data-midday="${hint}"></small>
  </div>`
}

export function readTime(root: HTMLElement, name: Picker): { when?: DayPart } {
  const field = root.querySelector<HTMLSelectElement>(`[name=${name}]`)
  return field ? { when: field.value as DayPart } : {}
}

export function bindTiming(root: HTMLElement) {
  for (const el of root.querySelectorAll<HTMLElement>('.garden-hour')) {
    const select = el.querySelector('select')!
    const note = el.querySelector('small')!
    const refresh = () => {
      note.textContent = select.value === 'midday' ? note.dataset.midday! : ''
    }
    select.onchange = refresh
    refresh()
  }
}

export function handTime(g: Garden, b: Bed) {
  if (!g.memory || (g.flowers ? !canTicks(g, 'tap', b) : !canWater(b))) return ''
  const prior =
    b.watered && g.journal.findLast((e) => e.type === 'water' && e.bedId === b.id && e.day === g.day)
  const high = weather(g, g.day).high
  const warning = hotMidday(high, 'midday')
    ? `High ${high}°F · Some water will evaporate in the midday heat.${b.mulch ? ' Mulch limits the loss.' : ''}`
    : ''
  return picker('waterWhen', 'Water by hand', prior ? prior.when : undefined, warning)
}

export function plantTime(g: Garden, b: Bed, seed: boolean, when?: DayPart) {
  if (!g.memory) return ''
  const high = weather(g, g.day).high
  const warning = !hotMidday(high, 'midday')
    ? ''
    : !seed
      ? `High ${high}°F · A new start may take longer to settle in.`
      : b.mulch
        ? `High ${high}°F · Mulch shelters the seedbed.`
        : `High ${high}°F · Bare soil dries quickly around a newly sown seed.`
  return picker('plantWhen', seed ? 'Sowing time' : 'Transplant time', when, warning)
}

export function routineTime(g: Garden, b: Bed) {
  if (!g.memory) return ''
  return picker(
    'routineWhen',
    'Watering time',
    b.routine?.when,
    b.drip || b.soaker
      ? 'This line avoids extra evaporation at midday.'
      : 'On hot days less water reaches the bed at midday.',
  )
}
