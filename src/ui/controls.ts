import { icon, type Icon } from './icons.ts'
import { dateLabel, seasonLabel, gardenYear, type Garden, type GameAction } from '../core/index.ts'

export const panel = document.querySelector<HTMLDialogElement>('#panel')!
export const screen = document.querySelector<HTMLElement>('#interface')!
export type Actions = Record<string, () => unknown>
export type Play = (action: GameAction, after?: (garden: Garden) => void) => void
export function safe(text: string) {
  const node = document.createElement('span')
  node.textContent = text
  return node.innerHTML
}
export const regionName = (g: Garden) => (g.region === 'columbus' ? 'Columbus, OH' : 'Orlando, FL')
export const when = (day: number) => `${seasonLabel(day)} · ${dateLabel(day)} · Year ${gardenYear(day)}`
export function button(key: string, label: string, art?: Icon, style = '', disabled = false) {
  return `<button type="button" data-do="${key}" class="${style}" ${disabled ? 'disabled' : ''}>${art ? icon(art) : ''}<span>${label}</span></button>`
}
export function square(key: string, label: string, art: Icon) {
  return `<button type="button" data-do="${key}" class="square" title="${label}" aria-label="${label}">${icon(art)}</button>`
}
export function bind(parent: HTMLElement, actions: Actions) {
  // Bind once per view. No commands are attached to document-level clicks.
  parent.onclick = (event) => {
    const button = (event.target as Element).closest<HTMLButtonElement>('button[data-do]')
    if (button && !button.disabled) {
      const key = button.dataset.do!
      if (Object.hasOwn(actions, key)) void perform(actions[key])
    }
  }
}
export async function perform(action: () => unknown) {
  try {
    await action()
  } catch (error) {
    report(error)
  }
}
export function report(error: unknown) {
  const message = error instanceof Error ? error.message : 'That action could not be completed.'
  if (panel.open) {
    const alert = panel.querySelector<HTMLElement>('[role="alert"]')!
    alert.textContent = message
    alert.scrollIntoView({ block: 'nearest' })
  } else notify(message)
}
let timer: number
export function notify(message: string) {
  const toast = document.querySelector<HTMLElement>('#toast')!
  toast.textContent = message
  clearTimeout(timer)
  timer = window.setTimeout(() => (toast.textContent = ''), 3800)
}
export function close() {
  panel.close()
}
export function show(title: string, body: string, actions: Actions = {}, style = '', art?: Icon) {
  panel.className = style
  panel.innerHTML = `<header><h2 id="panel-title" tabindex="-1">${art ? icon(art) : ''}${title}</h2>
    ${square('close', 'Close', 'close')}</header><section>${body}<p role="alert"></p></section>`
  bind(panel, { close, ...actions })
  if (!panel.open) panel.showModal()
  // A successful action can replace a panel before its write lock releases.
  queueMicrotask(() => panel.querySelector<HTMLElement>('#panel-title')?.focus())
  panel.scrollTop = 0
  return panel.querySelector<HTMLElement>('section')!
}
const deviceOpen = () => panel.matches('.phone, .computer')
panel.addEventListener('cancel', (event) => {
  if (deviceOpen()) event.preventDefault()
})
panel.addEventListener('click', (event) => {
  if (event.target === panel && !deviceOpen()) {
    const r = panel.getBoundingClientRect()
    if (
      event.clientX < r.left ||
      event.clientX > r.right ||
      event.clientY < r.top ||
      event.clientY > r.bottom
    )
      close()
  }
})
