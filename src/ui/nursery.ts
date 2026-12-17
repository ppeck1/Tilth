import {
  items,
  isSupply,
  productsForPlots,
  availableStock,
  dateLabel,
  availableProducts,
  demoProducts,
  productFor,
  type Garden,
  type Product,
  type ProductId,
} from '../core/index.ts'
import { hardwareShelf, hardwareDetail } from './market.ts'
import { drawPacketArt } from '../art/index.ts'
import { button, show, type Actions, type Play } from './controls.ts'
import { icon } from './icons.ts'
import { plantingContext } from './plantingNotes.ts'
import { createGuide } from './guide.ts'
import { stall } from './stall.ts'
import { desktop, monitor } from './computer.ts'
import { inbox } from './mail.ts'

export const formLabel = (p: Product) => (p.form === 'seed' ? 'Seed packet' : 'Live start')
const category = (p: Product) => (p.cultivar === 'garden-zinnia' ? 'Cut flower' : p.crop)
function art(p: Product) {
  const label = p.name.endsWith(p.crop) ? p.name : p.name + ' ' + p.crop
  return `<canvas width="80" height="80" data-art="${p.id}" role="img" aria-label="${label}"></canvas>`
}
function paint(container: HTMLElement) {
  for (const c of container.querySelectorAll<HTMLCanvasElement>('canvas[data-art]')) {
    const p = productFor(c.dataset.art as ProductId)
    drawPacketArt(
      c.getContext('2d')!,
      p.form === 'start'
        ? 'start'
        : p.cultivar === 'cherry-belle'
          ? 'radish'
          : p.cultivar === 'garden-zinnia'
            ? 'zinnia'
            : 'tomato',
    )
  }
}
function face(p: Product, back: boolean) {
  return `<div class="packet ${back ? 'back' : ''}">
    <h3>${p.name}</h3><strong>${category(p)}</strong>
    ${
      back
        ? `<div class="directions"><p>${p.guidance}</p><p>${p.spacing}</p><p>${p.maturity}</p></div>`
        : `${art(p)}<i>${p.botanical}</i><p>${p.description}</p>`
    }
    <b>${p.form === 'seed' ? p.units + ' seeds' : '1 live start'}</b></div>`
}
export function sampleLink(params: URLSearchParams, visit: (id: ProductId) => void) {
  const slug = params.get('cultivar'),
    form = params.get('form') ?? 'seed'
  const item = demoProducts.find((p) => p.cultivar === slug && p.form === form)
  if (!item || params.getAll('cultivar').length !== 1 || params.getAll('form').length > 1) {
    show(
      'Listing unavailable',
      '<p>That variety or form is missing from this edition. Browse the nursery in a garden to see what’s available.</p>',
    )
    return
  }
  function preview(p: Product, back = false) {
    paint(
      show(
        'Try a variety',
        `${face(p, back)}
      <p>This sample uses accelerated growth. Your home stays separate.</p>
      <footer>${button('flip', 'Flip packet')}${button('sample', 'Try sample garden', 'flower', 'primary')}</footer>`,
        { flip: () => preview(p, !back), sample: () => visit(p.id) },
        '',
        'seeds',
      ),
    )
  }
  preview(item)
}

