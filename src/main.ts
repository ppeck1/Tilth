import '@fontsource/pixelify-sans/latin-600.css'
import '@fontsource/pixelify-sans/latin-700.css'
import '@fontsource/vt323/latin-400.css'
import './style.css'
import {
  applyCommand,
  advanceGarden,
  createDemo,
  practiceGarden,
  weather,
  dateLabel,
  gardenYear,
  seasonLabel,
  type Garden,
  type ProductId,
} from './core/index.ts'
import { commitSlot, ConflictError, type Slot } from './storage/index.ts'
import {
  bind,
  show,
  screen,
  panel,
  close,
  button,
  square,
  safe,
  notify,
  report,
  perform,
  regionName,
  when,
  type Play,
} from './ui/controls.ts'
import { icon } from './ui/icons.ts'
import { drawLogo } from './ui/logo.ts'
import { gardenNotice, skipNotice } from './ui/notice.ts'
import type { Advance } from './ui/time.ts'
import { journalText } from './ui/observations.ts'
import { tending } from './ui/tending.ts'
import { yardTags } from './ui/yardTags.ts'
import { sampleLink } from './ui/nursery.ts'
import { practiceMap } from './ui/practice.ts'
import { offlineSettings } from './ui/offline.ts'
import { download, lastGarden, remember, saves } from './ui/saves.ts'
import { mountYard } from './world/yard.ts'

let current: Garden | null = null
let home: Slot | null = null
let busy = false
let pendingMornings: Garden[] = []
let saveFailure: 'conflict' | 'storage' | null = null
let reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
try {
  reduced = JSON.parse(localStorage.getItem('tilth:motion') ?? 'null') ?? reduced
} catch {
  /* system default */
}
const game = document.querySelector<HTMLElement>('#game')!
try {
  game.classList.toggle('original-yard', localStorage.getItem('tilth:yard') === 'original')
} catch {
  // Prefer the pixel yard when preferences aren't available.
}
const yard = mountYard(document.querySelector<HTMLElement>('#scene')!, (dest) => {
  if (!current || busy || panel.open) return
  const tools = tending(current, play, advance)
  if (typeof dest === 'number') tools.bed(dest)
  else if (dest === 'nursery') tools.inside()
  else if (dest === 'tools') tools.drawer()
  else if (dest === 'barrel') tools.dashboard('water')
  else tools.plots()
})
const slots = saves((slot) => enter(slot.garden, slot))
new MutationObserver(() => yard.pause(panel.open)).observe(panel, {
  attributes: true,
  attributeFilter: ['open'],
})
panel.addEventListener('close', () => {
  if (current && !panel.open && document.activeElement === document.body)
    screen.focus({ preventScroll: true })
})
screen.tabIndex = -1
function motion() {
  game.classList.toggle('reduced', reduced)
  yard.motion(reduced)
}
motion()

