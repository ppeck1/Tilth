import { button, close, show, type Actions } from './controls.ts'
import type { tending } from './tending.ts'
import type { Garden } from '../core/index.ts'
import './practice.css'

export function practiceMap(g: Garden, tools: ReturnType<typeof tending>) {
  const actions: Actions = { yard: close }
  const plots = [
    ['Which seedlings should I keep?', 'Thin seedlings or try the watering can.'],
    ['More flowers or saved seeds?', 'Bag a faded zinnia or snip it off.'],
    ['Prepare the next planting', 'Till the soil or try summer squash.'],
    ['Pick or prune tomatoes', 'Clip a ripe cluster or root a shoot.'],
    ['Harvest a radish', 'Grip the crown and lift.'],
    ['What grew here?', 'Trace a volunteer to its parent.'],
  ]
  const cards = plots.map(([task, note], i) => {
    const key = 'visit-' + i
    actions[key] = () =>
      tools.bed(i, i === 5 ? g.beds[i].plants?.find((p) => p.volunteer)?.id : undefined)
    return `<button data-do="${key}"><b>${i + 1}</b><span>${task}<small>${note}</small></span></button>`
  })
  show(
    'Practice garden',
    `<p>Choose a plot to practice. Nothing saves.</p>
    <div class="practice-grid">${cards.join('')}</div>
    <p>Compare four Roma starts in the shed’s seed tray. Check the house basket before and after a farm stand sale.</p>
    <footer><small>Garden menu reopens this map.</small>${button('yard', 'See yard', 'sun', 'primary')}</footer>`,
    actions,
    'wide practice',
    'flower',
  )
}
