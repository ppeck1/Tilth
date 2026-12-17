import {
  type Garden,
  type Item,
  dateLabel,
  equipment,
  installations,
  items,
  inShed,
  hasMeter,
  irrigation,
  barrelState,
  mm,
  isSupply,
  productFor,
} from '../core/index.ts'
import { type Play, type Actions, button, show } from './controls.ts'
import { itemArt, parcel, packageLabel } from './market.ts'

type Tasks = {
  room: () => void
  house: () => void
  plan: () => void
  plants: () => void
  lens: () => void
  meter: () => void
  soil: (i: number) => void
  reopen: (next: Garden, station: 'orders' | 'tools') => void
}
export function station(g: Garden, what: 'orders' | 'tools', play: Play, tasks: Tasks) {
  const { room, house, plan, plants, meter, soil, lens, reopen } = tasks
  const actions: Actions = { room, house, plan, plots: plants, 'choose-lens': lens, meter }
  const footer = `<footer>${button('room', 'Back to shed')}${button('house', 'Enter house', 'house')}</footer>`
  if (what === 'orders') {
    const plantOrders = g.orders
      .map((o, i) => {
        const key = 'cancel' + i
        actions[key] = () => play({ type: 'cancel', orderId: o.id }, (next) => reopen(next, what))
        return `<article><div><b>${o.quantity} × ${productFor(o.productId).name}</b><small>${o.status === 'pending' ? 'Arriving ' + dateLabel(o.dueDay) : o.status === 'delivered' ? 'Delivered ' + dateLabel(o.dueDay) : 'Refunded'}</small></div>${o.status === 'pending' ? button(key, 'Cancel & refund') : ''}</article>`
      })
      .reverse()
    const purchases = (g.purchases ?? [])
      .map((o, i) => {
        actions['refund' + i] = () =>
          play({ type: 'refund', orderId: o.id }, (next) => reopen(next, what))
        return parcel(o, dateLabel(o.dueDay), 'refund' + i)
      })
      .reverse()
    const rows =
      (purchases.length ? '<h3>Hardware store</h3>' + purchases.join('') : '') +
      (plantOrders.length ? '<h3>Nursery</h3>' + plantOrders.join('') : '')
    show(
      'Delivery board',
      (rows || '<p>No orders yet. Order on the computer inside the house.</p>') + footer,
      actions,
      'wide',
      'folder',
    )
    return
  }
  function pick(item: Item) {
    const select: Actions = { back: () => reopen(g, 'tools'), plan }
    const equip = installations.find((key) => key === item)
    const beds = g.beds.map((b, i) => {
      const key = 'plot-' + i
      const installed = !!(equip && b[equip])
      const line = irrigation(b)
      const blocked =
        !installed && line && (equip === 'drip' || equip === 'sprinkler' || equip === 'soaker')
      select[key] = () =>
        equip
          ? play({ type: 'equip', item: equip, install: !installed, bedId: b.id }, (next) =>
              reopen(next, 'tools'),
            )
          : soil(i)
      return `<article><div><b>Plot ${i + 1}</b> · ${b.kind === 'raised' ? 'Raised bed' : 'In-ground'}${blocked ? '<small>Remove the ' + equipment[line].name.toLowerCase() + ' first.</small>' : ''}</div>${button(key, equip ? (installed ? 'Return to rack' : 'Install') : 'Soil care', undefined, '', !!blocked || (!installed && !inShed(g, item)))}</article>`
    })
    show(
      equipment[item].name,
      `${isSupply(item) ? packageLabel(item) : '<p>' + equipment[item].description + '</p>'}<small>${inShed(g, item)} on the rack</small>${beds.join('') || button('plan', 'Plan a bed', 'shovel')}<footer>${button('back', 'Back to tools')}</footer>`,
      select,
      'wide',
      'shovel',
    )
  }
  const goods = items
    .map((item) => {
      if (item === 'meter') return ''
      const fixture = installations.find((key) => key === item)
      const ids = fixture ? g.beds.flatMap((b, i) => (b[fixture] ? [i + 1] : [])) : []
      const count = inShed(g, item)
      if (!count && !ids.length) return ''
      if (item === 'rainBarrel') {
        const { litres, capacity } = barrelState(g)
        return `<article>${itemArt(item)}<div><b>Rain barrel${count > 1 ? 's · ' + count : ''}</b><small>Downspout · ${mm(litres)} of ${capacity} L</small><progress max="${capacity}" value="${litres}" aria-label="Rain stored"></progress><small>Rain fills the barrel overnight. Choose it at the watering can.</small></div></article>`
      }
      if (item === 'seedBag')
        return `<article>${itemArt(item)}<div><b>${equipment[item].name} · ${count}</b><small>Fit to a faded zinnia in the garden. One bag per head.</small></div></article>`
      actions[item] = () => pick(item)
      return `<article>${itemArt(item)}<div><b>${equipment[item].name}</b><small>${count} on rack${ids.length ? ' · Installed on ' + ids.map((i) => 'plot ' + i).join(', ') : ''}</small></div>${button(item, fixture ? 'Manage' : 'Choose plot')}</article>`
    })
    .join('')
  show(
    'Tool rack',
    `<div class="shed-stock">${button('plan', 'Shovel', 'shovel')}${button('plots', 'Watering can', 'water')}${button('choose-lens', 'Magnifier', 'lens')}${hasMeter(g) ? button('meter', 'Water meter', 'phone') : ''}</div>
 ${goods}${g.living ? '<p>Find ' + (hasMeter(g) ? 'soil kits' : 'a water meter') + ' and more supplies in House → Computer → Hardware store.</p>' : ''}${footer}`,
    actions,
    'wide',
    'shovel',
  )
}
