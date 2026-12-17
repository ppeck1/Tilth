import { dateLabel, gardenYear, type Garden } from '../core/index.ts'
import { button, show, type Actions } from './controls.ts'
import { icon } from './icons.ts'
import { pendingGoods } from './market.ts'
import './computer.css'

const apps = {
  shop: 'Nursery',
  hardware: 'Hardware store',
  stall: 'Farm stand',
  orders: 'Email',
  'computer-guide': 'Field guide',
}
type App = keyof typeof apps

// Small hand-drawn shortcuts. The same image identifies the window it opens.
const artwork = {
  shop: `<path fill="#204444" d="M3 27V15l2-7 6 1 6-4 4 2 5-1 3 11v10z"/>
    <path fill="#f8c57a" d="M4 17h24v9H4z"/><path fill="#228e67" d="M5 17h22v9H5z"/>
    <path fill="#f6e59d" d="M6 16h20v4H6z"/><path fill="#ab603c" d="M5 21h22v4H5z"/>
    <path fill="#4eae4a" d="M13 16v-3H9v-2H7V7h4v1h3v2h2V6h3V4h6v4h-2v3h-3v2h-2v3z" stroke="#174f41"/>
    <path fill="#b8e653" d="M8 8h4v2h2v1h-3V9H8zm9 2V7h2V5h5v2h-4v2h-2v1z"/>
    <path fill="#76b541" d="M6 16H3v-5h2V9h4v5h2v3H6zM22 17v-6h3V8h4v7h-2v2z" stroke="#225536"/>
    <path fill="#ff7468" d="M6 12H3v-2H2V7h2V5h4v2h2v3H8v2zm20-1h-2V9h-2V6h2V4h3v2h3v3h-2v2z" stroke="#733633"/>
    <path fill="#fff5a2" d="M5 8h2v2H5zm20-1h2v2h-2z"/>
    <path fill="#ed9048" stroke="#71372b" d="M11 16h10v4h-1v8h-8v-8h-1z"/><path stroke="#ffe594" d="M12 17h8m-7 4h1v5"/> `,
  hardware: `<path fill="#50323a" d="M2 14h5V9h4V7h10v2h4v5h5v13H2z"/>
    <path fill="#ec8352" d="M4 15h24v10H4zM9 10h3V9h8v1h3v4h-2v-3H11v3H9z"/>
    <path fill="#a54037" d="M4 20h24v5H4z"/><path fill="#ffc86c" d="M4 15h24v2H4zm1 6h22v1H5z"/>
    <path fill="#48313c" d="M3 18h26v2H3z"/><path fill="#fff3b2" stroke="#472d39" d="M6 17h4v5H6zm16 0h4v5h-4z"/>
    <path fill="#78462b" stroke="#532b29" d="M9 14V8H6V4h4V3h4v3h3v2h-5v6z"/><path fill="#a6cacc" d="M7 5h6v1h2v1H7z"/>
    <path fill="#e3e6c3" stroke="#2a4753" d="M16 14v-4h2V6h2V4h3v5h3V5h2v3h1v4h-3v2z"/>
    <path fill="#65a6bd" d="M18 13v-2h2V8h1v3h6v1h-5v1z"/>`,
  stall: `<path fill="#63352a" d="M5 10h22v18H5z"/><path fill="#ffefba" d="M7 11h18v9H7z"/>
    <path fill="#ce6845" d="M6 21h20v6H6z"/><path fill="#f6b657" d="M7 22h18v2H7zM7 25h18v1H7z"/>
    <path fill="#f57052" stroke="#642d28" d="M2 11h2V8h2V5h20v3h2v3h2v4H2z"/>
    <path fill="#fff3bd" d="M7 6h4v3H9v3H7v2H3v-2h2V9h2zm7 0h4v8h-4zm7 0h4v3h2v3h2v2h-4v-2h-2V9h-2z"/>
    <path fill="#529531" d="M8 20v-4h4v2h2v2zm9 0v-2h2v-2h4v4z"/><path fill="#d63532" d="M12 18h5v2h-5zm9 0h3v2h-3z"/>`,
  orders: `<path fill="#f7ac4c" stroke="#5a3331" d="M2 11h2V9h3V7h3V5h4V3h4v2h4v2h3v2h3v2h2v16H2z"/>
    <path fill="#fffada" stroke="#604136" d="M6 6h20v14H6z"/><path stroke="#7db3ae" stroke-width="2" d="M9 10h13M9 14h9"/>
    <path fill="#ffd264" stroke="#724133" d="M2 12l13 8h2l13-8v15H2z"/>
    <path fill="#ffea95" stroke="#bf703c" d="M3 26l11-8h4l11 8z"/>
    <path fill="#d9493d" stroke="#6d392f" d="M13 17h6v5h-6z"/><path stroke="#ff9b61" d="M14 18h4"/> `,
  'computer-guide': `<path fill="#fff1b1" stroke="#1c3842" d="M5 4h19v3h3v21H8v-2H5z"/>
    <path fill="#ee9842" d="M8 7h17v19H8z"/>
    <path fill="#478565" stroke="#1c3842" d="M5 5h2V3h18v20H7v2H5z"/>
    <path fill="#84bb64" d="M8 4h15v17H8z"/><path fill="#285e52" d="M7 5h3v17H7zM11 5h12v1H11zM11 19h12v1H11z"/>
    <path fill="#fff7ad" d="M16 18v-3h-3v-2h-1v-3h3v1h2v2h1V9h2V8h3v4h-2v2h-3v4z"/>
    <path fill="#f05340" stroke="#6a3d37" d="M18 23h4v7l-2-2-2 2z"/>`,
}
function appIcon(app: App) {
  return `<svg viewBox="0 0 32 32" class="app-icon" shape-rendering="crispEdges" aria-hidden="true">${artwork[app]}</svg>`
}

