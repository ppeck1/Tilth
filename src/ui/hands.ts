import type { CarePlate } from '../art/handCare.ts'
import { gesture, type Motion } from './stroke.ts'
import { safe, perform } from './controls.ts'
import './hands.css'

export type Tool = 'snips' | 'hand' | 'bag' | 'ribbon' | 'look' | 'fork' | 'brush'
const ink = {
  brush:
    '<path d="M7 17L22 2" stroke="#593627" stroke-width="5"/><path d="M7 17L22 2" stroke="#f3bc6e" stroke-width="2"/><path d="M9 12L13 16L7 21L1 23L3 17Z" stroke="#593627" stroke-width="2" fill="#ffe85d"/><path d="M7 13L12 18" stroke="#c6e2d7" stroke-width="3"/>',
  fork: '<path stroke="#573523" d="M13 12l8-9" stroke-width="5"/><path stroke="#eda752" d="M13 12l8-9" stroke-width="2"/><path stroke="#37413d" stroke-width="3" d="M2 15l7-7 7 7-7 7m4-11-8 8"/><path stroke="#bcd7d2" d="M2 15l7-7 7 7-7 7m4-11-8 8"/>',
  snips:
    '<path d="M5 4L17 12 5 20M5 4L12 14M5 20L12 10" stroke="#674436" stroke-width="3"/><path d="M5 4L17 12 5 20" stroke="#fff7de" stroke-width="2"/><circle cx="18" cy="7" r="4" fill="#ef874b" stroke="#572c22" stroke-width="2"/><circle cx="18" cy="17" r="4" fill="#ef874b" stroke="#572c22" stroke-width="2"/><path d="M17 7h2m-2 10h2" stroke="#572c22" stroke-width="3"/>',
  hand: '<path d="M8 12V5Q9 2 11 4V2Q13 0 15 3V4Q18 2 19 6L21 6V15L18 21H9L3 13Q2 10 5 10L8 12Z" fill="#ffdf9b" stroke="#583427" stroke-width="1.6"/><path d="M11 4v5m4-5v5m3-3v4" stroke="#af6945"/><path d="M8 21h11" stroke="#406d52" stroke-width="4"/>',
  bag: '<path d="M5 4H19L17 8Q27 21 14 22H9Q-2 20 7 8Z" fill="#f0d69e" stroke="#754229" stroke-width="2"/><path d="M6 8H18m-6 0l5 7m-5-7l-4 4" stroke="#28736b" stroke-width="2"/><path d="M8 16h8m-7 3h7" stroke="#ab7849" stroke-width="2"/>',
  ribbon:
    '<path d="M11 9Q1 0 2 11L4 15 10 12 5 21 10 20 12 13 14 21 19 22 14 12 21 15 22 7Q21 2 13 9Z" fill="#39a5bf" stroke="#1d4b63" stroke-width="2"/><rect x="10" y="8" width="4" height="5" fill="#a2ffff"/>',
  look: '<circle cx="10" cy="10" r="7" fill="#a1e0dd" stroke="#593624" stroke-width="3"/><path d="M15 15l7 7" stroke="#593624" stroke-width="4"/><path d="M6 10l4-4" stroke="#fff" stroke-width="2"/>',
}
export function toolArt(tool: Tool) {
  return `<svg class="hand-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none">${ink[tool]}</svg>`
}
export function toolButton(id: string, tool: Tool, text: string, selected: boolean) {
  return `<button type="button" data-do="${id}" aria-pressed="${selected}">${toolArt(tool)}<span>${text}</span></button>`
}