function enter(g: Garden, slot: Slot | null) {
  current = g
  home = slot
  pendingMornings = []
  saveFailure = null
  if (slot) remember(slot.id)
  close()
  game.classList.add('playing')
  yard.setGarden(g, true)
  hud(g)
  screen.focus()
}
function demo(product?: ProductId) {
  if (!product) {
    const garden = practiceGarden()
    enter(garden, null)
    practiceMap(garden, tending(garden, play, advance))
    return
  }
  enter(createDemo(product, true, true), null)
  notify('Accelerated demo · Practice with short growth cycles. Changes stay here.')
}
function saving(value: boolean) {
  busy = value
  screen.inert = value
  panel.inert = value
}
async function persist(next: Garden, recent: Garden[] = []) {
  if (!home) return
  pendingMornings = recent
  home = await commitSlot(home, next, recent)
  pendingMornings = []
  saveFailure = null
  remember(home.id)
}
function recover(error?: unknown) {
  if (!home || !current) return
  const g = current,
    id = home.id
  if (error !== undefined) saveFailure = error instanceof ConflictError ? 'conflict' : 'storage'
  hud(g)
  const conflict = saveFailure === 'conflict'
  show(
    'Unsaved changes',
    `<p>${conflict ? 'Another tab saved this garden. Save a separate copy or reload to discard your last change.' : 'Your browser couldn’t save the latest change. Download a private backup before leaving.'}</p>
    <footer>${button('download', 'Download', 'save')}${button('fork', 'Save a copy', 'folder')}${conflict ? button('reload', 'Reload') : button('retry', 'Retry')}</footer>`,
    {
      download: () => download(g),
      reload: () => slots.open(id),
      fork: () => slots.copy(g),
      retry: () => saveNow(g),
    },
  )
}
async function saveNow(g: Garden) {
  if (busy) return
  saving(true)
  try {
    await persist(g, pendingMornings)
    hud(g)
    close()
    notify('Saved locally')
  } catch (error) {
    recover(error)
  } finally {
    saving(false)
  }
}
const play: Play = async (action, after) => {
  if (!current || busy) return
  if (saveFailure) {
    recover()
    return
  }
  saving(true)
  try {
    const next = applyCommand(current, { ...action, id: crypto.randomUUID() })
    current = next
    yard.setGarden(next)
    try {
      await persist(next)
    } catch (error) {
      recover(error)
      return
    }
    hud(next)
    if (after) after(next)
    else {
      close()
      const entry = next.journal.at(-1)
      notify(
        action.type === 'harvest'
          ? 'Harvested · In the basket at home'
          : entry
            ? journalText(next, entry) || 'Saved locally'
            : 'Saved locally',
      )
    }
  } catch (error) {
    report(error)
  } finally {
    saving(false)
  }
}
// A trip and its recovery checkpoints commit in one IndexedDB transaction.
const advance: Advance = async (days, stops, after, continuedShortages) => {
  if (!current || busy) return
  if (saveFailure) return recover()
  saving(true)
  try {
    const result = advanceGarden(current, days, stops, () => crypto.randomUUID(), continuedShortages)
    if (result.garden !== current) {
      current = result.garden
      yard.setGarden(current)
      try {
        await persist(current, result.recent)
      } catch (error) {
        recover(error)
        return
      }
      hud(current)
    }
    after(current, result.reason)
  } catch (error) {
    report(error)
  } finally {
    saving(false)
  }
}
window.addEventListener('beforeunload', (e) => {
  if (saveFailure || busy) {
    e.preventDefault()
    e.returnValue = true
  }
})

function settings() {
  const section = show(
    'Settings',
    `<label class="toggle"><input type="checkbox" ${reduced ? 'checked' : ''}> Reduce motion</label>
    <label>Backyard art<select name="art"><option value="pixel">Pixel garden</option><option value="original">Original garden</option></select></label>
    ${button('notice', 'Simulation &amp; privacy', 'book')}
    ${button('offline', 'Offline play', 'folder')}
    <h3>Getting around</h3><p>Click or tap the lawn to walk. Use the arrow keys or WASD to move and E to interact. Enter the yellow door and select the computer to order seeds. The shed holds seeds, starts and tools.</p>
    <p>Use Add planting in a growing bed. Pick a spot, seed count and depth. Sow &amp; continue saves this hole and suggests the next one. Done leaves the suggestion unplanted. Choose Thin seedlings to keep one sprout.</p>
    <p>The phone and computer share a field guide. Use the X at top right to put a device away. Check Messages on your phone. Order supplies on the computer and check email for deliveries. Start Roma or tend cuttings in the shed seed tray.</p>
    <p>Only End day in the yard moves time forward. Your phone lets you browse dates. Set a routine per bed or hold the can over the soil. A manual pour skips that day’s routine for the whole plot.</p>
    <p>Check the basket between the wardrobe and desk for unsold produce. Sell produce, saved seed or homegrown starts at the farm stand on the house computer. Visit Demo opens a separate practice garden.</p>
    <small>Gardens live in this browser. Download a backup from the garden menu before clearing site data.</small>
    <footer>${button('close', 'Done', 'check', 'primary')}</footer>`,
    { notice: () => gardenNotice(undefined, settings), offline: () => offlineSettings(settings) },
    '',
    'gear',
  )
  const art = section.querySelector('select')!
  art.value = game.classList.contains('original-yard') ? 'original' : 'pixel'
  art.onchange = () => {
    game.classList.toggle('original-yard', art.value === 'original')
    try {
      localStorage.setItem('tilth:yard', art.value)
    } catch {
      /* session only */
    }
  }
  section.querySelector('input')!.onchange = (event) => {
    reduced = (event.target as HTMLInputElement).checked
    motion()
    try {
      localStorage.setItem('tilth:motion', JSON.stringify(reduced))
    } catch {
      /* session only */
    }
  }
}