export function desktop(g: Garden, actions: Actions) {
  const pending = g.orders.filter((o) => o.status === 'pending').length + pendingGoods(g).length
  const links = (Object.keys(apps) as App[])
    .filter((app) => app !== 'stall' || g.flowers)
    .map((app) => {
      const badge =
        app === 'orders' && pending ? `<b class="pc-badge">${pending}<span> pending</span></b>` : ''
      return `<button type="button" data-do="${app}">${appIcon(app)}<span>${apps[app]}</span>${badge}</button>`
    })
  monitor(
    g,
    undefined,
    `<nav class="pc-shortcuts" aria-label="Desktop shortcuts">${links.join('')}</nav>`,
    actions,
  )
}

// All apps, including review and refund screens, share a fixed monitor.
// Only the active window scrolls. The title bar and taskbar stay put.
export function monitor(
  g: Garden,
  app: App | undefined,
  body: string,
  actions: Actions,
  returnTo?: string,
) {
  const window = app
    ? `<div class="pc-window">
    <div class="pc-bar">${appIcon(app)}<h3>${apps[app]}</h3>${returnTo ? button('back', '‹ ' + returnTo) : ''}</div>
    <div class="pc-scroll" tabindex="0" role="region" aria-label="${apps[app]}">${body}</div>
    </div>`
    : body
  const desktopKey = app ? button('store', 'Desktop', 'computer') : `<b>${icon('computer')} Desktop</b>`
  const root = show(
    'Garden computer',
    `<div class="pc-wall">${window}</div>
    <div class="pc-taskbar">${desktopKey}<time>${dateLabel(g.day)} · Y${gardenYear(g.day)}</time>
    <strong aria-label="${g.coins} coins">${icon('coin')}${g.coins}</strong></div>`,
    actions,
    'retro computer',
    'sprout',
  )
  root.querySelector('.pc-scroll')?.append(root.querySelector('[role=alert]')!)
  return root
}
