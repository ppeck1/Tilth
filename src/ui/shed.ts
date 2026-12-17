import { shedRoom } from '../art/shedRoom.ts'
import { defaultLook, productFor, hasMeter, trayStatus, TRAY_CELLS, type Garden } from '../core/index.ts'
import { button, close, show } from './controls.ts'
import { icon, type Icon } from './icons.ts'
import { walkIndoors } from './indoor.ts'
import './home.css'
import './shed.css'

type ShedLinks = Record<'seeds' | 'tools' | 'orders' | 'tray', () => void>

// The five bays each occupy 30 pixels of the room, in walking order.
const bays: [keyof ShedLinks | 'yard', string, Icon][] = [
  ['seeds', 'Seeds', 'seeds'],
  ['tools', 'Tools', 'shovel'],
  ['tray', 'Seed tray', 'sprout'],
  ['orders', 'Orders', 'book'],
  ['yard', 'Yard', 'sun'],
]

export function shed(g: Garden, links: ShedLinks) {
  const signs = bays
    .map(([key, label, art]) => button(key, icon(art) + label, undefined, 'spot'))
    .join('')
  const section = show(
    'Inside the shed',
    `<div class="room">
      <canvas width="150" height="100" role="img" aria-label="Your gardener among seed drawers, hanging tools, a seed tray, delivery boxes and the open yard door"></canvas>
      ${signs}
    </div>
    <small>Tap a station or walk with the arrow keys and press <b>E</b> to use it.</small>`,
    { ...links, yard: close },
    'shed',
  )
  walkIndoors(section, g.look ?? defaultLook, {
    background: shedRoom({
      pots: Array.from({ length: TRAY_CELLS }, (_, i) => {
        const plant = g.trays?.find((t) => t.cell === i + 1)
        return plant ? trayStatus(g, plant).growth : -1
      }),
      pending:
        g.orders.some((o) => o.status === 'pending') ||
        !!g.purchases?.some((o) => o.status === 'pending'),
      meter: hasMeter(g),
      starts: g.lots.some((l) => productFor(l.productId).form === 'start' && l.remaining > 0),
    }),
    startX: 24,
    left: 15,
    right: 135,
    actionAt: (x) => bays[Math.floor(x / 30)][0],
  })
}
