import {
  dateLabel,
  foodPicks,
  gardenYear,
  weightLabel,
  type Garden,
  type FoodPick,
} from '../core/index.ts'
import { button, safe, show } from './controls.ts'
import { icon } from './icons.ts'

const dated = (d: number) => dateLabel(d) + ' · Year ' + gardenYear(d)
const amount = (n: number, label: string) => n + ' ' + label + (n === 1 ? '' : 's')
const pageSize = 6

export function basket(g: Garden, back: () => void) {
  const all = foodPicks(g)
  const kept = all.filter((p) => !p.sold).reverse()
  const roots = kept.filter((p) => p.unit === 'root').length
  const picks = kept.length - roots

  function food(item: FoodPick) {
    const market = !g.flowers
      ? ''
      : item.marketable
        ? 'Stand through ' + dateLabel(item.sellBy)
        : 'Past stand window'
    return `<article><div><b>${item.name}</b><small>Plot ${item.plot} · ${dated(item.entry.day)}</small></div>
    <small>${item.description ? item.description + '<br>' : ''}${market}${item.marketable && item.description ? ' · ' + item.price + (item.price === 1 ? ' coin' : ' coins') : ''}</small></article>`
  }

  // Seed harvests include fruit diverted to seed. Count each one only once,
  // even though saving a tomato creates both a harvest and a saveSeed event.
  function history() {
    const byId = new Map(all.map((item) => [item.stockId, item]))
    const heads = new Set(
      g.commands.flatMap((c) =>
        c.type === 'flower' && (c.care === 'cut' || c.care === 'collect') ? [c.id] : [],
      ),
    )
    return g.journal
      .filter(
        (e) =>
          (e.type === 'harvest' && byId.has(e.commandId)) ||
          e.type === 'saveSeed' ||
          (e.type === 'flower' && heads.has(e.commandId)),
      )
      .reverse()
      .map((entry) => {
        const pick = byId.get(entry.commandId)
        const state = pick
          ? pick.sold
            ? 'Sold'
            : 'In basket'
          : entry.color
            ? 'Cut flower'
            : 'Seed harvest'
        return { state, entry }
      })
  }

  function open(log = false, page = 0) {
    const records = log ? history() : []
    const count = log ? records.length : kept.length
    const start = page * pageSize
    const rows = log
      ? records
          .slice(start, start + pageSize)
          .map(
            ({ state, entry }) =>
              `<article><div><b>${state} · ${dated(entry.day)}</b><small>${safe(entry.text)}</small></div></article>`,
          )
      : kept.slice(start, start + pageSize).map(food)
    const summary = log
      ? `${amount(all.length, 'food harvest')} · ${all.length - kept.length} sold`
      : [roots && amount(roots, 'radish root'), picks && amount(picks, 'tomato pick')]
          .filter(Boolean)
          .join(' · ')
    const stock = log ? all : kept
    const weighed = stock.filter((p) => p.entry.harvestGrams !== undefined)
    const total =
      weighed.length && stock.length > 1
        ? weightLabel({
            harvestGrams: weighed.reduce((sum, p) => sum + p.entry.harvestGrams!, 0),
            usableGrams: weighed.reduce((sum, p) => sum + p.entry.usableGrams!, 0),
          }) + (weighed.length === stock.length ? '' : ' · Weighed picks only')
        : ''
    show(
      log ? 'Harvest history' : 'Harvest basket',
      `<div class="basket-head">${icon(log ? 'book' : 'basket')}<b>${summary || 'Your basket is empty'}</b></div>
      ${total ? `<small>${total}</small>` : ''}
      ${rows.join('') || (log ? '<p>No harvests yet.</p>' : '<p>Pull a mature radish or cut ripe tomatoes for food. Your unsold picks will appear here.</p>')}
      ${count > pageSize ? `<div class="basket-pages">${button('prev', 'Newer', undefined, '', !page)}<small>${start + 1}–${start + rows.length} of ${count}</small>${button('next', 'Older', undefined, '', start + rows.length >= count)}</div>` : ''}
      ${!log && g.flowers && kept.length ? `<p><small>The farm stand buys produce for seven game days. Older picks stay here.${weighed.length ? ' Usable weight is a game estimate at picking. Soft fruit and woody roots have less to sell.' : g.longevity ? ' Fresh, firm produce earns more.' : ''}</small></p>` : ''}
      <footer>${button('room', 'House', 'house')}${log ? button('view', 'Basket', 'basket') : button('view', 'Harvest history', 'book')}</footer>`,
      {
        room: back,
        view: () => open(!log),
        prev: () => open(log, page - 1),
        next: () => open(log, page + 1),
      },
      'wide basket-panel',
      log ? 'book' : 'basket',
    )
  }
  return { roots, picks, open: () => open() }
}
