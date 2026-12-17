import { gramsPerCoin, offers, type Garden, type Offer } from '../core/index.ts'
import { button, safe, type Actions, type Play } from './controls.ts'
import { icon } from './icons.ts'
import { monitor } from './computer.ts'
import './stall.css'

const money = (coins: number) => coins + (coins === 1 ? ' coin' : ' coins')
export function stall(
  g: Garden,
  play: Play,
  room: (g: Garden) => void,
  leave: (g: Garden) => void,
  message = '',
) {
  const actions: Actions = { store: () => leave(g), close: () => room(g) }
  const rows = offers(g)
  function listing(r: Offer) {
    const confirm = () => {
      const quantity = Number(count.value)
      play({ type: 'sell', source: r.source, stockId: r.stockId, quantity }, (next) =>
        stall(next, play, room, leave, next.journal.at(-1)!.text),
      )
    }
    const section = monitor(
      g,
      'stall',
      `<h3>Confirm sale</h3><p>${safe(r.name)}</p><small>${safe(r.detail)}</small>
       <p>${money(r.price)} per ${r.unit} · ${r.count} available</p>
       <label>Quantity<select name="quantity">${Array.from({ length: r.count }, (_, i) => '<option>' + (i + 1) + '</option>').join('')}</select></label>
       <p role="status"></p><footer>${button('cancel', 'Cancel')}${button('sell', 'Sell', 'coin', 'primary')}</footer>`,
      { ...actions, sell: confirm, cancel: () => stall(g, play, room, leave) },
    )
    const count = section.querySelector<HTMLSelectElement>('[name=quantity]')!
    const update = () => {
      const quantity = Number(count.value)
      section.querySelector('[role=status]')!.textContent =
        `Receive ${money(quantity * r.price)} · ${r.count - quantity} left`
    }
    count.onchange = update
    update()
  }
  const lines = rows.map((r, i) => {
    const key = 'offer-' + i
    actions[key] = () => listing(r)
    return `<article><div><b>${safe(r.name)} × ${r.count}</b><small>${safe(r.detail)}</small>
      <small>${money(r.price)} per ${r.unit}</small></div>${button(key, 'Review')}</article>`
  })
  const sold = g.journal
    .filter((e) => e.type === 'sell')
    .slice(-5)
    .reverse()
  monitor(
    g,
    'stall',
    `<div class="stall-banner">${icon('sprout')}<b>${safe(g.name)}</b></div>
    ${message ? `<p class="forecast" role="status">${safe(message)}</p>` : ''}
    ${
      g.stewardship
        ? `<details class="garden-extra"><summary>How prices work</summary>
      <small>Weighed produce earns one coin per ${gramsPerCoin.root} g of usable radish or ${gramsPerCoin.tomato} g of usable tomato, rounded to the nearest coin. Soft fruit and woody roots have less usable weight.</small>
      <small>After three days the stand pays 75%. After five it pays 50%. Discounts round down, with a one-coin minimum. Day seven is the last day to sell.</small>
      </details>`
        : ''
    }
    ${lines.join('') || '<p>Your stand is empty. Pick a radish or tomato, save dry seeds, harden off a start or root a cutting.</p>'}
    <small>The stand accepts produce for seven game days starting on harvest day. Only seeds and starts you grew can be sold.</small>
    ${sold.length ? `<details class="garden-extra"><summary>Recent sales</summary>${sold.map((e) => '<small>' + safe(e.text) + '</small>').join('')}</details>` : ''}
    `,
    actions,
  )
}