export function nursery(
  g: Garden,
  play: Play,
  returnHome: (current: Garden) => void,
  first: 'store' | 'shop' | 'orders' | 'hardware' = 'store',
) {
  const actions: Actions = {
    close: () => returnHome(g),
    store: () => nursery(g, play, returnHome),
    stall: () => stall(g, play, returnHome, (next) => nursery(next, play, returnHome)),
    hardware: () => nursery(g, play, returnHome, 'hardware'),
    shop: () => nursery(g, play, returnHome, 'shop'),
    orders: () => nursery(g, play, returnHome, 'orders'),
    'computer-guide': () => reader(),
  }
  function reader(firstCard?: string, resume?: () => void) {
    const guide = createGuide(render, firstCard, 'Browse')
    function render() {
      const handlers: Actions = { ...actions }
      if (resume) handlers.back = resume
      const root = monitor(
        g,
        'computer-guide',
        guide.body(g, handlers),
        handlers,
        resume ? 'Listing' : undefined,
      )
      guide.mount(root)
    }
    render()
  }
  function detail(p: Product, back = false, quantity = 1, delay = 1) {
    const stock = availableStock(g, p.id)
    const section = monitor(
      g,
      'shop',
      `<div class="product-view">${face(p, back)}
      <div><h3>${formLabel(p)}</h3>
        <p>${p.price} coins each · ${stock} available</p>
        ${button('flip', back ? 'See front' : 'Flip packet', 'seeds')}
        ${button('card', 'Field guide', 'book')}
        <label>Quantity <select id="quantity">${Array.from(
          { length: stock || 1 },
          (_, i) => `<option ${i + 1 === quantity ? 'selected' : ''}>${i + 1}</option>`,
        ).join('')}</select></label>
        ${
          p.form === 'start'
            ? `<label>Delivery <select id="delay">${Array.from(
                { length: 30 },
                (_, i) =>
                  `<option value="${i + 1}" ${i + 1 === delay ? 'selected' : ''}>${dateLabel(g.day + i + 1)}</option>`,
              ).join('')}</select></label>`
            : `<p>Arrives tomorrow, ${dateLabel(g.day + 1)}.</p>`
        }
        <p id="price"></p>
      </div></div>
      <div class="order-timing" aria-live="polite"></div>
      <footer>${button('shop', 'Back')}${button('buy', 'Place order', 'coin', 'primary')}</footer>`,
      {
        ...actions,
        flip: () => detail(p, !back, quantity, delay),
        card: () => reader('plant.' + p.cultivar, () => detail(p, back, quantity, delay)),
        buy: () =>
          play({ type: 'order', productId: p.id, quantity, dueDay: g.day + delay }, (next) =>
            nursery(next, play, returnHome, 'orders'),
          ),
      },
    )
    paint(section)
    const update = () => {
      quantity = Number(section.querySelector<HTMLSelectElement>('#quantity')!.value)
      delay = Number(section.querySelector<HTMLSelectElement>('#delay')?.value ?? 1)
      section.querySelector<HTMLElement>('.order-timing')!.innerHTML = plantingContext(
        g,
        p.id,
        g.day + delay,
      )
      const cost = quantity * p.price
      section.querySelector<HTMLElement>('#price')!.textContent =
        stock === 0
          ? 'Out of stock'
          : cost > g.coins
            ? 'You need more coins.'
            : `Total ${cost} coins · ${g.coins - cost} left`
      section.querySelector<HTMLButtonElement>('[data-do="buy"]')!.disabled = !stock || cost > g.coins
    }
    section.onchange = update
    update()
  }
  if (first === 'store') {
    desktop(g, actions)
  } else if (first === 'hardware') {
    for (const item of items)
      actions['view-' + item] = () =>
        monitor(g, 'hardware', hardwareDetail(g, item), {
          ...actions,
          'product-guide': () =>
            reader(
              isSupply(item) && productsForPlots[item].grade ? 'tilth.npk' : 'tilth.control',
              actions['view-' + item],
            ),
          buy: () =>
            play({ type: 'purchase', item }, (next) => nursery(next, play, returnHome, 'orders')),
        })
    monitor(
      g,
      'hardware',
      g.living
        ? hardwareShelf(g)
        : '<p>Open a home garden for tools, soil tests and supplies. This accelerated demo includes sample instruments.</p>',
      actions,
    )
  } else if (first === 'orders') {
    const mail = inbox(g, actions, (orderId, hardware) =>
      play({ type: hardware ? 'refund' : 'cancel', orderId }, (next) =>
        nursery(next, play, returnHome, 'orders'),
      ),
    )
    monitor(g, 'orders', mail, actions)
  } else {
    const cards = availableProducts(g)
      .map((p) => {
        actions[p.id] = () => detail(p)
        return `<button class="product" data-do="${p.id}">${art(p)}<b>${p.name}</b><small>${category(p)} · ${formLabel(p)}</small>
        <strong>${icon('coin')}${p.price}</strong></button>`
      })
      .join('')
    paint(monitor(g, 'shop', `<div class="products">${cards}</div>`, actions))
  }
}

export function inspectPacket(
  p: Product,
  goBack: () => void,
  back: boolean,
  g: Garden,
  guide: (back: () => void, card?: string) => void,
) {
  paint(
    show(
      formLabel(p),
      `${face(p, back)}<footer>${button('back', 'Back')}${button('card', 'Phone guide', 'phone')}${button('flip', 'Flip packet', 'seeds')}</footer>`,
      {
        back: goBack,
        card: () => guide(() => inspectPacket(p, goBack, back, g, guide), 'plant.' + p.cultivar),
        flip: () => inspectPacket(p, goBack, !back, g, guide),
      },
      '',
      'seeds',
    ),
  )
}
