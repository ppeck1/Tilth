import { drawGardener, colorChoices, paintPreview, type Facing } from '../art/index.ts'
import { pottingRoom } from '../art/room.ts'
import type { JournalEntry } from '../core/types.ts'
import { defaultLook, lookColors, type GardenerLook, type LookColor } from '../core/look.ts'
import { button, show, close } from './controls.ts'
import { walkIndoors } from './indoor.ts'
import { icon } from './icons.ts'
import './home.css'

export function portrait(canvas: HTMLCanvasElement, look = defaultLook) {
  canvas.width = 32
  canvas.height = 48
  canvas.style.imageRendering = 'pixelated'
  drawGardener(canvas.getContext('2d')!, 16, 47, 'down', 0, look)
}

const labels = {
  skin: 'Skin',
  hair: 'Hair',
  shirt: 'Shirt',
  trousers: 'Pants',
  boots: 'Boots',
}

function swatches(key: LookColor) {
  const choices = colorChoices(key)
    .map(
      ({ name, face, shade }, value) =>
        `<input type="radio" name="${key}" value="${value}" title="${name}" aria-label="${labels[key]} • ${name}"
       style="--light:${face};--dark:${shade}">`,
    )
    .join('')
  return `<div class="swatches" role="group" aria-label="${labels[key]}">
    <b>${labels[key]}</b>${choices}</div>`
}

/** Draft changes stay in this panel until the player chooses Use look. */
export function customize(
  onDone: (look: GardenerLook) => unknown,
  initial = defaultLook,
  back: () => unknown = close,
) {
  const directions: Facing[] = ['down', 'right', 'up', 'left']
  let turn = 0
  const look = { ...initial }
  const section = show(
    'Your gardener',
    `<div class="fitting">
       <div class="mirror">
         <canvas width="56" height="68" role="img" aria-label="Gardener preview"></canvas>
         ${button('turn', 'Turn')}
       </div>
       <div class="wardrobe">
         <div class="layers">
           <label><input type="checkbox" name="hat">Garden hat</label>
           <label><input type="checkbox" name="overalls">Overalls</label>
         </div>
         ${lookColors.map(swatches).join('')}
       </div>
     </div>
     <footer>${button('back', 'Back')}${button('standard', 'Standard')}${button('apply', 'Use look', 'check', 'primary')}</footer>`,
    {
      turn: () => {
        turn = (turn + 1) % directions.length
        refresh()
      },
      back,
      standard: () => {
        Object.assign(look, defaultLook)
        turn = 0
        refresh()
      },
      apply: () => onDone({ ...look }),
    },
    'outfit',
    'flower',
  )
  const preview = section.querySelector('canvas')!
  const toggles = ['hat', 'overalls'] as const
  const choice = (name: string) => section.querySelector<HTMLInputElement>(`[name="${name}"]`)!
  function refresh() {
    for (const key of toggles) choice(key).checked = look[key]
    for (const key of lookColors) {
      const radio = section.querySelector<HTMLInputElement>(`[name="${key}"][value="${look[key]}"]`)!
      radio.checked = true
    }
    paintPreview(preview.getContext('2d')!, look, directions[turn])
  }
  section.onchange = () => {
    for (const key of toggles) look[key] = choice(key).checked
    for (const key of lookColors) {
      look[key] = Number(section.querySelector<HTMLInputElement>(`[name="${key}"]:checked`)!.value)
    }
    refresh()
  }
  refresh()
}

export function house(
  onComputer: () => unknown,
  look = defaultLook,
  onWardrobe?: () => unknown,
  bouquet: JournalEntry[] = [],
  basket?: { roots: number; picks: number; open: () => void },
) {
  const colors = bouquet.flatMap((e) => (e.color ? [e.color] : []))
  const vase = colors.length
    ? `<strong class="vase">In the vase · ${colors.length} zinnia${colors.length === 1 ? '' : 's'}</strong><br>Cut flowers last seven days here.`
    : 'The computer has shops and the field guide.'
  const section = show(
    'Inside the house',
    `<div class="room">
      <canvas width="150" height="100" role="img" aria-label="Your gardener in the sunlit potting room"></canvas>
      ${button('computer', icon('computer') + 'Computer', undefined, 'spot')}
      ${onWardrobe ? button('wardrobe', icon('flower') + 'Wardrobe', undefined, 'spot') : ''}
      ${basket ? button('basket', icon('basket') + 'Basket', undefined, 'spot') : ''}
      ${button('yard', icon('sprout') + 'Yard', undefined, 'spot')}
    </div>
    <small>${vase} Tap the rug or walk with arrow keys.</small>`,
    {
      computer: onComputer,
      yard: close,
      wardrobe: onWardrobe ?? close,
      basket: basket?.open ?? close,
    },
    'house',
  )
  walkIndoors(section, look, {
    background: pottingRoom(colors, basket?.roots, basket?.picks),
    startX: 98,
    left: 22,
    right: 124,
    actionAt: (x) =>
      x > 112 ? 'yard' : onWardrobe && x < 38 ? 'wardrobe' : basket && x < 62 ? 'basket' : 'computer',
  })
}