function menu() {
  if (!current) return
  if (saveFailure) {
    recover()
    return
  }
  const g = current
  show(
    'Garden menu',
    `<h3>${safe(g.name)}</h3><p>${regionName(g)} · ${when(g.day)}</p>
    ${home ? `<small>Saved locally · Revision ${home.revision} · Personal backups are private.</small>` : '<small>Demo progress ends when you leave.</small>'}
    <div class="menu-grid">
      ${
        home
          ? button('save', 'Save now', 'save') +
            button('download', 'Download save', 'folder') +
            button('load', 'Load Garden', 'sprout') +
            button('history', 'Checkpoints', 'book')
          : ''
      }
      ${button('settings', 'Settings', 'gear')}${button('title', home ? 'Title screen' : 'Leave demo', 'flower')}
      ${home && g.flowers && !g.resilient ? button('stewardship', g.stewardship ? 'Try soil resilience' : 'Try Living Garden', 'sprout') : ''}
      ${home && g.lifelike && !g.longevity ? button('longevity', 'Earlier rules · v0.14', 'sprout') : ''}
      ${home && g.flowers && !g.lifelike ? button('seasons', 'Earlier rules · v0.13', 'sprout') : ''}
      ${!home && g.flowers ? button('practice', 'Demo map', 'sprout') + button('reset-demo', 'Restart demo', 'flower') : ''}
    </div>`,
    {
      save: () => saveNow(g),
      download: () => download(g),
      load: slots.load,
      history: () => slots.checkpoints(home!),
      stewardship: () =>
        show(
          'Living Garden',
          '<p>Open a separate Living Garden with slow soil reserves, grouped warnings and updated harvests. Each plot gets a limited reserve. Available nutrients and earlier records stay as they were. Your original garden stays intact.</p><footer>' +
            button('cancel', 'Cancel') +
            button('copy', 'Open a copy', 'sprout', 'primary') +
            '</footer>',
          {
            cancel: menu,
            copy: () => {
              let updated = g
              if (!updated.lifelike)
                updated = applyCommand(updated, { type: 'lifelike', id: crypto.randomUUID() })
              if (!updated.longevity)
                updated = applyCommand(updated, { type: 'longevity', id: crypto.randomUUID() })
              if (!updated.stewardship)
                updated = applyCommand(updated, { type: 'stewardship', id: crypto.randomUUID() })
              slots.copy(applyCommand(updated, { type: 'resilient', id: crypto.randomUUID() }))
            },
          },
        ),
      longevity: () =>
        show(
          'Living seasons',
          '<p>Open a new copy with variable temperatures, slower growth in poor soil and limited harvest windows. Existing plants start aging today. Your original garden stays intact.</p><footer>' +
            button('cancel', 'Cancel') +
            button('copy', 'Open a copy', 'sprout', 'primary') +
            '</footer>',
          {
            cancel: menu,
            copy: () => slots.copy(applyCommand(g, { type: 'longevity', id: crypto.randomUUID() })),
          },
        ),
      seasons: () =>
        show(
          'Variable seasons',
          '<p>Open a new copy with variable rainfall, seed vigor, tray care and soil life. Existing plantings keep their original emergence and fruit rules. Your current garden stays intact.</p><footer>' +
            button('cancel', 'Cancel') +
            button('copy', 'Open a copy', 'sprout', 'primary') +
            '</footer>',
          {
            cancel: menu,
            copy: () => slots.copy(applyCommand(g, { type: 'lifelike', id: crypto.randomUUID() })),
          },
        ),
      practice: () => practiceMap(g, tending(g, play, advance)),
      'reset-demo': () => demo(),
      settings,
      title: () => title(),
    },
    'wide',
    'menu',
  )
}
function hud(g: Garden) {
  const tools = tending(g, play, advance)
  const tags = yardTags(g, tools)
  const rain = g.soil && weather(g, g.day).rain
  screen.innerHTML = `
    ${tags.markup}
    <div class="status">
      <div class="plate day" title="${rain ? 'Rain today · ' + rain + ' mm forecast' : 'No rain forecast today'}">${icon(rain ? 'rain' : 'sun')}<div><b>${seasonLabel(g.day)}</b><small>${dateLabel(g.day)} · Year ${gardenYear(g.day)}</small></div></div>
      <div class="plate money">${icon('coin')}<b>${g.coins}</b></div>
    </div>
    <div class="upper"><span class="save-state">${home ? (saveFailure ? 'Unsaved changes' : icon('check') + ' Saved locally') : g.flowers ? 'Practice garden' : 'Fast demo'}</span>
      ${square('journal', 'Garden book', 'book')}${square('menu', 'Garden menu', 'menu')}</div>
    <nav class="tools" aria-label="Garden tools">
      ${button('beds', 'Beds', 'shovel')}${button('nursery', 'House', 'house')}${button('drawer', 'Shed', 'shed')}
      ${button('tend', 'Tend', 'water')}${button('phone', 'Phone', 'phone')}
    </nav>
    ${button('rest', 'End day', 'moon', 'rest')}`
  bind(screen, {
    ...tags.actions,
    menu,
    beds: tools.plan,
    tend: tools.plots,
    drawer: tools.drawer,
    nursery: tools.inside,
    phone: tools.dashboard,
    journal: tools.journal,
    rest: tools.rest,
  })
}
async function title(listing = false) {
  close()
  current = null
  home = null
  saveFailure = null
  game.classList.remove('playing')
  yard.setGarden(null, true)
  screen.replaceChildren()
  notify('')
  let slot: Slot | undefined
  try {
    slot = await lastGarden()
  } catch {
    notify('Local storage is unavailable. You can still explore the demo.')
  }
  screen.innerHTML = `<div class="title">
    <h1 aria-label="Tilth: The Garden We Keep"><canvas id="wordmark" aria-hidden="true"></canvas>
      <span class="ribbon"><span>The Garden We Keep</span></span></h1>
    <p class="tagline">A living garden simulator.</p>
    <nav aria-label="Main menu">
      ${slot ? button('resume', 'Continue Garden<small>' + safe(slot.garden.name) + ' · ' + seasonLabel(slot.garden.day) + '</small>', 'sprout', 'primary') : ''}
      ${button('new', 'New Garden', slot ? 'seeds' : 'sprout', slot ? '' : 'primary')}
      ${button('load', 'Load Garden', 'folder')}
      ${button('demo', 'Visit Demo<small>Six practice plots</small>', 'flower')}
    </nav>
    <div class="options">${square('settings', 'Settings', 'gear')}${document.fullscreenEnabled ? square('expand', 'Toggle fullscreen', 'fullscreen') : ''}</div>
  </div>`
  drawLogo(document.querySelector<HTMLCanvasElement>('#wordmark')!)
  bind(screen, {
    settings,
    resume: () => slots.open(slot!.id),
    new: slots.start,
    load: slots.load,
    demo: () => demo(),
    expand: () => (document.fullscreenElement ? document.exitFullscreen() : game.requestFullscreen()),
  })
  if (!listing) return
  const params = new URLSearchParams(location.search)
  function ready() {
    if (params.has('cultivar')) sampleLink(params, demo)
    else screen.querySelector<HTMLButtonElement>('.primary')?.focus({ preventScroll: true })
  }
  if (skipNotice()) ready()
  else gardenNotice(ready)
}
void perform(() => title(true))
