import {
  type Garden,
  SIMULATION_VERSION,
  createGarden,
  type Region,
  type Soil,
  defaultLook,
} from '../core/index.ts'
import { customize, portrait } from './home.ts'
import { copyChanges, upgradeCopy } from './gardenCopy.ts'
import {
  createSlot,
  encodeGarden,
  decodeGarden,
  listSlots,
  slotEntries,
  readSlot,
  recoveryOptions,
  MAX_SAVE_BYTES,
  type Slot,
} from '../storage/index.ts'
import { show, when, button, safe, regionName, type Actions, perform, notify } from './controls.ts'

export async function download(garden: Garden) {
  const text = await encodeGarden(garden)
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  link.download = garden.name.replace(/[^a-zA-Z0-9-]+/g, '_') + '_day_' + garden.day + '.garden'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}

export function saves(enter: (slot: Slot) => void) {
  let writing = false
  async function copy(g: Garden) {
    if (writing) return
    writing = true
    try {
      enter(await createSlot(upgradeCopy(g)))
    } finally {
      writing = false
    }
  }
  function start(look = defaultLook, draft?: FormData) {
    const section = show(
      'New Garden',
      `<form>
      <div class="gardener-row"><canvas role="img" aria-label="Your gardener"></canvas>
      <div><h3>Your gardener</h3><small>Keep this look or choose your own.</small></div>
      ${button('customize', 'Customize')}</div>
      <label>Garden name <input name="garden" maxlength="64" placeholder="My Garden" autocomplete="off"></label>
      <label>Home region <select name="region"><option value="columbus">Columbus, Ohio</option>
        <option value="orlando">Orlando, Florida</option></select></label>
      <label>Soil texture <select name="soil"><option value="loam">Loam</option><option value="sand">Sand</option><option value="clay">Clay</option></select></label>
      <small class="mixture"></small>
      <p class="season-intro" aria-live="polite"></p>
      <details class="garden-extra season-settings"><summary>Advanced settings</summary>
        <label>Growing season<select name="seasonRules"><option value="variable">Living Garden</option><option value="classic">Classic simulation</option></select></label>
        <small>Classic uses earlier crop and weather rules for replaying the original examples.</small>
      </details>
      <small>Start with 250 coins. Time moves only when you end the day.</small>
      <footer>${button('close', 'Cancel')}${button('begin', 'Step outside', 'sprout', 'primary')}</footer></form>`,
      {
        begin,
        customize: () => {
          const data = new FormData(form)
          customize(
            (next) => start(next, data),
            look,
            () => start(look, data),
          )
        },
      },
      '',
      'sprout',
    )
    const form = section.querySelector('form')!
    portrait(form.querySelector('canvas')!, look)
    for (const [key, value] of draft ?? []) {
      const field = form.elements.namedItem(key) as HTMLInputElement
      field.value = String(value)
    }
    function mixture() {
      section.querySelector('.season-intro')!.innerHTML =
        new FormData(form).get('seasonRules') === 'classic'
          ? '<b>Classic simulation</b><br>Play with earlier rules and repeatable weather.'
          : '<b>Living Garden</b><br>Weather varies by garden. Ripe crops can spoil, and seeds can sprout next season.'
      section.querySelector('.mixture')!.textContent = {
        loam: 'A crumbly, mixed soil.',
        sand: 'A gritty soil that dries quickly.',
        clay: 'Fine soil that can stay wet longer.',
      }[new FormData(form).get('soil') as Soil]
    }
    form.onchange = mixture
    mixture()
    function begin() {
      const data = new FormData(form)
      return copy(
        createGarden({
          layout: 'plots',
          seedbeds: true,
          seasonal: true,
          living: true,
          memory: true,
          ecology: true,
          flowers: true,
          ...(data.get('seasonRules') === 'variable'
            ? {
                lifelike: true as const,
                longevity: true as const,
                stewardship: true as const,
                resilient: true as const,
              }
            : {}),
          name: String(data.get('garden')),
          region: data.get('region') as Region,
          soil: data.get('soil') as Soil,
          look,
          worldId: crypto.randomUUID(),
        }),
      )
    }
    form.onsubmit = (e) => {
      e.preventDefault()
      void perform(begin)
    }
  }
  function preview(g: Garden) {
    show(
      'Review garden',
      `<h3>${safe(g.name)}</h3><p>${regionName(g)} · ${when(g.day)}</p>
      <p>${g.coins} coins · ${g.beds.length} beds · ${[...g.orders, ...(g.purchases ?? [])].filter((o) => o.status === 'pending').length} pending orders</p>
      ${copyChanges(g)}
      <p>Opening a copy keeps your existing saves intact.</p>
      <footer>${button('close', 'Cancel')}${button('confirm', 'Open as a new garden', 'save', 'primary')}</footer>`,
      { confirm: () => copy(g) },
      '',
      'folder',
    )
  }
  async function open(id: string) {
    let slot: Slot
    try {
      slot = await readSlot(id)
    } catch (error) {
      const candidates = await recoveryOptions(id).catch(() => [])
      const actions: Actions = { load }
      const rows = candidates.map((g, i) => {
        actions['review' + i] = () => preview(g)
        actions['download' + i] = () => download(g)
        return `<article><div><b>${safe(g.name)}</b><small>${when(g.day)} · Action ${g.revision}</small></div>
          ${button('download' + i, 'Download')}${button('review' + i, 'Review')}</article>`
      })
      show(
        'Recover garden',
        `<p>${safe(error instanceof Error ? error.message : 'This save could not be opened.')}</p>
        <p>${rows.length ? 'These copies passed a replay check. Review one to open it as a new garden, or download a private backup.' : 'No local copy passed verification. Choose a private .garden backup in Load Garden.'} The original save stays unchanged.</p>
        ${rows.join('')}<footer>${button('load', 'Load Garden', 'folder')}</footer>`,
        actions,
        'wide',
        'folder',
      )
      return
    }
    if (slot.simulation !== SIMULATION_VERSION || !slot.garden.flowers) {
      show(
        'Older garden',
        '<p>Open a separate copy to keep the original garden and its checkpoints intact.</p>' +
          copyChanges(slot.garden) +
          '<footer>' +
          button('history', 'Checkpoints') +
          button('confirm', 'Open a copy', 'folder', 'primary') +
          '</footer>',
        { history: () => checkpoints(slot), confirm: () => copy(slot.garden) },
      )
      return
    }
    enter(slot)
  }
  async function load() {
    const slots = await slotEntries()
    const actions: Actions = { import: () => field.click() }
    const rows = slots.map(({ slot, id, updatedAt }, i) => {
      actions['open' + i] = () => open(id)
      if (!slot)
        return `<article><div>Unreadable garden<small>${new Date(updatedAt).toLocaleString()}</small></div>${button('open' + i, 'Recover')}</article>`
      const g = slot.garden
      return `<article><div><b>${safe(g.name)}</b><small>${regionName(g)} · ${when(g.day)}</small>
      <small>${g.coins} coins · Saved ${new Date(updatedAt).toLocaleString()}</small></div>${button('open' + i, 'Open')}</article>`
    })
    const section = show(
      'Load Garden',
      `${rows.join('') || '<p>No gardens saved in this browser yet.</p>'}
      <p>Choose a private .garden backup to preview it before importing.</p>
      <input type="file" accept=".garden,.json,application/json" hidden>
      <footer>${button('import', 'Import file', 'folder', 'primary')}</footer>`,
      actions,
      'wide',
      'folder',
    )
    const field = section.querySelector('input')!
    field.onchange = () =>
      perform(async () => {
        const file = field.files?.[0]
        field.value = ''
        if (!file) return
        if (file.size > MAX_SAVE_BYTES)
          throw new Error(`Choose a backup no larger than ${MAX_SAVE_BYTES / 1024 / 1024} MiB.`)
        const garden = await decodeGarden(await file.text())
        if (section.isConnected) preview(garden)
      })
  }
  function checkpoints(slot: Slot) {
    const actions: Actions = {}
    const rows = slot.checkpoints.map((g, i) => {
      actions['preview' + i] = () => preview(g)
      return `<article><div>${when(g.day)}<small>${g.coins} coins · Action ${g.revision}</small></div>
        ${button('preview' + i, 'Review')}</article>`
    })
    show(
      'Checkpoints',
      rows.join('') || '<p>Your first checkpoint appears after you make a change.</p>',
      actions,
      '',
      'folder',
    )
  }
  return { start, open, load, copy, checkpoints }
}

export function remember(id: string) {
  try {
    localStorage.setItem('tilth:last', id)
  } catch {
    notify('Unable to remember the last slot. Use Load Garden to reopen it.')
  }
}
export async function lastGarden() {
  const slots = await listSlots()
  let last: string | null = null
  try {
    last = localStorage.getItem('tilth:last')
  } catch {
    /* use most recent write */
  }
  return slots.find((s) => s.id === last) ?? slots[0]
}
