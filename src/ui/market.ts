import {
  equipment,
  inShed,
  items,
  pendingItem,
  purchaseIssue,
  isSupply,
  productsForPlots,
  FEED_INTERVAL,
  CONTROL_INTERVAL,
  type Supply,
  type Garden,
  type Item,
  type Purchase,
} from '../core/index.ts'
import { icon } from './icons.ts'
import { button } from './controls.ts'
import './market.css'

function bag(color: string) {
  return `<path fill="#463529" d="M5 2h14v4h-1v2h2v3h1v11H3V11h1V8h2V6H5z"/><path fill="${color}" d="M6 3h12v2H6zm1 4h10v2h2v3h1v9H4v-9h1V9h2z"/><path fill="#fff0b7" d="M6 10h12v8H6z"/><path fill="#486645" d="M11 17v-2H8v-2H7v-2h3v1h2v2h1v-2h3v2h-1v1h-2v2z"/>`
}
function bottle(color: string) {
  return `<path fill="#41362d" d="M3 2h14v5h-2v3h3v2h2v10H8V12h2V7H8v3H6V6H3z"/><path fill="${color}" d="M4 3h12v3H4zm7 4h3v4h3v2h2v8H9v-8h2z"/><path fill="#fff4cf" d="M10 13h8v6h-8z"/><path fill="#714234" d="M13 14h2v1h1v2h-1v1h-2v-1h-1v-2h1z"/>`
}
const artwork = {
  balanced: bag('#5d9c6d'),
  potash: bag('#8f83af'),
  soap: bottle('#64bec0'),
  pyrethroid: bottle('#e48c48'),
  seedBag:
    '<path fill="#395956" d="M5 2h14v3h-2v3h2v2h2v10h-2v2H5v-2H3V10h2V8h2V5H5z"/><path fill="#dcf0e5" d="M6 3h12v1h-2v4h2v3h2v8h-2v2H6v-2H4v-8h2V8h2V4H6z"/><path stroke="#84b6ae" d="M8 9v11m4-11v11m4-11v11M5 12h14m-14 4h14"/><path fill="#ab623a" d="M5 5h14v2H5zm13 2h3v2h-3zM7 16h2v3H7zm4-2h3v2h-3zm4 3h2v2h-2z"/>',
  meter:
    '<path fill="#645543" d="M9 12h2v10H9zm5 0h2v10h-2z"/><path fill="#225c66" d="M5 2h15v13H5z"/><path fill="#65b9bf" d="M6 3h13v10H6z"/><path fill="#fffbd0" d="M7 4h11v6H7z"/><path fill="#2a5673" d="M9 6h2v3H9zm3-1h2v4h-2zm3 2h1v2h-1z"/>',
  kit: '<path fill="#73482f" d="M3 5h18v15H3z"/><path fill="#efb956" d="M4 6h16v13H4z"/><path fill="#fff6ce" d="M6 8h12v7H6z"/><path fill="#547046" d="M10 9h4v1h2v2h-2v2h-4v-2H8v-2h2z"/><path fill="#965132" d="M4 16h16v2H4z"/>',
  sensor:
    '<path fill="#344f47" d="M5 3h14v12h-5v7h-4v-7H5z"/><path fill="#67a675" d="M6 4h12v10H6z"/><path fill="#fef8b9" d="M8 6h8v5H8z"/><path fill="#367344" d="M9 8h2v2H9zm3-1h3v2h-3z"/><path fill="#fbe774" d="M14 12h2v1h-2z"/>',
  drip: '<path fill="none" stroke="#2d645b" stroke-width="3" d="M21 19H5V5h13v10H9V9h5"/><path fill="#56a696" d="M5 4h14v1H5zM4 6h1v11H4zM8 8h7v1H8z"/><path fill="#c48437" d="M18 16h4v6h-4z"/>',
  soaker:
    '<path fill="none" stroke="#3d493b" stroke-width="3" d="M3 7H19V13H5V19H20"/><path fill="#818664" d="M4 6h15v1H4zm1 6h14v1H5zm0 6h14v1H5z"/><path fill="#9e612a" d="M1 4h4v6H1zm17 12h4v6h-4z"/><path fill="#dfb858" d="M2 5h2v2H2zm17 12h2v2h-2z"/><path fill="#3587b9" d="M7 3h2v2H7zm7 0h2v2h-2zm-4 6h2v2h-2zm4 6h2v2h-2zm-6 0h2v2H8z"/>',
  sprinkler:
    '<path fill="#35423c" d="M3 17h6v-6H7V8h10v3h-2v6h6v4H3z"/><path fill="#da8137" d="M8 9h8v1H8zm3 2h2v7h-2z"/><path fill="#4c9776" d="M4 18h16v2H4z"/><path fill="#2b85ac" d="M1 12h2v2H1zm2-5h2v2H3zm3-3h3v2H6zm5-2h2v3h-2zm4 2h3v2h-3zm4 3h2v2h-2zm2 5h2v2h-2z"/><path fill="#67c5db" d="M1 9h2v2H1zm20 0h2v2h-2zM9 6h2v2H9zm4 0h2v2h-2z"/>',
  rainBarrel:
    '<path fill="#354d4e" d="M3 3h14v2h2v3h-1v11h-1v3H4v-3H3V8H2V5h1z"/><path fill="#4b9a9c" d="M4 5h13v2H4zm1 3h11v5H5zm0 6h11v6H5z"/><path fill="#9ecec4" d="M6 5h9v1H6zm0 3h2v5H6zm0 6h2v5H6z"/><path fill="#77442b" d="M15 16h4v-2h2v2h2v4h-2v-2h-6z"/><path fill="#ffc965" d="M16 16h4v1h-4zm3-3h3v2h-3z"/>',
  castings:
    '<path fill="#794735" d="M7 2h10v4h2v4h2v11H3V10h2V6h2z"/><path fill="#d99a52" d="M8 3h8v5h2v2h2v10H4V10h2V8h2z"/><path fill="#986035" d="M7 5h10v2H7z"/><path fill="#fff6ce" d="M6 11h12v7H6z"/><path fill="#c66347" d="M7 14h2v-2h4v3h2v-2h2v4h-5v-3h-2v2H7z"/>',
  mesh: '<path fill="#56706c" d="M2 5h20v14H2z"/><path fill="#cce1d8" d="M3 6h18v12H3z"/><path stroke="#599091" stroke-width="1" d="M6 6v12m4 0V6m4 0v12m4 0V6M3 9h18M3 13h-18m0 3h18"/><path fill="#b86438" d="M2 4h2v16H2zm18 0h2v16h-2z"/>',
}
export function itemArt(item: Item) {
  return `<svg class="item-art" aria-hidden="true" viewBox="0 0 24 24" shape-rendering="crispEdges">${artwork[item]}</svg>`
}
export function hardwareShelf(g: Garden) {
  return `<div class="hardware-shelf">${items
    .filter((item) =>
      ['seedBag', 'rainBarrel', 'soaker', 'sprinkler'].includes(item)
        ? g.flowers
        : g.memory || !isSupply(item),
    )
    .map((item) => {
      const { name, price } = equipment[item]
      const inUse = inShed(g, item)
      const status = pendingItem(g, item)
        ? 'On order'
        : inUse
          ? inUse + (item === 'rainBarrel' ? ' installed' : ' in shed')
          : ''
      const caption = [isSupply(item) ? (productsForPlots[item].grade ?? 'Pest control') : '', status]
        .filter(Boolean)
        .join(' · ')
      return `<button data-do="view-${item}">${itemArt(item)}<span>${name}<small>${caption}</small></span><strong>${icon('coin')}${price}</strong></button>`
    })
    .join('')}</div>`
}
export function packageLabel(item: Supply) {
  const info = productsForPlots[item]
  return `<div class="supply-label ${item}">
    <div class="supply-front">${itemArt(item)}<div><small>${info.grade ? 'PLANT FOOD' : 'PEST CONTROL · RADISH'}</small><h3>${info.name}</h3><span>${info.ingredient}</span></div></div>
    ${
      info.grade
        ? `<div class="analysis" aria-label="Fertilizer grade ${info.grade}">${info.grade
            .split('-')
            .map((n, i) => `<div><b>${n}%</b>${['N', 'P₂O₅', 'K₂O'][i]}</div>`)
            .join('')}</div>`
        : '<small>NPK does not apply to this insecticide.</small>'
    }
    <p>${info.description}</p>
    <small>${info.grade ? `One pack per plot every ${FEED_INTERVAL} game days, shared across mineral fertilizers. Check NPK before adding more.` : `Log radish aphids today. No open flowers or mesh. One treatment per plot every ${CONTROL_INTERVAL} game days.`}</small>
    <small>Fictional package · Game rules only. For real plants, follow the actual product label.</small>
  </div>`
}
export function hardwareDetail(g: Garden, item: Item) {
  const { price, name } = equipment[item]
  const description =
    g.stewardship && item === 'sensor'
      ? 'Install in one bed for live soil moisture and temperature. Test the soil separately for nutrients.'
      : g.stewardship && item === 'kit'
        ? 'Sample one plot in Soil care. Choose basic pH and nutrient bands or pay for a detailed lab report.'
        : equipment[item].description
  const issue = purchaseIssue(g, item)
  if (isSupply(item))
    return `${packageLabel(item)}<small>Single use · ${inShed(g, item)} in shed · Delivered tomorrow</small>
   <p>${price} coins · ${issue || g.coins - price + ' left after purchase'}</p>
   <footer>${button('hardware', 'Back')}${button('product-guide', 'Guide', 'book')}${button('buy', 'Place order', 'coin', 'primary', !!issue)}</footer>`
  return `<div class="item-detail">${itemArt(item)}<div><h3>${name}</h3><p>${description}</p>
 <small>${item === 'kit' || item === 'castings' || item === 'seedBag' ? 'Single use' : 'Reusable'} · ${inShed(g, item)} ${item === 'rainBarrel' ? 'installed' : 'in shed'} · Delivered tomorrow</small>
 <p>${price} coins · ${issue || g.coins - price + ' left after purchase'}</p></div></div>
 <footer>${button('hardware', 'Back')}${button('buy', 'Place order', 'coin', 'primary', !!issue)}</footer>`
}
export const pendingGoods = (g: Garden) => g.purchases?.filter((o) => o.status === 'pending') ?? []
export function parcel(order: Purchase, date: string, key?: string) {
  return `<article>${itemArt(order.item)}<div><b>${equipment[order.item].name}</b><small>${order.status === 'pending' ? 'Due ' + date : order.status === 'delivered' ? 'Delivered ' + date : 'Refunded'} · ${order.cost} coins</small></div>${order.status === 'pending' && key ? button(key, 'Cancel & refund') : ''}</article>`
}