type Surface = {
  plate: CarePlate
  tool: Tool
  motion: Motion
  label: (id: string) => string
  // The scene is a preview until pointerup. No game data changes on cancellation.
  preview?: (hits: ReadonlySet<string>) => string
  badges?: (id: string) => string
  act: (ids: string[]) => void
  miss?: () => void
}
// Chrome may suppress the compatibility click immediately after a swipe.
// The next tool may be in a new dialog or back in the yard. Handle only a
// quick, stationary tap on a control, leaving scrolling to the browser.
function afterSwipe() {
  const signal = AbortSignal.timeout(800)
  document.addEventListener(
    'touchstart',
    (start) => {
      const key = (start.target as Element).closest<HTMLElement>('button[data-do], summary')
      if (!key || start.touches.length !== 1) return
      const origin = start.touches[0]
      key.addEventListener(
        'touchend',
        (e) => {
          const point = e.changedTouches[0]
          if (!point || point.identifier !== origin.identifier || !key.isConnected || !e.cancelable)
            return
          e.preventDefault()
          if (
            Math.hypot(point.clientX - origin.clientX, point.clientY - origin.clientY) < 12 &&
            key.contains(document.elementFromPoint(point.clientX, point.clientY))
          )
            key.click()
        },
        { once: true, signal },
      )
    },
    { once: true, signal, capture: true },
  )
}
export function workSurface(section: HTMLElement, options: Surface) {
  const { plate, tool, label, act, preview, motion, badges } = options
  const frame = section.querySelector<HTMLElement>('.hand-frame')!
  const { width, height, targets } = plate
  const pct = (n: number, total: number) => (100 * n) / total + '%'
  frame.dataset.tool = tool
  frame.dataset.motion = motion
  frame.style.aspectRatio = width + '/' + height
  const guides = {
    pull: 'M0 -9v-16m-5 5 5-5 5 5M-7 0H7',
    cut: 'M0 -11v7M0 4v7M-3 -8l3 -3 3 3m-6 16 3 3 3 -3',
    till: 'M-10 0H10m-4 -4 4 4 -4 4M-6 -4l-4 4 4 4',
    brush: '',
    place: '',
    look: '',
    sweep: '',
  }
  const path = guides[motion]
  frame.innerHTML = `<div class="hand-art">${plate.svg}</div>
   <svg class="hand-trail" viewBox="0 0 ${width} ${height}" aria-hidden="true">
     ${path ? targets.map(({ x, y }) => `<g class="hand-direction" transform="translate(${x} ${y})"><path d="${path}"/><path d="${path}"/></g>`).join('') : ''}
     <polyline/></svg>
   ${targets.map(({ id, x, y, r }, i) => `<button type="button" class="hand-point" data-point="${i}" aria-label="${safe(label(id))}" style="left:${pct(x, width)};top:${pct(y, height)};width:${pct(2 * r, width)}">${badges ? badges(id) : ''}</button>`).join('')}
   <div class="hand-tip">${toolArt(tool)}</div>
   <div class="hand-keys" role="status"></div>`
  const art = frame.querySelector<HTMLElement>('.hand-art')!
  const moving = art.querySelector('[data-lift]')
  const line = frame.querySelector('polyline')!
  const tip = frame.querySelector<HTMLElement>('.hand-tip')!
  const keys = [...frame.querySelectorAll<HTMLButtonElement>('[data-point]')]
  const keyHint = frame.querySelector<HTMLElement>('.hand-keys')!
  let stroke: ReturnType<typeof gesture> | undefined
  let pointer: number | undefined
  let trail: string[] = []
  const paint = () => {
    const hits = stroke?.hits ?? new Set<string>()
    if (preview) art.innerHTML = hits.size ? preview(hits) : plate.svg
    keys.forEach((key, i) => key.classList.toggle('touched', hits.has(targets[i].id)))
    if (motion === 'cut') moving?.setAttribute('transform', hits.size ? 'translate(0 13)' : '')
    frame.classList.toggle('caught', !!hits.size)
  }
  function position(event: PointerEvent) {
    const rect = frame.getBoundingClientRect()
    return {
      x: ((event.clientX - rect.left) * width) / rect.width,
      y: ((event.clientY - rect.top) * height) / rect.height,
    }
  }
  function move(e: PointerEvent) {
    if (pointer !== e.pointerId || !stroke) return
    const pos = position(e)
    tip.style.left = pct(pos.x, width)
    tip.style.top = pct(pos.y, height)
    if (motion === 'brush' || motion === 'sweep' || motion === 'cut' || motion === 'till') {
      trail.push(pos.x.toFixed(1) + ',' + pos.y.toFixed(1))
      if (trail.length > 22) trail.shift()
      line.setAttribute('points', trail.join(' '))
    }
    const size = stroke.hits.size
    const lift = stroke.move(pos)
    if (motion === 'pull') moving?.setAttribute('transform', `translate(0 -${lift})`)
    if (motion === 'place' || motion === 'look' || size !== stroke.hits.size) paint()
  }
  function reset() {
    if (pointer === undefined) return
    pointer = undefined
    stroke = undefined
    moving?.removeAttribute('transform')
    trail = []
    line.removeAttribute('points')
    frame.classList.remove('working')
    paint()
  }
  function start(event: PointerEvent) {
    if (
      !section.closest('dialog[open]') ||
      !event.isPrimary ||
      event.button !== 0 ||
      pointer !== undefined ||
      !targets.length
    )
      return
    event.preventDefault()
    keys.find((key) => document.activeElement === key)?.blur()
    frame.setPointerCapture(event.pointerId)
    pointer = event.pointerId
    stroke = gesture(motion, targets, position(event))
    frame.classList.add('working')
    move(event)
  }
  frame.onpointerdown = start
  frame.onpointermove = (event) => {
    const points = event.getCoalescedEvents?.()
    if (points?.length) for (const point of points) move(point)
    else move(event)
  }
  frame.onlostpointercapture = (e) => {
    if (pointer === e.pointerId) reset()
  }
  frame.onpointercancel = (e) => {
    if (pointer === e.pointerId) reset()
  }
  frame.onpointerup = (event) => {
    if (event.pointerId !== pointer || !stroke) return
    if (!section.closest('dialog[open]')) {
      reset()
      return
    }
    move(event)
    const ids = [...stroke.hits]
    if (event.pointerType === 'touch') afterSwipe()
    reset()
    if (ids.length) void perform(() => act(ids))
    else options.miss?.()
  }
  frame.ondragstart = () => false
  let loaded = false
  keys.forEach((key, i) => {
    // Keyboard and assistive activation use a deliberate second press.
    // Moving focus away cancels, and holding Enter cannot confirm.
    let armed = false
    key.onkeydown = (event) => {
      if (event.repeat && ['Enter', ' '].includes(event.key)) event.preventDefault()
    }
    key.onblur = () => {
      armed = false
      key.classList.remove('armed')
      keyHint.textContent = ''
    }
    key.onclick = (e) => {
      e.stopPropagation()
      // A physical click already ended its stroke on pointerup.
      if (e.detail || pointer !== undefined || !section.closest('dialog[open]')) return
      if (motion === 'brush') {
        if (i === 0) {
          loaded = true
          keys[1].focus({ preventScroll: true })
          keyHint.textContent = 'Pollen loaded. Press the female flower to transfer.'
        } else if (loaded) {
          loaded = false
          void perform(() => act([targets[1].id]))
        } else keyHint.textContent = 'Collect pollen from the male flower first.'
        return
      }
      if (motion !== 'look' && !armed) {
        key.focus({ preventScroll: true })
        armed = true
        key.classList.add('armed')
        keyHint.textContent =
          'Press again to ' +
          {
            cut: 'snip',
            sweep: tool === 'snips' ? 'snip' : 'brush',
            pull: 'pull up',
            place: 'finish',
            till: 'turn this strip',
          }[motion] +
          '. Tab cancels.'
        return
      }
      key.blur()
      void perform(() => act([targets[i].id]))
    }
  })
  // Permit a drag from a selected tool as well as a stroke on the plate.
  return start
}

export function handFrame(label: string) {
  return `<div class="hand-frame" role="group" aria-label="${label}"></div>`
}
