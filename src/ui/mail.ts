import { dateLabel, gardenYear, equipment, productFor, type Garden, type Order } from '../core/index.ts'
import { button, type Actions } from './controls.ts'

// Derive mail from order records. A new status updates the original receipt.
export function inbox(g: Garden, actions: Actions, cancel: (id: string, hardware: boolean) => void) {
  const position = new Map(g.commands.map((c, i) => [c.id, i]))
  const letters: { sequence: number; html: string }[] = []
  function receipt(
    o: Pick<Order, 'id' | 'cost' | 'dueDay' | 'status'>,
    item: string,
    day: number,
    hardware: boolean,
    i: number,
  ) {
    const sender = hardware ? 'Hardware store' : 'Nursery'
    const when = dateLabel(day) + ' · Year ' + gardenYear(day)
    const pending = o.status === 'pending'
    const status = pending
      ? 'Due ' + dateLabel(o.dueDay)
      : o.status === 'delivered'
        ? 'Delivered ' + dateLabel(o.dueDay)
        : 'Refunded'
    const key = (hardware ? 'refund' : 'cancel') + i
    if (pending) actions[key] = () => cancel(o.id, hardware)
    const date =
      gardenYear(day) !== gardenYear(o.dueDay) && o.status !== 'cancelled'
        ? ` · Year ${gardenYear(o.dueDay)}`
        : ''
    const body = `<article class="pc-letter">
      <div><small>${sender} · ${when}</small><b>${item}</b>
      <small class="pc-${o.status}">${status}${date} · ${o.cost} coins</small></div>
      ${pending ? button(key, 'Cancel & refund') : ''}</article>`
    letters.push({ sequence: position.get(o.id) ?? -1, html: body })
  }
  g.orders.forEach((o, i) => {
    const p = productFor(o.productId)
    receipt(
      o,
      `${o.quantity} × ${p.name} · ${p.form === 'seed' ? 'Seed packet' : 'Live start'}`,
      o.orderedDay,
      false,
      i,
    )
  })
  g.purchases?.forEach((o, i) => receipt(o, equipment[o.item].name, o.day, true, i))
  return `<div class="pc-mail"><h3>My orders</h3>${
    letters.length
      ? letters
          .sort((a, b) => b.sequence - a.sequence)
          .map((l) => l.html)
          .join('')
      : '<p>No mail yet. Your orders and delivery history will appear here.</p>'
  }</div>`
}
